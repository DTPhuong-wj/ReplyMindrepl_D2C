/** Shared MySQL order lookup and order-card serialization. */
import type { Order, Prisma, RefundTicket } from "@prisma/client";
import prisma from "@/lib/prisma";
import { orderItemSchema, type OrderCardData } from "@/types/chat";

interface CreateRefundTicketInput {
  orderId: string;
  reason: string;
  conversationId?: string | null;
  refundAmount?: number | null;
}

export function orderCodeFilter(brandId: string, orderCode: string): Prisma.OrderWhereInput {
  return { brandId, orderCode: orderCode.replace(/^#/, "").toUpperCase() };
}

export function toOrderCard(order: Order): OrderCardData {
  const items = Array.isArray(order.items)
    ? order.items.flatMap((item) => {
        const parsed = orderItemSchema.safeParse(item);
        return parsed.success ? [parsed.data] : [];
      })
    : [];

  return {
    id: order.id,
    orderCode: order.orderCode,
    trackingNumber: order.trackingNumber,
    customerName: order.customerName,
    items,
    totalAmount: order.totalAmount,
    status: order.status,
    shippingNote: order.shippingNote,
  };
}

export async function createRefundTicket(input: CreateRefundTicketInput): Promise<RefundTicket | null> {
  const { orderId, conversationId, reason, refundAmount } = input;
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) return null;

    const ticket = await tx.refundTicket.create({
      data: {
        brandId: order.brandId,
        orderId: order.id,
        conversationId: conversationId || null,
        reason,
        refundAmount: refundAmount ?? order.totalAmount,
        status: "REQUESTED",
      },
    });

    // Update the order and register the conversation event together.
    await tx.order.update({
      where: { id: order.id },
      data: { status: "REFUNDED", shippingNote: `Đã tạo phiếu hoàn tiền: ${reason}` },
    });

    if (conversationId) {
      await tx.message.create({
        data: {
          conversationId,
          brandId: order.brandId,
          senderType: "SYSTEM",
          content: `Đã tạo phiếu hoàn tiền #${ticket.id.slice(0, 8).toUpperCase()} cho đơn #${order.orderCode} (${ticket.refundAmount.toLocaleString("vi-VN")}đ).`,
        },
      });
    }
    return ticket;
  });
}
