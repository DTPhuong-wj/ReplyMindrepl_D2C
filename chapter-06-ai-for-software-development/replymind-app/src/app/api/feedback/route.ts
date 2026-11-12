import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const { conversationId, messageId, agentId, rating, originalDraft, finalSentText, rejectionReason } = await req.json();

    if (!conversationId || !agentId || !rating || !originalDraft || !finalSentText) {
      return NextResponse.json({ error: "Thiếu thông tin bắt buộc" }, { status: 400 });
    }

    const conversation = await prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conversation) {
      return NextResponse.json({ error: "Hội thoại không tồn tại" }, { status: 404 });
    }

    // Simple edit distance ratio
    const longer = originalDraft.length > finalSentText.length ? originalDraft : finalSentText;
    const shorter = originalDraft.length > finalSentText.length ? finalSentText : originalDraft;
    let edits = Math.abs(originalDraft.length - finalSentText.length);
    for (let i = 0; i < shorter.length; i++) {
      if (shorter[i] !== longer[i]) edits++;
    }
    const editDistanceRatio = longer.length > 0 ? edits / longer.length : 0;

    const feedback = await prisma.aIFeedback.create({
      data: {
        brandId: conversation.brandId,
        conversationId,
        messageId: messageId || null,
        agentId,
        rating,
        originalDraft,
        finalSentText,
        editDistanceRatio: Math.round(editDistanceRatio * 100) / 100,
        rejectionReason: rejectionReason || null,
      },
    });

    return NextResponse.json(feedback, { status: 201 });
  } catch (error) {
    console.error("[Feedback POST]", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

