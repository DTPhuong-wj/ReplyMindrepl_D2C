/** Allowlisted exchange contract for the Chapter 5 marketplace demo. */
import { z } from "zod";

export const marketplacePlatforms = ["SHOPEE", "LAZADA", "TIKI"] as const;
export const marketplacePlatformSchema = z.enum(marketplacePlatforms);
export type MarketplacePlatform = z.infer<typeof marketplacePlatformSchema>;

export const marketplaceScopes = ["CART_ITEMS", "ORDERS", "SHIPPING_TRACKING", "PRICE_DELTA", "DEAL_COUNTDOWN"] as const;
const scopes = z.array(z.enum(marketplaceScopes)).length(marketplaceScopes.length)
  .refine((values) => new Set(values).size === marketplaceScopes.length, "Cần xác nhận đủ năm quyền demo.");

export const demoSessionTtlMs = 86_400_000;
const utcTime = z.string().datetime();
const money = z.number().int().nonnegative();

export const marketplaceRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("CONNECT"), scopes }).strict(),
  z.object({ action: z.literal("SYNC"), scopes, demoStartedAt: utcTime }).strict(),
]);

const marketplaceAccountSchema = z.object({
  platform: marketplacePlatformSchema,
  shopUsername: z.string().regex(/^demo-[a-z]+$/),
  connectionStatus: z.literal("CONNECTED"),
  lastSyncedAt: utcTime,
}).strict();

const cartItemSchema = z.object({
  id: z.string().min(1),
  platform: marketplacePlatformSchema,
  productName: z.string().min(1),
  quantity: z.number().int().positive(),
  currentPrice: money,
  previousPrice: money,
  priceChangeAmount: z.number().int(),
  priceChangePercent: z.number().finite().nullable(),
  saleStartTime: utcTime,
  saleEndTime: utcTime,
}).strict();

const orderSchema = z.object({
  platform: marketplacePlatformSchema,
  orderCode: z.string().min(1),
  status: z.enum(["PROCESSING", "SHIPPED", "COMPLETED"]),
  shippingCarrier: z.string().min(1),
  trackingStatus: z.enum(["PICKUP_PENDING", "IN_TRANSIT", "DELIVERED"]),
  totalAmount: money,
  discountAmount: money,
}).strict();

export const marketplaceSnapshotSchema = z.object({
  mode: z.literal("MOCK"),
  demoStartedAt: utcTime,
  account: marketplaceAccountSchema,
  cartItems: z.array(cartItemSchema),
  orders: z.array(orderSchema),
}).strict();

export type MarketplaceSnapshot = z.infer<typeof marketplaceSnapshotSchema>;
export type SyncedCartItem = z.infer<typeof cartItemSchema>;
export type SyncedOrder = z.infer<typeof orderSchema>;
