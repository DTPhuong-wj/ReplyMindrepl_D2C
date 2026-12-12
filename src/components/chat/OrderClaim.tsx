"use client";

/** Customer form for matching an imported order to the logged-in account. */
import { useState, type FormEvent } from "react";
import { apiJson, type OrderCardData } from "@/types/chat";
import { OrderCard } from "@/components/chat/OrderCard";

interface OrderClaimProps { conversationId?: string | null; onLinked?: () => void; }
export function OrderClaim({ conversationId, onLinked }: OrderClaimProps) {
  const [orderCode, setOrderCode] = useState("");
  const [contact, setContact] = useState("");
  const [order, setOrder] = useState<OrderCardData | null>(null);
  const [warrantyUntil, setWarrantyUntil] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setOrder(null); setPending(true);
    try {
      const result = await apiJson<{ order: OrderCardData; warrantyUntil: string | null }>("/api/orders/claim", {
        method: "POST", body: JSON.stringify({ orderCode, contact, ...(conversationId ? { conversationId } : {}) }),
      });
      setOrder(result.order); setWarrantyUntil(result.warrantyUntil); onLinked?.();
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể tra cứu đơn hàng."); }
    finally { setPending(false); }
  }
  return <div className="rounded-xl border border-slate-200 bg-white p-4">
    <h3 className="text-sm font-semibold">Tra cứu đơn hàng &amp; bảo hành</h3>
    <p className="mt-1 text-xs leading-5 text-slate-500">Nhập mã đơn và email hoặc số điện thoại đã dùng khi đặt hàng và đăng ký tài khoản.</p>
    <form className="mt-3 space-y-2" onSubmit={submit}>
      <label className="block text-xs text-slate-600">Mã đơn<input className="desk-input mt-1 w-full" value={orderCode} onChange={event => setOrderCode(event.target.value)} required minLength={3} maxLength={50} /></label>
      <label className="block text-xs text-slate-600">Email hoặc số điện thoại<input className="desk-input mt-1 w-full" value={contact} onChange={event => setContact(event.target.value)} required minLength={5} maxLength={150} /></label>
      <button className="desk-primary w-full" disabled={pending}>{pending ? "Đang tra cứu…" : "Tra cứu đơn"}</button>
    </form>
    {error && <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>}
    {order && <div className="mt-3"><OrderCard order={order} compact /><p className="mt-2 text-xs text-slate-600">Hạn bảo hành: {warrantyUntil ? new Date(warrantyUntil).toLocaleDateString("vi-VN") : "Chưa có thông tin"}</p></div>}
  </div>;
}
