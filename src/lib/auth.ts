/** Revocable database-backed sessions and customer ownership scopes. */
import { createHash, randomBytes } from "node:crypto";
import type { Prisma, Role } from "@prisma/client";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "replymind_session";
export const CUSTOMER_COOKIE_NAME = "replymind_customer";
export const SESSION_MAX_AGE = 86400;

export interface SessionUser {
  id: string;
  brandId: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
}

const digest = (token: string): string => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma.authSession.create({ data: { tokenHash: digest(token), userId, expiresAt: new Date(Date.now() + SESSION_MAX_AGE * 1000) } });
  return token;
}

export async function revokeSession(cookieName: string): Promise<void> {
  const token = (await cookies()).get(cookieName)?.value;
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) await prisma.authSession.deleteMany({ where: { tokenHash: digest(token) } });
}

export async function getSession(cookieName = SESSION_COOKIE_NAME): Promise<SessionUser | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const session = await prisma.authSession.findUnique({
    where: { tokenHash: digest(token) },
    select: { expiresAt: true, user: { select: { id: true, brandId: true, email: true, fullName: true, phone: true, role: true, status: true, brand: { select: { status: true } } } } },
  });
  if (!session || session.expiresAt <= new Date() || session.user.status !== "ACTIVE" || session.user.brand.status !== "ACTIVE") return null;
  const { id, brandId, email, fullName, phone, role } = session.user;
  return { id, brandId, email, fullName, phone, role };
}

export function customerIdentifiers(user: Pick<SessionUser, "email" | "phone">): string[] {
  return [user.email];
}

export function conversationScope(user: SessionUser): Prisma.ConversationWhereInput {
  return { brandId: user.brandId, ...(user.role === "CUSTOMER" ? { customerId: user.id } : {}) };
}

export async function getStaffSession(): Promise<SessionUser | null> {
  const user = await getSession();
  return user?.role === "ADMIN" ? user : null;
}

export async function getCustomerSession(): Promise<SessionUser | null> {
  const user = await getSession(CUSTOMER_COOKIE_NAME);
  return user?.role === "CUSTOMER" ? user : null;
}

/** Distinguish a signed-in customer from an unauthenticated caller on admin APIs. */
export async function staffAuthStatus(): Promise<401 | 403> {
  return await getCustomerSession() ? 403 : 401;
}
