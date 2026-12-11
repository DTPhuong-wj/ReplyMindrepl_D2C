import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession, getStaffSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const audience = req.nextUrl.searchParams.get("audience");
  const session = audience === "customer" ? await getCustomerSession() : audience === "staff" ? await getStaffSession() : await getStaffSession() ?? await getCustomerSession();
  if (!session) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }
  return NextResponse.json({ user: { ...session, role: session.role === "CUSTOMER" ? "user" : "admin" } });
}

