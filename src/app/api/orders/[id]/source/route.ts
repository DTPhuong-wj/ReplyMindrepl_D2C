/** Explicitly classify a legacy order after an administrator verifies its origin. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getCustomerContext } from "@/services/db/order.service";

interface RouteContext { params: Promise<{ id: string }>; }
const inputSchema = z.object({ conversationId: z.string().min(1).max(36), platform: z.literal("WEBSITE") }).strict();

export async function POST(req: NextRequest, { params }: RouteContext) {
  const actor = await getStaffSession();
  if (!actor) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = inputSchema.safeParse(await req.json().catch(() => null));
  const id = z.string().min(1).max(36).safeParse((await params).id);
  if (!input.success || !id.success) return NextResponse.json({ error: "Thông tin không hợp lệ." }, { status: 400 });
  try {
    const context = await getCustomerContext(actor, input.data.conversationId);
    if (!context?.orders.some((order) => order.id === id.data)) return NextResponse.json({ error: "Không tìm thấy đơn trong hội thoại này." }, { status: 404 });
    const updated = await prisma.order.updateMany({
      where: { id: id.data, brandId: actor.brandId, platform: null, externalOrderId: null, externalShopId: null },
      data: { platform: "WEBSITE" },
    });
    return updated.count ? NextResponse.json({ platform: "WEBSITE" }) : NextResponse.json({ error: "Đơn đã có nguồn hoặc có mã tham chiếu ngoài sàn; không thể xác nhận là Website." }, { status: 409 });
  } catch {
    console.error("[Orders] Source classification failed");
    return NextResponse.json({ error: "Không thể cập nhật nguồn đơn." }, { status: 500 });
  }
}
