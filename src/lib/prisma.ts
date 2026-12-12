import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Supabase's pooler may require its own CA, supplied as PEM via a server secret.
// Remove sslmode from the URL so pg does not overwrite the explicit TLS options.
const databaseUrl = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
if (databaseUrl && process.env.SUPABASE_DB_CA_CERT) databaseUrl.searchParams.delete("sslmode");

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: databaseUrl?.toString(), max: 1,
      ...(process.env.SUPABASE_DB_CA_CERT ? { ssl: { ca: process.env.SUPABASE_DB_CA_CERT.replace(/\\n/g, "\n"), rejectUnauthorized: true } } : {}),
    }),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    // Supabase may require multiple network round trips per transaction.
    transactionOptions: { maxWait: 10000, timeout: 30000 },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
