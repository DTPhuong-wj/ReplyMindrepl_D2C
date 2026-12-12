/** Exact, authenticated order lookup, scoped to the current brand and customer. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession, getStaffSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { toOrderCard } from "@/services/db/order.service";

const querySchema = z.string().trim().min(3).max(150);

export async function GET(req: NextRequest) {
  const actor = await getStaffSession() ?? await getCustomerSession();
  if (!actor) return NextResponse.json({ error: "Vui lòng đăng nhập để tra cứu." }, { status: 401 });
  const query = querySchema.safeParse(req.nextUrl.searchParams.get("query"));
  if (!query.success) return NextResponse.json({ error: "Vui lòng nhập mã đơn, mã vận đơn, số điện thoại hoặc email hợp lệ." }, { status: 400 });
  try {
    const value = query.data.replace(/^#/, "");
    const orders = await prisma.order.findMany({
      where: {
        brandId: actor.brandId,
        ...(actor.role === "CUSTOMER" ? { customerId: actor.id } : {}),
        OR: [
          { orderCode: { equals: value, mode: "insensitive" } },
          { trackingNumber: { equals: value, mode: "insensitive" } },
          { customerIdentifier: { equals: value, mode: "insensitive" } },
          { customerPhone: value },
          { customerEmail: { equals: value, mode: "insensitive" } },
          { customer: { is: { phone: value } } },
          { customer: { is: { email: { equals: value, mode: "insensitive" } } } },
        ],
      },
      orderBy: { createdAt: "desc" }, take: 50,
    });
    return NextResponse.json({ orders: orders.map(order => ({ ...toOrderCard(order), warrantyUntil: order.warrantyUntil, canModifyDirectly: order.platform === "WEBSITE" && order.canSelfModify && ["PENDING", "PAID"].includes(order.status) })) });
  } catch {
    console.error("[Order lookup] Database query failed");
    return NextResponse.json({ error: "Không thể tra cứu đơn hàng. Vui lòng thử lại." }, { status: 500 });
  }
}
