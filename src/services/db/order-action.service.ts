/** Resolve order actions or record a human-handled request when direct changes are blocked. */
import type { SessionUser } from "@/lib/auth";
import { changeOrder } from "@/services/db/order.service";
import { createAfterSalesRequest } from "@/services/db/after-sales.service";

export async function performOrderAction(actor: SessionUser, orderId: string, conversationId: string, change: { action: "address"; address: string } | { action: "cancel" }) {
  const result = await changeOrder({ actor, conversationId, order: { id: orderId }, change });
  if ("order" in result || result.status !== 409) return result;
  const reason = change.action === "address" ? `Khách yêu cầu đổi địa chỉ sang: ${change.address}` : "Khách yêu cầu hủy đơn hàng.";
  const request = await createAfterSalesRequest(actor, orderId, conversationId, reason);
  return request ? { request: { id: request.id, status: request.status } } : { error: "Không tìm thấy đơn hàng hoặc hội thoại hợp lệ.", status: 404 as const };
}
