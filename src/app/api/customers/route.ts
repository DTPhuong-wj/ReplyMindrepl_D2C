/** List customer accounts from the administrator's brand. */
import { NextResponse } from "next/server";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  try {
    const customers = await prisma.user.findMany({
      where: { brandId: user.brandId, role: "CUSTOMER" },
      select: { id: true, fullName: true, email: true, phone: true, createdAt: true, status: true, _count: { select: { customerOrders: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(customers.map(({ _count, ...customer }) => ({ ...customer, orderCount: _count.customerOrders })));
  } catch {
    console.error("[Customers] Lookup failed");
    return NextResponse.json({ error: "Không tải được danh sách khách hàng." }, { status: 500 });
  }
}
