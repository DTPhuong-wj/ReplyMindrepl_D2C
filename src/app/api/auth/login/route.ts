import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { CUSTOMER_COOKIE_NAME, createSession, SESSION_COOKIE_NAME, SESSION_MAX_AGE } from "@/lib/auth";
import prisma from "@/lib/prisma";

const loginSchema = z.object({ email: z.string().trim().email().max(150), password: z.string().min(1).max(200) }).strict();

export async function POST(req: NextRequest) {
  const input = loginSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thông tin đăng nhập không hợp lệ." }, { status: 400 });

  const data = input.data;
  try {
    const user = await prisma.user.findUnique({ where: { email: data.email.trim().toLowerCase() }, include: { brand: { select: { status: true } } } });
    const valid = user?.status === "ACTIVE" && user.brand.status === "ACTIVE" && (user.role === "CUSTOMER" || user.role === "ADMIN") && await bcrypt.compare(data.password, user.passwordHash);
    if (!user || !valid) return NextResponse.json({ error: "Không thể đăng nhập với tài khoản này." }, { status: 401 });

    const sessionUser = { id: user.id, brandId: user.brandId, email: user.email, fullName: user.fullName, phone: user.phone, role: user.role };
    const signed = await createSession(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const response = NextResponse.json({ user: { ...sessionUser, role: user.role === "CUSTOMER" ? "user" : "admin" } });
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

