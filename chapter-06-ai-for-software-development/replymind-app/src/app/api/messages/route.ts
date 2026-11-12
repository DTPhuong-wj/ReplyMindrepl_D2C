import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { analyzeMessage } from "@/lib/ai-service";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get("conversationId");
    if (!conversationId) {
      return NextResponse.json({ error: "conversationId là bắt buộc" }, { status: 400 });
    }

    const messages = await prisma.message.findMany({
      where: { conversationId },
      include: { sender: { select: { fullName: true, role: true } } },
      orderBy: { sentAt: "asc" },
    });

    return NextResponse.json(messages);
  } catch (error) {
    console.error("[Messages GET]", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { conversationId, content, senderType, senderId } = await req.json();

    if (!conversationId || !content || !senderType) {
      return NextResponse.json({ error: "Thiếu thông tin bắt buộc" }, { status: 400 });
    }

    const conversation = await prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conversation) {
      return NextResponse.json({ error: "Hội thoại không tồn tại" }, { status: 404 });
    }

    // Create the message
    const message = await prisma.message.create({
      data: {
        conversationId,
        brandId: conversation.brandId,
        senderType,
        senderId: senderId || null,
        content,
      },
    });

    // If customer message, run AI analysis (F02) and update DB before returning
    let finalMessage = message;
    if (senderType === "CUSTOMER") {
      try {
        const analysis = await analyzeMessage(content);
        finalMessage = await prisma.message.update({
          where: { id: message.id },
          data: {
            intent: analysis.intent as never,
            sentiment: analysis.sentiment as never,
            priority: analysis.priority as never,
            confidence: analysis.confidence,
            aiMetadata: { summary_reason: analysis.summaryReason },
          },
        });

        await prisma.conversation.update({
          where: { id: conversationId },
          data: {
            latestIntent: analysis.intent as never,
            latestSentiment: analysis.sentiment as never,
            priority: analysis.priority as never,
            lastMessageAt: new Date(),
            status: "OPEN",
          },
        });
      } catch (err) {
        console.error("[AI Analysis Update]", err);
      }
    } else {
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      });
    }

    return NextResponse.json(finalMessage, { status: 201 });
  } catch (error) {
    console.error("[Messages POST]", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

