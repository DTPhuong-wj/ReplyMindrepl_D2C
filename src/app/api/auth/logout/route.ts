import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CUSTOMER_COOKIE_NAME, revokeSession, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const audience = req.nextUrl.searchParams.get("audience");
  const cookieName = audience === "customer" || (!audience && !(await cookies()).get(SESSION_COOKIE_NAME)) ? CUSTOMER_COOKIE_NAME : SESSION_COOKIE_NAME;
  await revokeSession(cookieName);
  const response = NextResponse.json({ success: true });
  response.cookies.set(cookieName, "", { path: "/", maxAge: 0 });
  return response;
}

