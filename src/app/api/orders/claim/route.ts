/** Link an imported order only after a rate-limited order-code and contact match. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { toOrderCard } from "@/services/db/order.service";

const claimSchema = z.object({
  orderCode: z.string().trim().min(3).max(50).regex(/^[A-Za-z0-9_-]+$/).transform(v => v.toUpperCase()),
  contact: z.string().trim().min(5).max(150),
  conversationId: z.string().min(1).max(36).optional(),
}).strict();
const normalize = (value: string) => value.trim().toLowerCase().replace(/[\s().-]/g, "");

export async function POST(req: NextRequest) {
  const actor = await getCustomerSession();
  if (!actor) return NextResponse.json({ error: "Vui lòng đăng nhập để tra cứu." }, { status: 401 });
  const body = claimSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Thông tin tra cứu không hợp lệ." }, { status: 400 });
  try {
    const result = await prisma.$transaction(async tx => {
      // Serialize claims per account; do not reveal whether the code exists.
      await tx.user.update({ where: { id: actor.id }, data: { updatedAt: new Date() } });
      const since = new Date(Date.now() - 15 * 60 * 1000);
      const attempts = await tx.orderClaimAttempt.count({ where: { brandId: actor.brandId, userId: actor.id, createdAt: { gte: since } } });
      if (attempts >= 5) return { throttled: true } as const;
      await tx.orderClaimAttempt.create({ data: { brandId: actor.brandId, userId: actor.id } });
      if (body.data.conversationId) {
        const conversation = await tx.conversation.findFirst({ where: { id: body.data.conversationId, brandId: actor.brandId, customerId: actor.id, status: { notIn: ["CLOSED", "RESOLVED"] } }, select: { id: true } });
        if (!conversation) return { matched: false } as const;
      }
      const order = await tx.order.findFirst({ where: { brandId: actor.brandId, orderCode: body.data.orderCode } });
      const contact = normalize(body.data.contact);
      const matchesOrder = order && [order.customerEmail, order.customerPhone, order.customerIdentifier].some(v => v && normalize(v) === contact);
      const matchesAccount = [actor.email, actor.phone].some(v => v && normalize(v) === contact);
      if (!order || !matchesOrder || !matchesAccount || (order.customerId && order.customerId !== actor.id)) return { matched: false } as const;
      const linked = await tx.order.updateMany({ where: { id: order.id, brandId: actor.brandId, OR: [{ customerId: null }, { customerId: actor.id }] }, data: { customerId: actor.id } });
      if (!linked.count) return { matched: false } as const;
      if (body.data.conversationId) await tx.conversation.updateMany({ where: { id: body.data.conversationId, brandId: actor.brandId, customerId: actor.id }, data: { verifiedOrderId: order.id } });
      return { matched: true, order: toOrderCard(order), warrantyUntil: order.warrantyUntil } as const;
    });
    if ("throttled" in result) return NextResponse.json({ error: "Quá nhiều lần thử. Vui lòng thử lại sau 15 phút." }, { status: 429 });
    if (!result.matched) return NextResponse.json({ error: "Không thể xác nhận thông tin. Vui lòng kiểm tra mã đơn và thông tin liên hệ của tài khoản." }, { status: 404 });
    return NextResponse.json({ order: result.order, warrantyUntil: result.warrantyUntil });
  } catch {
    console.error("[Order claim] Verification unavailable");
    return NextResponse.json({ error: "Không thể xác nhận đơn hàng. Vui lòng thử lại." }, { status: 500 });
  }
}
