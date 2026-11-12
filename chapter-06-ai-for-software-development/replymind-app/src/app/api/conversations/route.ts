import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const brand = await prisma.brand.findFirst();
    if (!brand) return NextResponse.json([]);

    const where: Record<string, unknown> = { brandId: brand.id };
    if (status === "OPEN") where.status = "OPEN";
    if (status === "URGENT") where.priority = "URGENT";

    const conversations = await prisma.conversation.findMany({
      where,
      include: {
        assignedAgent: { select: { id: true, fullName: true } },
        messages: { orderBy: { sentAt: "desc" }, take: 1, select: { content: true, sentAt: true, senderType: true } },
      },
      orderBy: [{ priority: "asc" }, { lastMessageAt: "desc" }],
    });

    const result = conversations.map((c) => ({
      id: c.id,
      customerName: c.customerName,
      customerIdentifier: c.customerIdentifier,
      channel: c.channel,
      status: c.status,
      priority: c.priority,
      latestIntent: c.latestIntent,
      latestSentiment: c.latestSentiment,
      assignedAgent: c.assignedAgent,
      lastMessagePreview: c.messages[0]?.content?.slice(0, 80) ?? "",
      lastMessageAt: c.messages[0]?.sentAt ?? c.lastMessageAt,
      lastSenderType: c.messages[0]?.senderType ?? null,
      createdAt: c.createdAt,
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Conversations GET]", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { customerName, customerIdentifier, channel } = await req.json();
    const brand = await prisma.brand.findFirst();
    if (!brand) return NextResponse.json({ error: "Chưa có brand" }, { status: 400 });

    const agent = await prisma.user.findFirst({ where: { brandId: brand.id, role: "AGENT" } });

    const conversation = await prisma.conversation.create({
      data: {
        brandId: brand.id,
        customerName: customerName || "Khách hàng",
        customerIdentifier: customerIdentifier || `guest-${Date.now()}`,
        channel: channel || "WEB_CHAT",
        assignedAgentId: agent?.id ?? null,
        status: "OPEN",
        priority: "MEDIUM",
      },
    });

    return NextResponse.json(conversation, { status: 201 });
  } catch (error) {
    console.error("[Conversations POST]", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

