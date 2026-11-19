import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { CUSTOMER_COOKIE_NAME, demoLoginEnabled, encodeSession, SESSION_COOKIE_NAME, SESSION_MAX_AGE } from "@/lib/auth";
import prisma from "@/lib/prisma";

const demoEmails = {
  admin: "admin@lumina.vn",
  manager: "manager@lumina.vn",
  agent: "agent@lumina.vn",
  customer: "customer@lumina.vn",
  an: "an@lumina.vn",
  mai: "mai.tran@gmail.com",
} as const;

const loginSchema = z.union([
  z.object({ demo: z.enum(["admin", "manager", "agent", "customer", "an", "mai"]) }),
  z.object({ email: z.string().trim().email().max(150), password: z.string().min(1).max(200) }),
]);

export async function POST(req: NextRequest) {
  const input = loginSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thông tin đăng nhập không hợp lệ." }, { status: 400 });

  const data = input.data;
  if ("demo" in data && !demoLoginEnabled()) {
    return NextResponse.json({ error: "Đăng nhập nhanh chỉ khả dụng trong chế độ demo." }, { status: 403 });
  }

  try {
    const email = "demo" in data ? demoEmails[data.demo] : data.email;
    const user = await prisma.user.findUnique({ where: { email }, include: { brand: { select: { code: true } } } });
    const valid = user?.status === "ACTIVE" && ("demo" in data
      ? user.brand.code === "lumina-skincare"
      : await bcrypt.compare(data.password, user.passwordHash));
    if (!user || !valid) return NextResponse.json({ error: "Không thể đăng nhập với tài khoản này." }, { status: 401 });

    const sessionUser = { id: user.id, brandId: user.brandId, email: user.email, fullName: user.fullName, phone: user.phone, role: user.role };
    const signed = encodeSession(sessionUser);
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const response = NextResponse.json({ user: sessionUser });
    response.cookies.set(user.role === "CUSTOMER" ? CUSTOMER_COOKIE_NAME : SESSION_COOKIE_NAME, signed, {
      httpOnly: true,
      secure: req.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });
    return response;
  } catch {
    console.error("[Auth Login] Login unavailable");
    return NextResponse.json({ error: "Không thể đăng nhập. Kiểm tra cấu hình máy chủ." }, { status: 500 });
  }
}

