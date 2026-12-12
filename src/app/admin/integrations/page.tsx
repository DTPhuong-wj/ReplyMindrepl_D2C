"use client";

/** Import order records for after-sales support; no marketplace connection is implied. */
import Link from "next/link";
import { useState } from "react";
import { parseOrderCsv } from "@/lib/order-import-csv";
import { apiJson } from "@/types/chat";

export default function OrderRegistryPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ id: string; orderCode: string; customerName: string; platform: string | null; status: string; shippingAddress: string | null; totalAmount: number; canModifyDirectly: boolean }>>([]);
  const [searched, setSearched] = useState(false);
  async function lookup() {
    setLoading(true); setError(""); setSearched(false);
    try {
      const data = await apiJson<{ orders: typeof results }>(`/api/orders/lookup?query=${encodeURIComponent(query)}`);
      setResults(data.orders); setSearched(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể tra cứu."); }
    finally { setLoading(false); }
  }
  async function submit() {
    if (!file || loading) return;
    setLoading(true); setError(""); setNotice("");
    try {
      if (file.size > 1024 * 1024) throw new Error("Tệp CSV không được vượt quá 1 MB.");
      const orders = parseOrderCsv(await file.text());
      const result = await apiJson<{ imported: number }>("/api/admin/orders/import", { method: "POST", body: JSON.stringify({ orders }) });
      setNotice(`Đã nhập ${result.imported} đơn hàng vào cơ sở dữ liệu.`);
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể nhập đơn hàng."); }
    finally { setLoading(false); }
  }
  return <main className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900"><div className="mx-auto max-w-3xl">
    <Link href="/admin" className="text-sm font-semibold text-blue-700">← Về Inbox</Link>
    <h1 className="mt-6 text-2xl font-semibold">Quản lý đơn hàng hậu mãi</h1>
    <p className="mt-2 text-sm leading-6 text-slate-600">Nhập đơn từ tệp CSV của cửa hàng để nhân viên tra cứu. Tên kênh chỉ thể hiện nguồn dữ liệu; không có kết nối hoặc đồng bộ tự động với sàn.</p>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="font-semibold">Nhập đơn từ CSV</h2>
      <p className="mt-2 text-sm text-slate-600">Tiêu đề bắt buộc: orderCode, platform, customerName, customerIdentifier, items, totalAmount, status. Có thể thêm trackingNumber, shippingAddress.</p>
      <p className="mt-2 text-xs leading-5 text-slate-500">platform: SHOPEE, LAZADA, TIKI hoặc OFFLINE. Đơn WEBSITE được tạo trực tiếp tại cửa hàng. status: PENDING, PAID, PROCESSING, SHIPPED, OUT_FOR_DELIVERY, SHIPPING, DELIVERED, CANCELLED hoặc REFUNDED. items là mảng JSON, mỗi mục có name, qty, price; chuỗi JSON trong CSV phải được đặt trong dấu nháy kép và các dấu nháy bên trong phải được nhân đôi.</p>
      <input className="mt-5 block w-full text-sm" aria-label="Tệp CSV đơn hàng" type="file" accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      <button className="desk-primary mt-5" onClick={() => void submit()} disabled={!file || loading}>{loading ? "Đang nhập…" : "Nhập đơn hàng"}</button>
      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}{notice && <p role="status" className="mt-4 text-sm text-emerald-700">{notice}</p>}
    </section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="font-semibold">Tra cứu chính xác</h2>
      <p className="mt-2 text-sm text-slate-600">Tìm theo mã đơn, mã vận đơn, số điện thoại hoặc email.</p>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void lookup(); }}><input className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" aria-label="Thông tin tra cứu" value={query} onChange={e => setQuery(e.target.value)} minLength={3} maxLength={150} required /><button className="desk-primary" disabled={loading}>Tra cứu</button></form>
      {searched && !results.length && <p className="mt-4 text-sm text-slate-500">Không tìm thấy đơn hàng.</p>}
      <div className="mt-4 space-y-3">{results.map(order => <article key={order.id} className="rounded-xl border border-slate-200 p-4 text-sm"><p className="font-semibold">{order.orderCode} · {order.platform ?? "Chưa xác định"} · {order.status}</p><p className="mt-1 text-slate-600">{order.customerName} · {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(order.totalAmount)}</p><p className="mt-1 text-slate-600">{order.shippingAddress ?? "Chưa có địa chỉ"}</p><p className="mt-1 text-xs text-slate-500">{order.canModifyDirectly ? "Có thể xử lý trực tiếp theo điều kiện đơn hàng" : "Cần nhân viên kiểm tra yêu cầu thay đổi"}</p></article>)}</div>
    </section>
  </div></main>;
}
