import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { changeOrder } from "@/services/db/order.service";

const id = z.string().min(1).max(36);
const refundSchema = z.object({ orderId: id, conversationId: id, reason: z.string().trim().min(1).max(255) });

export async function GET(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const orderId = id.nullable().safeParse(req.nextUrl.searchParams.get("orderId"));
  if (!orderId.success) return NextResponse.json({ error: "Mã đơn không hợp lệ." }, { status: 400 });
  try {
    const tickets = await prisma.refundTicket.findMany({
      where: { brandId: user.brandId, ...(orderId.data ? { orderId: orderId.data } : {}) },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(tickets);
  } catch {
    console.error("[Refunds] Lookup failed");
    return NextResponse.json({ error: "Không tải được yêu cầu hoàn tiền." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = refundSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thông tin hoàn tiền không hợp lệ." }, { status: 400 });
  try {
    const { orderId, conversationId, reason } = input.data;
    const result = await changeOrder({ actor: user, conversationId, order: { id: orderId }, change: { action: "refund", reason } });
    return "error" in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result.order, { status: 201 });
  } catch {
    console.error("[Refunds] Creation failed");
    return NextResponse.json({ error: "Không tạo được yêu cầu hoàn tiền." }, { status: 500 });
  }
}
