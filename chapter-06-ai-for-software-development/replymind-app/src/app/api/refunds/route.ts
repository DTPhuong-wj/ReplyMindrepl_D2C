import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { createRefundTicket } from "@/services/db/order.service";

const orderIdSchema = z.string().nullable();
const refundSchema = z.object({
  orderId: z.string().min(1),
  conversationId: z.string().nullish(),
  reason: z.string().min(1),
  refundAmount: z.number().finite().nonnegative().nullish(),
});

export async function GET(req: NextRequest) {
  try {
    const orderId = orderIdSchema.parse(req.nextUrl.searchParams.get("orderId"));

    const brand = await prisma.brand.findFirst();
    if (!brand) return NextResponse.json([]);

    const tickets = await prisma.refundTicket.findMany({
      where: {
        brandId: brand.id,
        ...(orderId ? { orderId } : {}),
      },
      include: { order: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(tickets);
  } catch {
    console.error("[Refunds GET] Refund ticket lookup failed");
    return NextResponse.json({ error: "Lỗi tải phiếu hoàn tiền" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const input = refundSchema.safeParse(await req.json().catch(() => null));
    if (!input.success) {
      return NextResponse.json({ error: "Thông tin phiếu hoàn tiền không hợp lệ" }, { status: 400 });
    }

    const ticket = await createRefundTicket(input.data);
    if (!ticket) {
      return NextResponse.json({ error: "Đơn hàng không tồn tại" }, { status: 404 });
    }

    return NextResponse.json(ticket, { status: 201 });
  } catch {
    console.error("[Refunds POST] Refund ticket creation failed");
    return NextResponse.json({ error: "Lỗi tạo phiếu hoàn tiền" }, { status: 500 });
  }
}
