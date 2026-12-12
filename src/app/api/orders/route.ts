import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomInt } from "node:crypto";
import { getCustomerSession, getStaffSession, staffAuthStatus } from "@/lib/auth";
import { getCustomerContext, getCustomerOrders } from "@/services/db/order.service";
import prisma from "@/lib/prisma";

const id = z.string().min(1).max(36);
const checkoutSchema = z.object({
  productId: id,
  quantity: z.number().int().min(1).max(99),
  address: z.string().trim().min(8).max(255).regex(/^[^\r\n<>]+$/),
  phone: z.string().trim().regex(/^\+?\d{8,15}$/),
}).strict();

/** Create a customer order using the current price and stock in the database. */
export async function POST(req: NextRequest) {
  const customer = await getCustomerSession();
  if (!customer) return NextResponse.json({ error: "Vui lòng đăng nhập bằng tài khoản khách hàng." }, { status: 401 });
  const input = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thông tin đặt hàng không hợp lệ." }, { status: 400 });
  try {
    const order = await prisma.$transaction(async (tx) => {
      const account = await tx.user.findFirst({ where: { id: customer.id, brandId: customer.brandId, role: "CUSTOMER", status: "ACTIVE" } });
      if (!account) throw new Error("CUSTOMER_UNAVAILABLE");
      const product = await tx.product.findFirst({ where: { id: input.data.productId, brandId: customer.brandId, isActive: true } });
      if (!product || product.price < 0 || product.price * input.data.quantity > 2147483647) throw new Error("PRODUCT_UNAVAILABLE");
      const claimed = await tx.product.updateMany({ where: { id: product.id, brandId: customer.brandId, isActive: true, price: product.price, stock: { gte: input.data.quantity } }, data: { stock: { decrement: input.data.quantity } } });
      if (!claimed.count) throw new Error("PRODUCT_UNAVAILABLE");
      await tx.user.update({ where: { id: account.id }, data: { phone: input.data.phone } });
      return tx.order.create({ data: {
        brandId: customer.brandId,
        platform: "WEBSITE",
        canSelfModify: true,
        customerPhone: input.data.phone,
        customerEmail: account.email,
        orderCode: `WEB-${randomInt(100000000000, 999999999999)}`,
        customerName: account.fullName,
        customerIdentifier: account.email,
        customerId: account.id,
        items: [{ productId: product.id, name: product.name, qty: input.data.quantity, price: product.price }],
        totalAmount: product.price * input.data.quantity,
        shippingAddress: input.data.address,
      } });
    });
    return NextResponse.json({ id: order.id, orderCode: order.orderCode }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && (error.message === "PRODUCT_UNAVAILABLE" || error.message === "CUSTOMER_UNAVAILABLE")) {
      return NextResponse.json({ error: "Sản phẩm hoặc tài khoản không khả dụng; hãy tải lại và thử lại." }, { status: 409 });
    }
    console.error("[Orders] Checkout failed");
    return NextResponse.json({ error: "Không thể tạo đơn hàng; vui lòng kiểm tra thông tin và thử lại." }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("audience") === "customer") {
    const customer = await getCustomerSession();
    if (!customer) return NextResponse.json({ error: "Cần phiên khách hàng." }, { status: 401 });
    try {
      const orders = await getCustomerOrders(customer);
      return NextResponse.json(orders);
    } catch {
      console.error("[Orders] Customer orders lookup failed");
      return NextResponse.json({ error: "Không tải được đơn hàng của bạn." }, { status: 500 });
    }
  }

  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const conversationId = id.safeParse(req.nextUrl.searchParams.get("conversationId"));
  if (!conversationId.success) return NextResponse.json({ error: "Chọn hội thoại để xem đơn hàng." }, { status: 400 });
  try {
    const context = await getCustomerContext(user, conversationId.data);
    return context ? NextResponse.json(context) : NextResponse.json({ error: "Không tìm thấy hội thoại." }, { status: 404 });
  } catch {
    console.error("[Orders] Context lookup failed");
    return NextResponse.json({ error: "Không tải được dữ liệu đơn hàng." }, { status: 500 });
  }
}
