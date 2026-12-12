/** Bootstrap explicitly configured test accounts without overwriting existing users. */
import { createHash } from "node:crypto";
import type { Role } from "@prisma/client";
import { createDbClient } from "../scripts/db-client.mjs";
import bcrypt from "bcryptjs";
import { z } from "zod";

const env = z.object({
  SEED_BRAND_CODE: z.string().min(1).max(50),
  SEED_BRAND_NAME: z.string().min(1).max(100),
  SEED_ADMIN_EMAIL: z.string().email().max(150),
  SEED_ADMIN_PASSWORD: z.string().min(12).refine((s) => Buffer.byteLength(s) <= 72),
  SEED_USER1_EMAIL: z.string().email().max(150),
  SEED_USER1_PASSWORD: z.string().min(12).refine((s) => Buffer.byteLength(s) <= 72),
  SEED_USER2_EMAIL: z.string().email().max(150),
  SEED_USER2_PASSWORD: z.string().min(12).refine((s) => Buffer.byteLength(s) <= 72),
}).parse(process.env);

interface AccountInput { email: string; password: string; name: string; role: Role; }
const accounts: AccountInput[] = [
  { email: env.SEED_ADMIN_EMAIL.toLowerCase(), password: env.SEED_ADMIN_PASSWORD, name: "Quản trị viên kiểm thử", role: "ADMIN" },
  { email: env.SEED_USER1_EMAIL.toLowerCase(), password: env.SEED_USER1_PASSWORD, name: "Khách hàng kiểm thử 1", role: "CUSTOMER" },
  { email: env.SEED_USER2_EMAIL.toLowerCase(), password: env.SEED_USER2_PASSWORD, name: "Khách hàng kiểm thử 2", role: "CUSTOMER" },
];
const prisma = createDbClient();

function conversationId(userId: string): string {
  const hash = createHash("sha256").update(`replymind-bootstrap:${userId}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}

async function main(): Promise<void> {
  if (new Set(accounts.map((account) => account.email)).size !== accounts.length) throw new Error("Emails must be distinct");
  const brand = await prisma.brand.upsert({ where: { code: env.SEED_BRAND_CODE }, update: {}, create: { code: env.SEED_BRAND_CODE, name: env.SEED_BRAND_NAME, status: "ACTIVE" } });
  if (brand.status !== "ACTIVE") throw new Error("The configured brand is inactive");
  for (const account of accounts) {
    const passwordHash = await bcrypt.hash(account.password, 12);
    const user = await prisma.user.upsert({ where: { email: account.email }, update: {}, create: { email: account.email, fullName: account.name, role: account.role, brandId: brand.id, passwordHash } });
    if (user.brandId !== brand.id || user.role !== account.role || user.status !== "ACTIVE" || !await bcrypt.compare(account.password, user.passwordHash)) throw new Error("Existing account does not match the supplied settings; no password was changed");
    if (user.role === "CUSTOMER") await prisma.conversation.upsert({ where: { id: conversationId(user.id) }, update: {}, create: { id: conversationId(user.id), brandId: brand.id, customerId: user.id, customerIdentifier: user.email, customerName: user.fullName } });
  }
  console.log("Đã xác nhận ba tài khoản và hai hội thoại kiểm thử trong cơ sở dữ liệu.");
}

main().catch((error: unknown) => { console.error("Không thể khởi tạo tài khoản:", error instanceof Error ? error.message : "lỗi không xác định"); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
