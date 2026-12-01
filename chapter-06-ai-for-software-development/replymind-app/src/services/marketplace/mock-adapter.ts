/** Offline adapter registry. Every fixture is synthetic and projected into the public demo contract. */
import type { MarketplacePlatform, MarketplaceSnapshot, SyncedOrder } from "@/types/marketplace";

interface CartFixture {
  sku: string;
  name: string;
  quantity: number;
  currentPrice: number;
  previousPrice: number;
  startsInSeconds: number;
  durationSeconds: number;
}

interface MarketplaceFixture {
  alias: string;
  cart: readonly CartFixture[];
  orders: readonly Omit<SyncedOrder, "platform">[];
}

interface SnapshotClock {
  demoStartedAt: Date;
  syncedAt: Date;
}

export interface PlatformAdapter {
  readSnapshot(clock: SnapshotClock): MarketplaceSnapshot;
}

const fixtures: Record<MarketplacePlatform, MarketplaceFixture> = {
  SHOPEE: {
    alias: "demo-shopee",
    cart: [
      { sku: "headphones", name: "Tai nghe Bluetooth chống ồn", quantity: 1, currentPrice: 899_000, previousPrice: 1_049_000, startsInSeconds: 125, durationSeconds: 1800 },
      { sku: "bottle", name: "Bình giữ nhiệt 550 ml", quantity: 2, currentPrice: 179_000, previousPrice: 219_000, startsInSeconds: -90, durationSeconds: 900 },
    ],
    orders: [
      { orderCode: "SP-DEMO-1042", status: "PROCESSING", shippingCarrier: "Vận chuyển Demo A", trackingStatus: "PICKUP_PENDING", totalAmount: 489_000, discountAmount: 80_000 },
      { orderCode: "SP-DEMO-1038", status: "COMPLETED", shippingCarrier: "Vận chuyển Demo A", trackingStatus: "DELIVERED", totalAmount: 259_000, discountAmount: 40_000 },
    ],
  },
  LAZADA: {
    alias: "demo-lazada",
    cart: [
      { sku: "keyboard", name: "Bàn phím cơ không dây", quantity: 1, currentPrice: 690_000, previousPrice: 650_000, startsInSeconds: 4350, durationSeconds: 1800 },
      { sku: "charger", name: "Củ sạc nhanh GaN 65 W", quantity: 1, currentPrice: 319_000, previousPrice: 379_000, startsInSeconds: 720, durationSeconds: 1200 },
    ],
    orders: [
      { orderCode: "LZ-DEMO-2084", status: "SHIPPED", shippingCarrier: "Vận chuyển Demo B", trackingStatus: "IN_TRANSIT", totalAmount: 739_000, discountAmount: 120_000 },
      { orderCode: "LZ-DEMO-2079", status: "PROCESSING", shippingCarrier: "Vận chuyển Demo B", trackingStatus: "PICKUP_PENDING", totalAmount: 319_000, discountAmount: 60_000 },
    ],
  },
  TIKI: {
    alias: "demo-tiki",
    cart: [
      { sku: "lamp", name: "Đèn bàn LED chỉnh sáng", quantity: 1, currentPrice: 369_000, previousPrice: 420_000, startsInSeconds: 1320, durationSeconds: 2400 },
      { sku: "notebook", name: "Sổ tay bìa vải A5", quantity: 2, currentPrice: 119_000, previousPrice: 119_000, startsInSeconds: 3630, durationSeconds: 900 },
    ],
    orders: [
      { orderCode: "TK-DEMO-3091", status: "COMPLETED", shippingCarrier: "Vận chuyển Demo C", trackingStatus: "DELIVERED", totalAmount: 369_000, discountAmount: 51_000 },
      { orderCode: "TK-DEMO-3086", status: "SHIPPED", shippingCarrier: "Vận chuyển Demo C", trackingStatus: "IN_TRANSIT", totalAmount: 238_000, discountAmount: 20_000 },
    ],
  },
};

function createMockAdapter(platform: MarketplacePlatform, fixture: MarketplaceFixture): PlatformAdapter {
  return {
    readSnapshot({ demoStartedAt, syncedAt }) {
      return {
        mode: "MOCK",
        demoStartedAt: demoStartedAt.toISOString(),
        account: {
          platform,
          shopUsername: fixture.alias,
          connectionStatus: "CONNECTED",
          lastSyncedAt: syncedAt.toISOString(),
        },
        cartItems: fixture.cart.map((item) => {
          const priceChangeAmount = item.currentPrice - item.previousPrice;
          const start = demoStartedAt.getTime() + item.startsInSeconds * 1000;
          return {
            id: platform + ":" + item.sku,
            platform,
            productName: item.name,
            quantity: item.quantity,
            currentPrice: item.currentPrice,
            previousPrice: item.previousPrice,
            priceChangeAmount,
            priceChangePercent: item.previousPrice ? Math.round(priceChangeAmount / item.previousPrice * 1000) / 10 : null,
            saleStartTime: new Date(start).toISOString(),
            saleEndTime: new Date(start + item.durationSeconds * 1000).toISOString(),
          };
        }),
        orders: fixture.orders.map((order) => ({
          platform,
          orderCode: order.orderCode,
          status: order.status,
          shippingCarrier: order.shippingCarrier,
          trackingStatus: order.trackingStatus,
          totalAmount: order.totalAmount,
          discountAmount: order.discountAmount,
        })),
      };
    },
  };
}

export const marketplaceAdapters: Record<MarketplacePlatform, PlatformAdapter> = {
  SHOPEE: createMockAdapter("SHOPEE", fixtures.SHOPEE),
  LAZADA: createMockAdapter("LAZADA", fixtures.LAZADA),
  TIKI: createMockAdapter("TIKI", fixtures.TIKI),
};
