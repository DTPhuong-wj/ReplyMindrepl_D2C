/** Customer-scoped order reads and transactional updates for ReplyMind. */
import type { Order, Prisma } from "@prisma/client";
import { z } from "zod";
import { conversationScope, type SessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { orderItemSchema, type CustomerContext, type OrderCardData } from "@/types/chat";

type OrderChange = { action: "address"; address: string } | { action: "cancel" } | { action: "refund"; reason: string } | { action: "partial_refund"; reason: string; amount: number };

interface ChangeOrderInput {
  actor: SessionUser;
  conversationId: string;
  order: { id: string } | { orderCode: string };
  change: OrderChange;
}

type ChangeOrderResult = { order: OrderCardData } | { error: string; status: 404 | 409 };
type CustomerLookup = Pick<Prisma.TransactionClient, "user">;
const openRefund = { status: { in: ["REQUESTED", "APPROVED"] as ("REQUESTED" | "APPROVED")[] } };
const stockItem = z.object({ productId: z.string().min(1).max(36), qty: z.number().int().positive().max(99) });

export function normalizeOrderCode(orderCode: string): string {
  return orderCode.replace(/^#/, "").toUpperCase();
}

export function toOrderCard(order: Order, refundRequested = false): OrderCardData {
  const items = Array.isArray(order.items)
    ? order.items.flatMap((item) => {
        const parsed = orderItemSchema.safeParse(item);
        return parsed.success ? [parsed.data] : [];
      })
    : [];
  return {
    id: order.id,
    orderCode: order.orderCode,
    trackingNumber: order.trackingNumber,
    customerName: order.customerName,
    items,
    totalAmount: order.totalAmount,
    status: order.status,
    shippingNote: order.shippingNote,
    shippingAddress: order.shippingAddress,
    refundRequested,
    platform: order.platform,
    externalOrderId: order.externalOrderId,
    externalShopName: order.externalShopName,
  };
}

async function findCustomer(db: CustomerLookup, brandId: string, identifier: string) {
  return db.user.findFirst({
    where: { brandId, role: "CUSTOMER", OR: [{ email: identifier }, { phone: identifier }] },
    select: { fullName: true, email: true, phone: true, customerTier: true },
  });
}

function linkedIdentifiers(identifier: string, customer: { email: string; phone: string | null } | null): string[] {
  return Array.from(new Set([identifier, customer?.email, customer?.phone].filter((value): value is string => Boolean(value))));
}

export async function getCustomerContext(actor: SessionUser, conversationId: string): Promise<CustomerContext | null> {
  const conversation = await prisma.conversation.findFirst({ where: { id: conversationId, ...conversationScope(actor) } });
  if (!conversation) return null;
  const customer = await findCustomer(prisma, conversation.brandId, conversation.customerIdentifier);
  const orders = await prisma.order.findMany({
    where: { brandId: conversation.brandId, ...(conversation.customerId ? { customerId: conversation.customerId } : { customerIdentifier: { in: linkedIdentifiers(conversation.customerIdentifier, customer) } }) },
    include: { refundTickets: { where: openRefund, select: { id: true }, take: 1 } },
    orderBy: { createdAt: "desc" },
  });
  const identifier = conversation.customerIdentifier;
  return {
    name: customer?.fullName ?? conversation.customerName,
    email: customer?.email ?? (identifier.includes("@") ? identifier : null),
    phone: customer?.phone ?? (/^\+?\d{8,15}$/.test(identifier) ? identifier : null),
    tier: customer?.customerTier ?? "STANDARD",
    totalSpent: orders.reduce((sum, order) => sum + (order.status === "DELIVERED" ? order.totalAmount : 0), 0),
    orders: orders.map((order) => toOrderCard(order, order.refundTickets.length > 0)),
  };
}

export async function findCustomerOrder(brandId: string, identifier: string, orderCode: string, customerId: string | null): Promise<OrderCardData | null> {
  const customer = await findCustomer(prisma, brandId, identifier);
  const order = await prisma.order.findFirst({
    where: { brandId, ...(customerId ? { customerId } : { customerIdentifier: { in: linkedIdentifiers(identifier, customer) } }), orderCode: normalizeOrderCode(orderCode) },
  });
  return order ? toOrderCard(order) : null;
}

export async function getCustomerOrders(actor: SessionUser): Promise<OrderCardData[]> {
  const orders = await prisma.order.findMany({
    where: { brandId: actor.brandId, customerId: actor.id },
    include: { refundTickets: { where: openRefund, select: { id: true }, take: 1 } },
    orderBy: { createdAt: "desc" },
  });
  return orders.map((order) => toOrderCard(order, order.refundTickets.length > 0));
}

export async function changeOrder(input: ChangeOrderInput): Promise<ChangeOrderResult> {
  const { actor, conversationId, change } = input;
  return prisma.$transaction(async (tx): Promise<ChangeOrderResult> => {
    const conversation = await tx.conversation.findFirst({ where: { id: conversationId, ...conversationScope(actor) } });
    if (!conversation) return { error: "Không tìm thấy hội thoại.", status: 404 };
    if (conversation.status === "CLOSED" || conversation.status === "RESOLVED") {
      return { error: "Hội thoại đã đóng.", status: 409 };
    }
    if (actor.role === "CUSTOMER" && (change.action !== "address" ||
      conversation.status === "HUMAN_NEEDED" || conversation.priority === "URGENT" ||
      conversation.latestSentiment === "ANGRY" || conversation.latestSentiment === "FRUSTRATED")) {
      return { error: "Nhân viên sẽ kiểm tra yêu cầu này.", status: 409 };
    }
    const active = await tx.conversation.updateMany({
      where: {
        id: conversationId,
        status: { notIn: actor.role === "CUSTOMER" ? ["CLOSED", "RESOLVED", "HUMAN_NEEDED"] : ["CLOSED", "RESOLVED"] },
      },
      data: { updatedAt: new Date() },
    });
    if (!active.count) return { error: "Nhân viên sẽ kiểm tra yêu cầu này.", status: 409 };

    const customer = await findCustomer(tx, conversation.brandId, conversation.customerIdentifier);
    const where = {
      ...input.order,
      brandId: conversation.brandId,
      ...(conversation.customerId ? { customerId: conversation.customerId } : { customerIdentifier: { in: linkedIdentifiers(conversation.customerIdentifier, customer) } }),
    };
    const order = await tx.order.findFirst({ where });
    if (!order) return { error: "Không tìm thấy đơn hàng của khách này.", status: 404 };
    if (order.platform !== "WEBSITE") return { error: "Đơn từ nguồn bên ngoài cần nhân viên xử lý; dữ liệu nhập không đồng bộ với sàn.", status: 409 };
    if ((change.action === "address" || change.action === "cancel") && !order.canSelfModify) return { error: "Đơn hàng cần nhân viên kiểm tra trước khi thay đổi.", status: 409 };
    if (change.action === "address" && order.shippingAddress === change.address) return { order: toOrderCard(order) };
    if (change.action === "partial_refund" && (!Number.isSafeInteger(change.amount) || change.amount <= 0 || change.amount >= order.totalAmount)) {
      return { error: "Số tiền hoàn một phần phải lớn hơn 0 và nhỏ hơn tổng giá trị đơn.", status: 409 };
    }

    const eligible = change.action === "address" ? ["PENDING", "PAID"] as const
      : change.action === "cancel" ? ["PENDING", "PAID"] as const : ["DELIVERED", "SHIPPING", "SHIPPED", "OUT_FOR_DELIVERY"] as const;
    // The conditional update also serializes refunds or edits for the same order.
    const claim = await tx.order.updateMany({
      where: { ...where, id: order.id, status: { in: [...eligible] } },
      data: {
        updatedAt: new Date(),
        ...(change.action === "address" ? { shippingAddress: change.address } : {}),
      },
    });
    if (!claim.count) return { error: "Trạng thái hiện tại của đơn không cho phép thao tác này.", status: 409 };

    const existingRefund = await tx.refundTicket.findFirst({ where: { orderId: order.id, ...openRefund } });
    if (existingRefund && change.action !== "address") {
      return { error: "Đơn đã có yêu cầu hoàn tiền đang xử lý.", status: 409 };
    }
    const reference = `#${order.orderCode}`;
    let content: string;
    if (change.action === "address") {
      content = `Đã cập nhật địa chỉ giao đơn ${reference}: ${change.address}.`;
    } else if (change.action === "cancel") {
      await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
      if (Array.isArray(order.items)) {
        for (const item of order.items) {
          const parsed = stockItem.safeParse(item);
          if (parsed.success) await tx.product.updateMany({ where: { id: parsed.data.productId, brandId: order.brandId }, data: { stock: { increment: parsed.data.qty } } });
        }
      }
      content = `Nhân viên đã hủy đơn ${reference} theo yêu cầu.`;
    } else {
      await tx.refundTicket.create({
        data: { brandId: order.brandId, orderId: order.id, conversationId, reason: change.reason, refundAmount: change.action === "partial_refund" ? change.amount : order.totalAmount },
      });
      content = change.action === "partial_refund"
        ? `Đã tạo yêu cầu hoàn tiền một phần ${change.amount.toLocaleString("vi-VN")} ₫ cho đơn ${reference}. Nhân viên sẽ thông báo khi hoàn tất.`
        : `Đã tạo yêu cầu hoàn tiền cho đơn ${reference}. Nhân viên sẽ thông báo khi hoàn tất.`;
    }
    const updated = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    const card = toOrderCard(updated, change.action === "refund" || change.action === "partial_refund" || Boolean(existingRefund));
    // Staff explicitly approves the notification by submitting the order action.
    if (actor.role !== "CUSTOMER") {
      const message = await tx.message.create({
        data: { brandId: order.brandId, conversationId, senderType: "SYSTEM", senderId: actor.id, content, attachments: { orderCard: card } },
      });
      await tx.conversation.updateMany({
        where: { id: conversationId, lastMessageAt: { lte: message.sentAt } },
        data: { lastMessageAt: message.sentAt },
      });
    }
    return { order: card };
  }, { isolationLevel: "ReadCommitted" });
}
