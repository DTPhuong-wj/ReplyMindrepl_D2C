import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";

const feedbackSchema = z.object({
  conversationId: z.string().min(1).max(36),
  messageId: z.string().min(1).max(36),
  rating: z.enum(["HELPFUL", "NOT_HELPFUL"]),
  originalDraft: z.string().min(1).max(5000),
  finalSentText: z.string().min(1).max(5000),
});

export async function POST(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = feedbackSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thông tin phản hồi không hợp lệ." }, { status: 400 });

  try {
    const { conversationId, messageId, originalDraft, finalSentText } = input.data;
    const message = await prisma.message.findFirst({
      where: { id: messageId, conversationId, brandId: user.brandId, senderId: user.id, senderType: "AI_REPLY", content: finalSentText },
      select: { id: true },
    });
    if (!message) return NextResponse.json({ error: "Không tìm thấy bản nháp đã gửi." }, { status: 404 });

    const length = Math.max(originalDraft.length, finalSentText.length);
    let differences = 0;
    for (let index = 0; index < length; index++) {
      if (originalDraft[index] !== finalSentText[index]) differences++;
    }
    const feedback = await prisma.aIFeedback.create({
      data: { ...input.data, brandId: user.brandId, agentId: user.id, editDistanceRatio: differences / length },
      select: { id: true },
    });
    return NextResponse.json(feedback, { status: 201 });
  } catch {
    console.error("[Feedback] Could not save rating");
    return NextResponse.json({ error: "Không lưu được phản hồi." }, { status: 500 });
  }
}

