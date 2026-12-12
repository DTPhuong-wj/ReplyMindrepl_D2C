/** Admin-only import into the order registry; marketplace labels do not imply API access. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { parseOrderCsv } from "@/lib/order-import-csv";

const item = z.object({ name: z.string().trim().min(1).max(150), qty: z.number().int().positive(), price: z.number().int().nonnegative() }).strict();
const row = z.object({
  orderCode: z.string().trim().min(1).max(50).regex(/^[A-Za-z0-9_-]+$/).transform(s => s.toUpperCase()),
  platform: z.enum(["SHOPEE", "LAZADA", "TIKI", "OFFLINE"]),
  customerName: z.string().trim().min(1).max(100),
  customerIdentifier: z.string().trim().min(3).max(100),
  items: z.array(item).min(1).max(100),
  totalAmount: z.number().int().nonnegative().max(2147483647),
  status: z.enum(["PENDING", "PAID", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "SHIPPING", "DELIVERED", "CANCELLED", "REFUNDED"]),
  customerPhone: z.string().trim().max(32).nullable().optional(),
  customerEmail: z.string().email().max(150).nullable().optional(),
  warrantyUntil: z.string().datetime().nullable().optional().transform(value => value ? new Date(value) : null),
  deliveredAt: z.string().datetime().nullable().optional().transform(value => value ? new Date(value) : null),
  shippingAddress: z.string().trim().max(255).nullable().optional(),
  trackingNumber: z.string().trim().max(100).nullable().optional(),
}).strict();
const inputSchema = z.object({ orders: z.array(row).min(1).max(500) }).strict();

export async function POST(req: NextRequest) {
  const actor = await getStaffSession();
  if (!actor) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > 1024 * 1024) return NextResponse.json({ error: "Tệp vượt quá 1 MB." }, { status: 413 });
  let parsed: unknown;
  try {
    const type = req.headers.get("content-type") ?? "";
    if (type.startsWith("multipart/form-data")) {
      const file = (await req.formData()).get("file");
      if (!(file instanceof File) || file.size > 1024 * 1024) return NextResponse.json({ error: "Vui lòng cung cấp tệp CSV tối đa 1 MB." }, { status: 400 });
      parsed = { orders: parseOrderCsv(await file.text()) };
    } else {
      const raw = await req.text();
      if (new TextEncoder().encode(raw).length > 1024 * 1024) return NextResponse.json({ error: "Tệp vượt quá 1 MB." }, { status: 413 });
      parsed = type.startsWith("text/csv") ? { orders: parseOrderCsv(raw) } : JSON.parse(raw);
    }
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Nội dung nhập không hợp lệ." }, { status: 400 }); }
  const input = inputSchema.safeParse(parsed);
  if (!input.success) return NextResponse.json({ error: "Dữ liệu đơn hàng không hợp lệ.", details: input.error.issues.slice(0, 10).map(i => ({ path: i.path, message: i.message })) }, { status: 400 });
  if (new Set(input.data.orders.map(order => order.orderCode)).size !== input.data.orders.length) return NextResponse.json({ error: "Tệp có mã đơn trùng nhau." }, { status: 400 });
  try {
    await prisma.$transaction(async tx => {
      for (const order of input.data.orders) {
        const existing = await tx.order.findUnique({ where: { orderCode: order.orderCode }, select: { brandId: true, platform: true, customerId: true, customerIdentifier: true, customerEmail: true, customerPhone: true } });
        if (existing && (existing.brandId !== actor.brandId || existing.platform !== order.platform)) throw new Error("CONFLICT");
        if (existing?.customerId && (existing.customerIdentifier !== order.customerIdentifier || (order.customerEmail !== undefined && existing.customerEmail !== order.customerEmail) || (order.customerPhone !== undefined && existing.customerPhone !== order.customerPhone))) throw new Error("CONFLICT");
        // Never infer ownership of an existing account from unverified contact details.
        if (existing) {
          const updated = await tx.order.updateMany({ where: { orderCode: order.orderCode, brandId: actor.brandId, platform: order.platform }, data: order });
          if (!updated.count) throw new Error("CONFLICT");
        } else await tx.order.create({ data: { ...order, brandId: actor.brandId } });
      }
    });
    return NextResponse.json({ imported: input.data.orders.length });
  } catch (error) {
    if (error instanceof Error && error.message === "CONFLICT") return NextResponse.json({ error: "Mã đơn đã tồn tại hoặc thuộc nguồn không được phép ghi đè." }, { status: 409 });
    console.error("[Order import] Database transaction failed");
    return NextResponse.json({ error: "Không thể nhập đơn hàng; không có thay đổi nào được lưu." }, { status: 500 });
  }
}
