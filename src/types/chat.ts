/** Shared wire contracts for chat, order cards and draft replies. */
import { z } from "zod";

export const orderItemSchema = z.object({
  name: z.string(),
  qty: z.number(),
  price: z.number(),
});

export const shippingAddressSchema = z.string().trim().min(8).max(255).regex(/^[^\r\n<>]+$/);

const orderCardSchema = z.object({
  id: z.string(),
  orderCode: z.string(),
  trackingNumber: z.string().nullable(),
  customerName: z.string(),
  items: z.array(orderItemSchema),
  totalAmount: z.number(),
  status: z.string(),
  shippingNote: z.string().nullable(),
  shippingAddress: z.string().nullish(),
  refundRequested: z.boolean().optional(),
  platform: z.enum(["WEBSITE", "SHOPEE", "LAZADA", "TIKI", "OFFLINE"]).nullable().optional(),
  externalOrderId: z.string().nullable().optional(),
  externalShopName: z.string().nullable().optional(),
});

export type OrderCardData = z.infer<typeof orderCardSchema>;

export const messageAttachmentsSchema = z.object({
  orderCard: orderCardSchema.nullish(),
  citations: z.array(z.string()).optional(),
  toolUsed: z.enum(["lookup_order", "update_shipping_address"]).optional(),
});

export interface ChatMessage {
  id: string;
  content: string;
  senderType: string;
  sender?: { fullName: string } | null;
  attachments?: z.infer<typeof messageAttachmentsSchema> | null;
  sentAt: string;
}

export interface ReplyDraft {
  draftReply: string;
  citations: string[];
  suggestedAction: string;
  orderCard?: OrderCardData | null;
}

export type TicketStatus = "BOT_ACTIVE" | "HUMAN_NEEDED" | "OPEN" | "CLOSED";

export interface Ticket {
  id: string;
  customerName: string;
  channel: string;
  platform?: "WEBSITE" | "SHOPEE" | "LAZADA" | "TIKI" | "OFFLINE" | null;
  externalShopName?: string | null;
  status: TicketStatus;
  priority: string;
  latestIntent: string | null;
  latestSentiment: string | null;
  aiSummary: string | null;
  lastMessagePreview: string;
  lastMessageAt: string;
}

export interface CustomerContext {
  name: string;
  email: string | null;
  phone: string | null;
  tier: "STANDARD" | "VIP";
  totalSpent: number;
  orders: OrderCardData[];
}

export const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(value);

export async function apiJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    cache: "no-store",
    ...options,
    headers: { ...(options?.body ? { "Content-Type": "application/json" } : {}), ...options?.headers },
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(data);
    throw new Error(error.success ? error.data.error : "Máy chủ không thể xử lý yêu cầu.");
  }
  return data as T;
}
