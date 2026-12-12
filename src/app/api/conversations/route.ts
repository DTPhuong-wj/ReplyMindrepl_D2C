import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { conversationScope, getCustomerSession, getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { TicketStatus } from "@/types/chat";

const ticketAction = z.object({ conversationId: z.string().min(1).max(36), action: z.enum(["takeover", "close"]) });
const closed = ["CLOSED", "RESOLVED"] as const;

function displayStatus(status: string, urgency: string, sentiment: string | null): TicketStatus {
  if (status === "CLOSED" || status === "RESOLVED") return "CLOSED";
  if (status === "HUMAN_NEEDED" || urgency === "URGENT" || sentiment === "ANGRY" || sentiment === "FRUSTRATED") return "HUMAN_NEEDED";
  if (status === "OPEN" || status === "PENDING") return "OPEN";
  return "BOT_ACTIVE";
}

export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("audience") === "customer") {
    const customer = await getCustomerSession();
    if (!customer) return NextResponse.json({ error: "Cần phiên khách hàng." }, { status: 401 });
    try {
      const conversations = await prisma.conversation.findMany({
        where: conversationScope(customer),
        select: { id: true, status: true, lastMessageAt: true },
        orderBy: { lastMessageAt: "desc" },
      });
      return NextResponse.json(conversations);
    } catch {
      console.error("[Conversations] Customer history unavailable");
      return NextResponse.json({ error: "Không tải được lịch sử hội thoại." }, { status: 500 });
    }
  }
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  try {
    const rows = await prisma.conversation.findMany({
      where: conversationScope(user),
      include: { messages: { orderBy: { sentAt: "desc" }, take: 1, select: { content: true, aiMetadata: true } } },
      orderBy: { lastMessageAt: "desc" },
    });
    const tickets = rows.map(({ id, customerName, channel, platform, externalShopName, status, priority, latestIntent, latestSentiment, aiSummary, lastMessageAt, messages }) => {
      const legacySummary = z.object({ summary_reason: z.string() }).safeParse(messages[0]?.aiMetadata);
      return {
        id, customerName, channel, platform, externalShopName, priority, latestIntent, latestSentiment, lastMessageAt,
        status: displayStatus(status, priority, latestSentiment),
        aiSummary: aiSummary ?? (legacySummary.success ? legacySummary.data.summary_reason : null),
        lastMessagePreview: messages[0]?.content.slice(0, 140) ?? "",
      };
    });
    const rank = (status: TicketStatus) => status === "HUMAN_NEEDED" ? 0 : status === "BOT_ACTIVE" ? 1 : 2;
    return NextResponse.json(tickets.sort((a, b) => rank(a.status) - rank(b.status)));
  } catch {
    console.error("[Conversations] Queue lookup failed");
    return NextResponse.json({ error: "Không tải được danh sách hội thoại." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getCustomerSession();
  if (!user) return NextResponse.json({ error: "Hãy chọn tài khoản khách hàng." }, { status: 401 });
  const body = z.object({ newConversation: z.boolean().optional() }).strict().safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Yêu cầu hội thoại không hợp lệ." }, { status: 400 });

  try {
    const conversation = await prisma.$transaction(async (tx) => {
      // Serialize open-or-create requests per customer, including simultaneous tabs.
      await tx.user.update({ where: { id: user.id }, data: { updatedAt: new Date() } });
      const existing = await tx.conversation.findFirst({
        where: { ...conversationScope(user), status: { notIn: [...closed] } },
        select: { id: true },
        orderBy: { lastMessageAt: "desc" },
      });
      return (!body.data.newConversation && existing) || tx.conversation.create({
        data: { brandId: user.brandId, customerId: user.id, customerName: user.fullName, customerIdentifier: user.email, platform: "WEBSITE" },
        select: { id: true },
      });
    }, { isolationLevel: "ReadCommitted" });
    return NextResponse.json(conversation);
  } catch (error) {
    const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : error instanceof Error ? error.name : "UNKNOWN";
    console.error("[Conversations] Customer conversation unavailable:", code);
    return NextResponse.json({ error: "Không mở được hội thoại." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = ticketAction.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thao tác hội thoại không hợp lệ." }, { status: 400 });
  try {
    const takeover = input.data.action === "takeover";
    const result = await prisma.conversation.updateMany({
      where: { id: input.data.conversationId, ...conversationScope(user), status: { notIn: [...closed] } },
      data: takeover ? { status: "HUMAN_NEEDED", assignedAgentId: user.id } : { status: "CLOSED" },
    });
    return result.count ? NextResponse.json({ status: takeover ? "HUMAN_NEEDED" : "CLOSED" })
      : NextResponse.json({ error: "Hội thoại đã đóng hoặc không tồn tại." }, { status: 409 });
  } catch {
    console.error("[Conversations] Status update failed");
    return NextResponse.json({ error: "Không đổi được trạng thái hội thoại." }, { status: 500 });
  }
}

