import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { conversationScope, getCustomerSession, getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { createChatMessage } from "@/services/chat.service";
import { messageAttachmentsSchema } from "@/types/chat";

const conversationIdSchema = z.string().min(1).max(36);
const messageSchema = z.object({
  conversationId: conversationIdSchema,
  content: z.string().trim().min(1).max(5000),
  senderType: z.enum(["CUSTOMER", "AGENT", "AI_REPLY", "INTERNAL_NOTE"]),
  attachments: messageAttachmentsSchema.nullish(),
});

export async function GET(req: NextRequest) {
  const conversationId = conversationIdSchema.safeParse(req.nextUrl.searchParams.get("conversationId"));
  if (!conversationId.success) return NextResponse.json({ error: "Cần mã hội thoại." }, { status: 400 });
  const audience = req.nextUrl.searchParams.get("audience");
  const user = audience === "customer" ? await getCustomerSession() : audience === "staff" ? await getStaffSession() : await getStaffSession() ?? await getCustomerSession();
  if (!user) return NextResponse.json({ error: "Cần đăng nhập." }, { status: audience === "staff" ? await staffAuthStatus() : 401 });

  try {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId.data, ...conversationScope(user) },
      select: { status: true },
    });
    if (!conversation) return NextResponse.json({ error: "Không tìm thấy hội thoại." }, { status: 404 });
    const messages = await prisma.message.findMany({
      where: { conversationId: conversationId.data, brandId: user.brandId, ...(user.role === "CUSTOMER" ? { senderType: { notIn: ["AI_DRAFT", "INTERNAL_NOTE"] } } : {}) },
      select: { id: true, content: true, senderType: true, sentAt: true, attachments: true, sender: { select: { fullName: true } } },
      orderBy: [{ sentAt: "asc" }, { id: "asc" }],
    });
    return NextResponse.json(messages, { headers: { "X-ReplyMind-Ticket-Closed": String(["CLOSED", "RESOLVED"].includes(conversation.status)) } });
  } catch {
    console.error("[Messages] Lookup failed");
    return NextResponse.json({ error: "Không tải được tin nhắn." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const input = messageSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Tin nhắn không hợp lệ." }, { status: 400 });
  const user = input.data.senderType === "CUSTOMER" ? await getCustomerSession() : await getStaffSession();
  if (!user) return NextResponse.json({ error: "Không có quyền gửi tin nhắn này." }, { status: input.data.senderType === "CUSTOMER" ? 401 : await staffAuthStatus() });

  try {
    const result = await createChatMessage({ ...input.data, actor: user });
    return "error" in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result.message, { status: 201 });
  } catch {
    console.error("[Messages] Creation failed");
    return NextResponse.json({ error: "Không gửi được tin nhắn." }, { status: 500 });
  }
}
