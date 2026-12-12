/** Prisma client for Node scripts, using the same verified TLS settings as the app. */
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
const require = createRequire(`${process.cwd()}/package.json`);
require("@next/env").loadEnvConfig(process.cwd());
export function createDbClient() {
  const url = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
  const ca = process.env.SUPABASE_DB_CA_CERT;
  if (url && ca) url.searchParams.delete("sslmode");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url?.toString(), max: 1, ...(ca ? { ssl: { ca: ca.replace(/\\n/g, "\n"), rejectUnauthorized: true } } : {}) }) });
}
