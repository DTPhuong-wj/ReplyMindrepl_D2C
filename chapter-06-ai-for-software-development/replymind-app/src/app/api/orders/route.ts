import { OrderStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { orderCodeFilter, toOrderCard } from "@/services/db/order.service";

const querySchema = z.object({
  customerIdentifier: z.string().nullable(),
  orderCode: z.string().nullable(),
});

const updateSchema = z.object({
  orderId: z.string().min(1),
  status: z.nativeEnum(OrderStatus),
  shippingNote: z.string().nullish(),
  conversationId: z.string().nullish(),
});

const refundHistory = { refundTickets: { orderBy: { createdAt: "desc" as const } } };

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const { customerIdentifier, orderCode } = querySchema.parse({
      customerIdentifier: searchParams.get("customerIdentifier"),
      orderCode: searchParams.get("orderCode"),
    });

    const brand = await prisma.brand.findFirst();
    if (!brand) return NextResponse.json([]);

    if (orderCode) {
      const order = await prisma.order.findFirst({
        where: orderCodeFilter(brand.id, orderCode),
        include: refundHistory,
      });
      return NextResponse.json(order ? { ...order, ...toOrderCard(order) } : null);
    }

    const orders = await prisma.order.findMany({
      where: { brandId: brand.id, ...(customerIdentifier ? { customerIdentifier } : {}) },
      include: refundHistory,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(orders.map((order) => ({ ...order, ...toOrderCard(order) })));
  } catch {
    console.error("[Orders GET] Order lookup failed");
    return NextResponse.json({ error: "Lỗi tải danh sách đơn hàng" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const input = updateSchema.safeParse(await req.json().catch(() => null));
    if (!input.success) {
      return NextResponse.json({ error: "orderId và status hợp lệ là bắt buộc" }, { status: 400 });
    }
    const { orderId, status, shippingNote, conversationId } = input.data;

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        status,
        ...(shippingNote ? { shippingNote } : {}),
      },
      include: { refundTickets: true },
    });

    // Ghi log hệ thống vào hội thoại nếu có conversationId
    if (conversationId) {
      await prisma.message.create({
        data: {
          conversationId,
          brandId: updated.brandId,
          senderType: "SYSTEM",
          content: `Đơn hàng #${updated.orderCode} đã được cập nhật trạng thái thành ${updated.status}.`,
        },
      });
    }

    return NextResponse.json(updated);
  } catch {
    console.error("[Orders PATCH] Order update failed");
    return NextResponse.json({ error: "Lỗi cập nhật đơn hàng" }, { status: 500 });
  }
}
