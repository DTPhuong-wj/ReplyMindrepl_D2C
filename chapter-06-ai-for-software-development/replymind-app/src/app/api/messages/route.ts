import { MessageSender } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { createChatMessage } from "@/services/chat.service";
import { messageAttachmentsSchema } from "@/types/chat";

const conversationIdSchema = z.string().min(1);
const messageSchema = z.object({
  conversationId: conversationIdSchema,
  content: z.string().min(1),
  senderType: z.nativeEnum(MessageSender),
  senderId: z.string().nullish(),
  attachments: messageAttachmentsSchema.nullish(),
});

export async function GET(req: NextRequest) {
  const conversationId = conversationIdSchema.safeParse(req.nextUrl.searchParams.get("conversationId"));
  if (!conversationId.success) {
    return NextResponse.json({ error: "conversationId là bắt buộc" }, { status: 400 });
  }

  try {
    const messages = await prisma.message.findMany({
      where: { conversationId: conversationId.data },
      include: { sender: { select: { fullName: true, role: true } } },
      orderBy: { sentAt: "asc" },
    });
    return NextResponse.json(messages);
  } catch {
    console.error("[Messages GET] Message lookup failed");
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const input = messageSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: "Thiếu thông tin bắt buộc hoặc dữ liệu không hợp lệ" }, { status: 400 });
  }

  try {
    const message = await createChatMessage(input.data);
    if (!message) {
      return NextResponse.json({ error: "Hội thoại không tồn tại" }, { status: 404 });
    }
    return NextResponse.json(message, { status: 201 });
  } catch {
    console.error("[Messages POST] Message creation failed");
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}
