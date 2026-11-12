import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "replymind_session";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  brandId: string;
}

export async function getSession(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

    if (!sessionCookie?.value) {
      return null;
    }

    const decoded = Buffer.from(sessionCookie.value, "base64").toString("utf-8");
    const user: SessionUser = JSON.parse(decoded);
    return user;
  } catch {
    return null;
  }
}

export function encodeSession(user: SessionUser): string {
  return Buffer.from(JSON.stringify(user)).toString("base64");
}

export function isStaffRole(role: string): boolean {
  return ["ADMIN", "MANAGER", "SUPERVISOR", "AGENT"].includes(role);
}
