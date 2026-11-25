/** Apply an explicit staff order action to the order named in the route. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";
import { changeOrder } from "@/services/db/order.service";
import { shippingAddressSchema } from "@/types/chat";

interface OrderRouteContext {
  params: { id: string };
}

const id = z.string().min(1).max(36);
const base = z.object({ conversationId: id });
const update = z.discriminatedUnion("action", [
  base.extend({ action: z.literal("address"), address: shippingAddressSchema }),
  base.extend({ action: z.literal("cancel") }),
  base.extend({ action: z.literal("refund"), reason: z.string().trim().min(1).max(255) }),
]);

export async function PATCH(req: NextRequest, { params }: OrderRouteContext) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = update.safeParse(await req.json().catch(() => null));
  const orderId = id.safeParse(params.id);
  if (!input.success || !orderId.success) return NextResponse.json({ error: "Thông tin thao tác không hợp lệ." }, { status: 400 });
  try {
    const result = await changeOrder({ actor: user, conversationId: input.data.conversationId, order: { id: orderId.data }, change: input.data });
    return "error" in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result.order);
  } catch {
    console.error("[Orders] Update failed");
    return NextResponse.json({ error: "Không cập nhật được đơn hàng." }, { status: 500 });
  }
}
