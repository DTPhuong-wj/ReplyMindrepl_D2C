/** Signed, expiring ReplyMind sessions and conversation access scopes. */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Role, type Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { z } from "zod";

export const SESSION_COOKIE_NAME = "replymind_session";
export const CUSTOMER_COOKIE_NAME = "replymind_customer";
export const SESSION_MAX_AGE = 86400;

const sessionUserSchema = z.object({
  id: z.string().min(1),
  brandId: z.string().min(1),
  email: z.string().email(),
  fullName: z.string(),
  phone: z.string().nullable(),
  role: z.nativeEnum(Role),
});
const sessionSchema = z.object({ user: sessionUserSchema, expiresAt: z.number().int() });
export type SessionUser = z.infer<typeof sessionUserSchema>;

const authGlobal = globalThis as typeof globalThis & { replyMindDevSessionKey?: string };
function sessionKey(): string {
  const configured = process.env.JWT_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production") throw new Error("JWT_SECRET must be at least 32 characters");
  return authGlobal.replyMindDevSessionKey ??= randomBytes(32).toString("hex");
}

function signature(payload: string): Buffer {
  return createHmac("sha256", sessionKey()).update(payload).digest();
}

export function encodeSession(user: SessionUser): string {
  const expiresAt = Date.now() + SESSION_MAX_AGE * 1000;
  const payload = Buffer.from(JSON.stringify({ user, expiresAt })).toString("base64url");
  return `${payload}.${signature(payload).toString("base64url")}`;
}

export async function getSession(cookieName = SESSION_COOKIE_NAME): Promise<SessionUser | null> {
  const value = cookies().get(cookieName)?.value;
  if (!value || value.length > 4096) return null;
  try {
    const [payload, tokenSignature, extra] = value.split(".");
    if (!payload || !tokenSignature || extra !== undefined) return null;
    const expected = signature(payload);
    const supplied = Buffer.from(tokenSignature, "base64url");
    if (supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) return null;

    const session = sessionSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    return session.success && session.data.expiresAt > Date.now() ? session.data.user : null;
  } catch {
    return null;
  }
}

export function customerIdentifiers(user: Pick<SessionUser, "email" | "phone">): string[] {
  return user.phone ? [user.email, user.phone] : [user.email];
}

export function conversationScope(user: SessionUser): Prisma.ConversationWhereInput {
  return {
    brandId: user.brandId,
    ...(user.role === "CUSTOMER" ? { customerIdentifier: { in: customerIdentifiers(user) } } : {}),
  };
}

export async function getStaffSession(): Promise<SessionUser | null> {
  const user = await getSession();
  return user && user.role !== "CUSTOMER" ? user : null;
}

export async function getCustomerSession(): Promise<SessionUser | null> {
  const user = await getSession(CUSTOMER_COOKIE_NAME);
  return user?.role === "CUSTOMER" ? user : null;
}

export function demoLoginEnabled(): boolean {
  return process.env.REPLYMIND_DEMO_MODE === undefined
    ? process.env.NODE_ENV === "development"
    : process.env.REPLYMIND_DEMO_MODE === "true";
}
