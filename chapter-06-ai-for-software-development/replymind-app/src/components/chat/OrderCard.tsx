"use client";

import type { OrderCardData } from "@/types/chat";

interface OrderCardProps {
  order: OrderCardData;
  compact?: boolean;
}

interface CitationBadgesProps {
  citations?: string[];
}

const ORDER_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Chờ xác nhận", cls: "bg-amber-100 text-amber-800" },
  SHIPPING: { label: "Đang giao hàng", cls: "bg-blue-100 text-blue-800" },
  DELIVERED: { label: "Đã giao", cls: "bg-green-100 text-green-800" },
  CANCELLED: { label: "Đã hủy", cls: "bg-red-100 text-red-800" },
  REFUNDED: { label: "Đã hoàn tiền", cls: "bg-purple-100 text-purple-800" },
};

export function OrderCard({ order, compact = false }: OrderCardProps) {
  const badge = ORDER_STATUS_BADGE[order.status] ?? { label: order.status, cls: "bg-gray-100 text-gray-700" };
  const items = Array.isArray(order.items) ? order.items : [];

  return (
    <div className={`mt-2 rounded-xl border border-gray-200 bg-white text-gray-800 shadow-sm ${compact ? "p-2.5 text-xs" : "p-3 text-sm"}`}>
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-2 mb-2">
        <span className="font-bold text-brand-700">📦 #{order.orderCode}</span>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}>{badge.label}</span>
      </div>
      <div className="space-y-1">
        {items.map((item, idx) => (
          <div key={idx} className="flex justify-between text-xs text-gray-600">
            <span className="truncate pr-2">{item.name} ×{item.qty}</span>
            <span className="font-medium shrink-0">{(item.price * item.qty).toLocaleString("vi-VN")}đ</span>
          </div>
        ))}
      </div>
      <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
        <span className="text-gray-500">Vận đơn: <strong className="text-gray-700">{order.trackingNumber || "Đang tạo"}</strong></span>
        <span className="font-bold text-gray-900">{order.totalAmount.toLocaleString("vi-VN")}đ</span>
      </div>
      {order.shippingNote && (
        <p className="mt-1.5 text-[11px] text-gray-500 bg-gray-50 rounded px-2 py-1">{order.shippingNote}</p>
      )}
    </div>
  );
}

export function CitationBadges({ citations }: CitationBadgesProps) {
  if (!citations || citations.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {citations.map((c, idx) => (
        <span
          key={idx}
          className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-medium"
        >
          📎 [{c}]
        </span>
      ))}
    </div>
  );
}
