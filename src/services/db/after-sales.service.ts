/** Persist after-sales requests and route the associated conversation to a human. */
import { conversationScope, type SessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function createAfterSalesRequest(actor: SessionUser, orderId: string, conversationId: string, reason: string, type: "WARRANTY" | "EXCHANGE" | "REFUND" | "OTHER" = "OTHER") {
  return prisma.$transaction(async tx => {
    const conversation = await tx.conversation.findFirst({ where: { id: conversationId, ...conversationScope(actor), status: { notIn: ["CLOSED", "RESOLVED"] } } });
    if (!conversation) return null;
    const order = await tx.order.findFirst({ where: {
      id: orderId, brandId: actor.brandId,
      ...(conversation.customerId ? { customerId: conversation.customerId } : { customerIdentifier: conversation.customerIdentifier }),
    } });
    if (!order) return null;
    const request = await tx.afterSalesRequest.create({ data: { brandId: actor.brandId, orderId, conversationId, reason, type } });
    const note = `Yêu cầu hậu mãi đơn #${order.orderCode} (nguồn ${order.platform ?? "chưa xác định"}): ${reason}`;
    await tx.conversation.update({ where: { id: conversationId }, data: { status: "HUMAN_NEEDED", aiSummary: note } });
    await tx.message.create({ data: { brandId: actor.brandId, conversationId, senderType: "INTERNAL_NOTE", content: note } });
    return request;
  });
}
