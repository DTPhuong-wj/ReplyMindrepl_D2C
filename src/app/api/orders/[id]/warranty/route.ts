/** Return only a scoped order's warranty facts and current knowledge-base policies. */
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession, getStaffSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { evaluateWarrantyAndReturn } from "@/services/db/warranty.service";
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getStaffSession() ?? await getCustomerSession();
  if (!actor) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  if (!z.string().min(1).max(36).safeParse((await params).id).success) return NextResponse.json({ error: "Mã đơn không hợp lệ." }, { status: 400 });
  try {
    const order = await prisma.order.findFirst({ where: { id: (await params).id, brandId: actor.brandId, ...(actor.role === "CUSTOMER" ? { customerId: actor.id } : {}) }, select: { orderCode: true } });
    const assessment = order && await evaluateWarrantyAndReturn(actor, order.orderCode);
    return assessment ? NextResponse.json(assessment) : NextResponse.json({ error: "Không tìm thấy đơn hàng." }, { status: 404 });
  } catch { console.error("[Warranty] Lookup failed"); return NextResponse.json({ error: "Không thể kiểm tra bảo hành." }, { status: 500 }); }
}
