/** Register a customer against an explicitly configured or unambiguous brand. */
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CUSTOMER_COOKIE_NAME, createSession, SESSION_MAX_AGE } from "@/lib/auth";
import prisma from "@/lib/prisma";

const registration = z.object({
  email: z.string().trim().email().max(150).transform((value) => value.toLowerCase()),
  password: z.string().min(12).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?\d{8,15}$/).optional(),
  defaultAddress: z.string().trim().min(8).max(255).optional(),
}).strict();

export async function POST(req: NextRequest) {
  const input = registration.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thông tin đăng ký không hợp lệ; mật khẩu cần ít nhất 12 ký tự và tối đa 72 byte." }, { status: 400 });
  try {
    const brandCode = process.env.REPLYMIND_BRAND_CODE;
    const brands = await prisma.brand.findMany({ where: { status: "ACTIVE", ...(brandCode ? { code: brandCode } : {}) }, select: { id: true }, take: 2 });
    if (brands.length !== 1) return NextResponse.json({ error: "Cửa hàng chưa được cấu hình để đăng ký." }, { status: 503 });
    const passwordHash = await bcrypt.hash(input.data.password, 12);
    const user = await prisma.user.create({ data: { brandId: brands[0].id, email: input.data.email, fullName: input.data.fullName, phone: input.data.phone, defaultAddress: input.data.defaultAddress, passwordHash, role: "CUSTOMER" }, select: { id: true, brandId: true, email: true, fullName: true, phone: true } });
    const token = await createSession(user.id);
    const response = NextResponse.json({ user: { ...user, role: "user" } }, { status: 201 });
    response.cookies.set(CUSTOMER_COOKIE_NAME, token, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE });
    return response;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "Email hoặc số điện thoại đã được sử dụng." }, { status: 409 });
    console.error("[Auth Register] Registration unavailable");
    return NextResponse.json({ error: "Không thể đăng ký. Vui lòng thử lại." }, { status: 500 });
  }
}
