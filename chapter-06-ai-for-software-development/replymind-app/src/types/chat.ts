/** Shared wire contracts for chat, order cards and draft replies. */
import { z } from "zod";

export const orderItemSchema = z.object({
  name: z.string(),
  qty: z.number(),
  price: z.number(),
});

const orderCardSchema = z.object({
  id: z.string(),
  orderCode: z.string(),
  trackingNumber: z.string().nullable(),
  customerName: z.string(),
  items: z.array(orderItemSchema),
  totalAmount: z.number(),
  status: z.string(),
  shippingNote: z.string().nullable(),
});

export type OrderCardData = z.infer<typeof orderCardSchema>;

export const messageAttachmentsSchema = z.object({
  orderCard: orderCardSchema.nullish(),
  citations: z.array(z.string()).optional(),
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
