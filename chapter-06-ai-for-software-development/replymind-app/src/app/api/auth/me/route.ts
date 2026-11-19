import { NextRequest, NextResponse } from "next/server";
import { demoLoginEnabled, getCustomerSession, getStaffSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = req.nextUrl.searchParams.get("audience") === "customer" ? await getCustomerSession() : await getStaffSession();
  const headers = { "X-ReplyMind-Demo": String(demoLoginEnabled()) };
  if (!session) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401, headers });
  }
  return NextResponse.json({ user: session }, { headers });
}

