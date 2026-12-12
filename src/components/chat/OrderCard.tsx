"use client";

import { Bot, Lock, MapPin, Package, Wrench } from "lucide-react";
import { money, type ChatMessage, type OrderCardData } from "@/types/chat";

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
        <span className="flex items-center gap-1.5 font-bold text-slate-800"><Package size={15} /> #{order.orderCode}</span>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}>{badge.label}</span>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500"><span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold">{order.platform ?? "Nguồn chưa xác định"}</span>{order.externalShopName && <span>{order.externalShopName}</span>}{order.externalOrderId && <span>· Mã gốc: {order.externalOrderId}</span>}</div>
      <div className="space-y-1">
        {items.map((item, idx) => (
          <div key={idx} className="flex justify-between text-xs text-gray-600">
            <span className="truncate pr-2">{item.name} ×{item.qty}</span>
            <span className="font-medium shrink-0">{money(item.price * item.qty)}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
        <span className="text-gray-500">Vận đơn: <strong className="text-gray-700">{order.trackingNumber || "Đang tạo"}</strong></span>
        <span className="font-bold text-gray-900">{money(order.totalAmount)}</span>
      </div>
      {order.shippingAddress && <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-600"><MapPin size={13} className="mt-0.5 shrink-0" /> {order.shippingAddress}</p>}
      {order.refundRequested && <p className="mt-2 text-xs font-medium text-violet-700">Đang xử lý yêu cầu hoàn tiền</p>}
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
          {c}
        </span>
      ))}
    </div>
  );
}

interface MessageBubbleProps {
  message: ChatMessage;
  audience: "staff" | "customer";
}

export function MessageBubble({ message, audience }: MessageBubbleProps) {
  const customer = message.senderType === "CUSTOMER";
  const system = message.senderType === "SYSTEM";
  const internalNote = message.senderType === "INTERNAL_NOTE";
  const ai = message.senderType === "AI_REPLY" || message.senderType === "AI_DRAFT";
  const right = audience === "staff" ? !customer && !system : customer;
  const order = message.attachments?.orderCard;
  const tool = message.attachments?.toolUsed;
  const bubble = internalNote ? "bg-amber-50 text-amber-950 border-amber-300"
    : system ? "bg-amber-50 text-amber-950 border-amber-200"
    : ai ? "bg-indigo-50 text-indigo-950 border-indigo-200"
      : right ? "bg-[#243766] text-white border-transparent" : "bg-white text-slate-800 border-slate-200";
  return (
    <div className={`flex flex-col gap-1 ${system ? "items-center" : right ? "items-end" : "items-start"}`}>
      <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
        {ai && <Bot size={13} />}
        {internalNote && <Lock size={12} className="text-amber-700" />}
        {internalNote ? `Ghi chú nội bộ · ${message.sender?.fullName ?? "Nhân viên"}`
          : ai ? (message.senderType === "AI_DRAFT" ? "Bản nháp nội bộ" : "AI Copilot · Nhân viên đã duyệt")
          : system ? "Cập nhật đơn hàng"
          : customer ? (audience === "staff" ? "Khách hàng" : "Bạn")
          : message.sender?.fullName ?? "Nhân viên hỗ trợ"}
        <time dateTime={message.sentAt}>{new Date(message.sentAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</time>
      </div>
      <div className={`max-w-[90%] rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[84%] ${bubble}`}>
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
      </div>
      {(tool || order || Boolean(message.attachments?.citations?.length)) && <div className="w-fit max-w-[92%] text-left">
        {tool && <span className="mt-1 inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-800"><Wrench size={12} /> {tool === "update_shipping_address" ? "Tool used · Đã đổi địa chỉ" : "Tool used · Tra cứu đơn"}</span>}
        {order && <OrderCard order={order} compact />}
        <CitationBadges citations={message.attachments?.citations} />
      </div>}
    </div>
  );
}
