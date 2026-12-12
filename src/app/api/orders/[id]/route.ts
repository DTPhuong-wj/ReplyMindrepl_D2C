/** Apply an explicit staff order action to the order named in the route. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { changeOrder } from "@/services/db/order.service";
import { shippingAddressSchema } from "@/types/chat";

interface OrderRouteContext {
  params: Promise<{ id: string }>;
}

const id = z.string().min(1).max(36);
const base = z.object({ conversationId: id });
const update = z.discriminatedUnion("action", [
  base.extend({ action: z.literal("address"), address: shippingAddressSchema }),
  base.extend({ action: z.literal("cancel") }),
  base.extend({ action: z.literal("refund"), reason: z.string().trim().min(1).max(255) }),
  base.extend({ action: z.literal("partial_refund"), reason: z.string().trim().min(1).max(255), amount: z.number().int().positive().max(2147483647) }),
]);

export async function PATCH(req: NextRequest, { params }: OrderRouteContext) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = update.safeParse(await req.json().catch(() => null));
  const orderId = id.safeParse((await params).id);
  if (!input.success || !orderId.success) return NextResponse.json({ error: "Thông tin thao tác không hợp lệ." }, { status: 400 });
  try {
    const source = await prisma.order.findFirst({ where: { id: orderId.data, brandId: user.brandId }, select: { platform: true } });
    if (!source) return NextResponse.json({ error: "Không tìm thấy đơn hàng." }, { status: 404 });
    if (source.platform !== "WEBSITE") return NextResponse.json({ error: "Nguồn đơn chưa được xác minh hoặc chưa có adapter sàn; vui lòng xử lý trực tiếp trên nền tảng." }, { status: 409 });
    const result = await changeOrder({ actor: user, conversationId: input.data.conversationId, order: { id: orderId.data }, change: input.data });
    return "error" in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result.order);
  } catch {
    console.error("[Orders] Update failed");
    return NextResponse.json({ error: "Không cập nhật được đơn hàng." }, { status: 500 });
  }
}
