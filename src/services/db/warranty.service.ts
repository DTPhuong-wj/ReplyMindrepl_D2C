/** Read-only warranty assessment with source policies and no invented return rules. */
import type { SessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function evaluateWarrantyAndReturn(actor: SessionUser, orderCode: string) {
  const order = await prisma.order.findFirst({ where: { brandId: actor.brandId, orderCode: orderCode.toUpperCase(), ...(actor.role === "CUSTOMER" ? { customerId: actor.id } : {}) } });
  if (!order) return null;
  const policies = await prisma.knowledgeBase.findMany({
    where: { brandId: actor.brandId, isActive: true, OR: [
      { title: { contains: "bảo hành", mode: "insensitive" } },
      { title: { contains: "đổi", mode: "insensitive" } },
      { title: { contains: "trả", mode: "insensitive" } },
      { category: { contains: "bảo hành", mode: "insensitive" } },
      { category: { contains: "đổi", mode: "insensitive" } },
    ] }, select: { id: true, title: true, content: true }, take: 10,
  });
  const remainingMs = order.warrantyUntil ? order.warrantyUntil.getTime() - Date.now() : null;
  const daysRemaining = remainingMs === null ? null : Math.ceil(remainingMs / 86400000);
  return {
    orderCode: order.orderCode, status: order.status, platform: order.platform, deliveredAt: order.deliveredAt,
    warrantyUntil: order.warrantyUntil, daysRemaining,
    warrantyStatus: remainingMs === null ? "UNKNOWN" : remainingMs >= 0 ? "IN_DATE" : "EXPIRED",
    // A date alone cannot establish product/condition/channel eligibility.
    returnStatus: "REQUIRES_REVIEW" as const,
    policies,
  };
}
