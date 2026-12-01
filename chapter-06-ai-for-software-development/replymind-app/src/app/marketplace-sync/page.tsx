"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Bell, BellOff, Check, CircleAlert, Clock3, Link2, Package, RefreshCw, ShieldCheck, ShoppingBag, ShoppingCart, Truck, Unlink, X } from "lucide-react";
import { z } from "zod";
import { demoSessionTtlMs, marketplacePlatforms, marketplaceScopes, marketplaceSnapshotSchema, type MarketplacePlatform, type MarketplaceSnapshot, type SyncedCartItem, type SyncedOrder } from "@/types/marketplace";

const platforms: Record<MarketplacePlatform, { name: string; badge: string; accent: string; pattern: string }> = {
  SHOPEE: { name: "Shopee", badge: "bg-orange-50 text-orange-800 ring-orange-200", accent: "bg-[#ef5639] text-white", pattern: "bg-[#ef5639]" },
  LAZADA: { name: "Lazada", badge: "bg-indigo-50 text-indigo-800 ring-indigo-200", accent: "bg-gradient-to-br from-[#4335b5] to-[#bc397f] text-white", pattern: "bg-gradient-to-r from-[#4335b5] to-[#bc397f]" },
  TIKI: { name: "Tiki", badge: "bg-teal-50 text-teal-800 ring-teal-200", accent: "bg-[#087e83] text-white", pattern: "bg-[#087e83]" },
};

const permissions = ["Giỏ hàng", "Đơn hàng", "Trạng thái vận chuyển", "Biến động giá", "Lịch Flash Sale"];
const storageKey = "replymind.marketplace.demo.v1";
const storedDemo = z.object({ snapshots: z.array(marketplaceSnapshotSchema).max(3), reminders: z.array(z.string()).max(20) }).strict();
const moneyFormat = new Intl.NumberFormat("vi-VN");
const timeFormat = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const percentFormat = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const cash = (value: number) => moneyFormat.format(value) + "đ";
const orderStatus = { PROCESSING: "Đang xử lý", SHIPPED: "Đã gửi hàng", COMPLETED: "Hoàn tất" };
const tracking = {
  PICKUP_PENDING: { label: "Đang lấy hàng", badge: "bg-amber-50 text-amber-900" },
  IN_TRANSIT: { label: "Đang trung chuyển", badge: "bg-blue-50 text-blue-800" },
  DELIVERED: { label: "Giao thành công", badge: "bg-emerald-50 text-emerald-800" },
};

function saleClock(item: SyncedCartItem, now: number) {
  const start = Date.parse(item.saleStartTime);
  const end = Date.parse(item.saleEndTime);
  const phase = now < start ? "upcoming" : now < end ? "live" : "ended";
  const seconds = Math.max(0, Math.ceil(((phase === "upcoming" ? start : end) - now) / 1000));
  const formatted = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0")).join(":");
  return { phase, formatted };
}

function PlatformBadge({ platform }: { platform: MarketplacePlatform }) {
  const style = platforms[platform];
  return <span className={"inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset " + style.badge}>{style.name}</span>;
}

export default function MarketplaceSyncPage() {
  const [snapshots, setSnapshots] = useState<MarketplaceSnapshot[]>([]);
  const [reminders, setReminders] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const [selected, setSelected] = useState<MarketplacePlatform | null>(null);
  const [busy, setBusy] = useState<MarketplacePlatform | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const current = Date.now();
    setNow(current);
    try {
      const parsed = storedDemo.safeParse(JSON.parse(sessionStorage.getItem(storageKey) ?? "null"));
      if (parsed.success) {
        const active = parsed.data.snapshots.filter((snapshot) => {
          const age = current - Date.parse(snapshot.demoStartedAt);
          return age >= 0 && age < demoSessionTtlMs;
        });
        const items = new Set(active.flatMap((snapshot) => snapshot.cartItems.map((item) => item.id)));
        setSnapshots(active);
        setReminders(parsed.data.reminders.filter((id) => items.has(id)));
      }
    } catch {
      setNotice("Trình duyệt không khôi phục được phiên demo. Bạn vẫn có thể kết nối lại.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ snapshots, reminders }));
    } catch {
      setNotice("Phiên demo sẽ không được khôi phục khi tải lại trang.");
    }
  }, [snapshots, reminders, ready]);

  const hasSnapshots = snapshots.length > 0;
  useEffect(() => {
    if (!hasSnapshots) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasSnapshots]);

  const cart = snapshots.flatMap((snapshot) => snapshot.cartItems);
  const orders = snapshots.flatMap((snapshot) => snapshot.orders);
  const liveReminders = cart.filter((item) => reminders.includes(item.id) && saleClock(item, now).phase === "live");

  async function readPlatform(platform: MarketplacePlatform, previous?: MarketplaceSnapshot) {
    setBusy(platform);
    setNotice("");
    setError("");
    try {
      const payload = previous
        ? { action: "SYNC", scopes: marketplaceScopes, demoStartedAt: previous.demoStartedAt }
        : { action: "CONNECT", scopes: marketplaceScopes };
      const response = await fetch("/api/marketplace-sync/" + platform, {
        method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(10000),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const failure = z.object({ message: z.string() }).safeParse(data);
        throw new Error(failure.success ? failure.data.message : "Không đọc được dữ liệu demo.");
      }
      const result = marketplaceSnapshotSchema.parse(data);
      setNow(Date.now());
      setSnapshots((current) => previous ? current.map((snapshot) => snapshot.account.platform === platform ? result : snapshot) : [...current, result]);
      setNotice((previous ? "Đã đồng bộ " : "Đã kết nối ") + platforms[platform].name + " ở chế độ demo.");
      setSelected(null);
    } catch (failure) {
      setError(failure instanceof z.ZodError ? "Dữ liệu demo không đúng định dạng." :
        failure instanceof Error && failure.name !== "TimeoutError" ? failure.message : "Không thể kết nối máy chủ demo.");
    } finally {
      setBusy(null);
    }
  }

  function disconnect(snapshot: MarketplaceSnapshot) {
    const ids = new Set(snapshot.cartItems.map((item) => item.id));
    setSnapshots((current) => current.filter((item) => item.account.platform !== snapshot.account.platform));
    setReminders((current) => current.filter((id) => !ids.has(id)));
    setError("");
    setNotice("Đã ngắt kết nối " + platforms[snapshot.account.platform].name + " và bỏ dữ liệu của sàn này trong phiên.");
  }

  function toggleReminder(id: string) {
    setReminders((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <main className="min-h-screen bg-[#f5f7fa] text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-7">
          <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800 hover:text-indigo-800"><ArrowLeft size={17} /> ReplyMind</Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-900"><span className="size-1.5 rounded-full bg-indigo-500" /> Dữ liệu mô phỏng</span>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-9 px-4 pb-14 pt-8 sm:px-7 sm:pt-11">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.045em] text-[#162843] sm:text-[40px] sm:leading-tight">Đồng bộ sàn thương mại</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">Theo dõi giỏ hàng, giá, lịch Flash Sale và vận chuyển từ ba sàn ở một nơi.</p>
          </div>
          <span className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"><Link2 size={16} className="text-indigo-700" /> {snapshots.length}/3 sàn đã kết nối</span>
        </div>

        <section aria-labelledby="connections-heading">
          <h2 id="connections-heading" className="text-xl font-semibold tracking-tight">Kết nối tài khoản sàn</h2>
          <p className="mt-1 text-sm text-slate-600">Ủy quyền chỉ đọc cho từng sàn. Phiên demo không yêu cầu thông tin đăng nhập thật.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 sm:gap-4">
            {marketplacePlatforms.map((platform) => {
              const style = platforms[platform];
              const snapshot = snapshots.find((item) => item.account.platform === platform);
              return <article key={platform} aria-label={style.name} className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pt-5 sm:p-5">
                <div aria-hidden="true" className={"absolute inset-x-0 top-0 h-1 " + style.pattern} />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={"grid size-11 shrink-0 place-items-center rounded-xl " + style.accent}><ShoppingBag size={21} aria-hidden="true" /></div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold">{style.name}</h3>
                      {snapshot && <p className="truncate text-xs text-slate-500">{snapshot.account.shopUsername}</p>}
                    </div>
                  </div>
                  <span className={"mt-1 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-medium " + (snapshot ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600")}>
                    {snapshot ? "Đã kết nối" : "Chưa kết nối"}
                  </span>
                </div>
                {snapshot ? <>
                  <p className="mb-3 mt-4 text-xs text-slate-600">Đồng bộ lúc <time dateTime={snapshot.account.lastSyncedAt}>{timeFormat.format(new Date(snapshot.account.lastSyncedAt))}</time></p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="desk-button" disabled={busy !== null} onClick={() => readPlatform(platform, snapshot)}><RefreshCw size={14} /> {busy === platform ? "Đang đồng bộ…" : "Đồng bộ"}</button>
                    <button type="button" className="desk-button" disabled={busy !== null} onClick={() => disconnect(snapshot)}><Unlink size={14} /> Ngắt kết nối</button>
                  </div>
                </> : <button type="button" className="desk-primary mt-4 w-fit" disabled={!ready || busy !== null} onClick={() => { setError(""); setNotice(""); setSelected(platform); }}><Link2 size={15} /> Đăng nhập &amp; Kết nối</button>}
              </article>;
            })}
          </div>
          {notice && <p role="status" className="mt-3 text-sm text-slate-700">{notice}</p>}
          {error && !selected && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
        </section>

        <section aria-labelledby="cart-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="cart-heading" className="text-xl font-semibold tracking-tight">Giỏ hàng &amp; canh mua</h2>
            {cart.length > 0 && <span className="text-sm text-slate-600">{cart.length} sản phẩm</span>}
          </div>
          <p className="mt-1 text-sm text-slate-600">So sánh với giá trước đó và bật nhắc khi Flash Sale mở trong tab này.</p>
          {liveReminders.length > 0 && <div role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            <Bell size={16} className="mt-0.5 shrink-0" /><span>Flash Sale đang mở cho {liveReminders.map((item) => item.productName).join(", ")}.</span>
          </div>}
          {cart.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {cart.map((item) => <CartCard key={item.id} item={item} clock={saleClock(item, now)} enabled={reminders.includes(item.id)} onToggle={() => toggleReminder(item.id)} />)}
          </div> : <EmptyState icon="cart" title="Chưa có sản phẩm đã đồng bộ" description="Kết nối một sàn để xem giá và lịch mở Flash Sale." />}
        </section>

        <section aria-labelledby="orders-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="orders-heading" className="text-xl font-semibold tracking-tight">Đơn hàng &amp; vận chuyển</h2>
            {orders.length > 0 && <span className="text-sm text-slate-600">{orders.length} đơn đã đồng bộ</span>}
          </div>
          <p className="mt-1 text-sm text-slate-600">Xem tiến độ giao hàng và khoản giảm giá của từng đơn.</p>
          {orders.length > 0 ? <OrderList orders={orders} /> : <EmptyState icon="order" title="Chưa có đơn hàng đã đồng bộ" description="Trạng thái vận chuyển sẽ xuất hiện sau khi bạn kết nối sàn." />}
        </section>
      </div>

      {selected && <ConsentDialog platform={selected} busy={busy === selected} error={error} onDismiss={() => { setSelected(null); setError(""); }} onConfirm={() => readPlatform(selected)} />}
    </main>
  );
}

interface CartCardProps {
  item: SyncedCartItem;
  clock: ReturnType<typeof saleClock>;
  enabled: boolean;
  onToggle: () => void;
}

function CartCard({ item, clock, enabled, onToggle }: CartCardProps) {
  const delta = item.priceChangeAmount;
  const deltaClass = delta < 0 ? "bg-emerald-50 text-emerald-800" : delta > 0 ? "bg-rose-50 text-rose-800" : "bg-slate-100 text-slate-600";
  return <article aria-label={item.productName} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <div className="flex items-start justify-between gap-2">
      <div>
        <PlatformBadge platform={item.platform} />
        <h3 className="mt-1.5 text-base font-semibold leading-snug text-slate-900">{item.productName}</h3>
      </div>
      <span className="mt-1 shrink-0 text-xs text-slate-500">SL {item.quantity}</span>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <span className="text-lg font-semibold tabular-nums">{cash(item.currentPrice)}</span>
      {delta !== 0 && <del className="text-xs tabular-nums text-slate-500">{cash(item.previousPrice)}</del>}
      <span className={"inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums " + deltaClass}>
        {delta < 0 ? <ArrowDownRight size={13} /> : delta > 0 ? <ArrowUpRight size={13} /> : null}
        {delta === 0 ? "Giá giữ nguyên" : (delta > 0 ? "+" : "−") + cash(Math.abs(delta))}
        {delta !== 0 && item.priceChangePercent !== null && <> ({percentFormat.format(Math.abs(item.priceChangePercent))}%)</>}
      </span>
    </div>
    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
      <div>
        <p className={"flex items-center gap-1.5 text-[11px] font-semibold " + (clock.phase === "live" ? "text-emerald-800" : "text-slate-600")}>
          <Clock3 size={13} /> {clock.phase === "upcoming" ? "Mở bán sau" : clock.phase === "live" ? "Flash Sale kết thúc sau" : "Flash Sale đã kết thúc"}
        </p>
        <p role="timer" aria-label="Thời gian Flash Sale" className="mt-0.5 font-mono text-lg font-medium tabular-nums text-[#203555]">{clock.formatted}</p>
      </div>
      <button type="button" aria-pressed={enabled} aria-label={"Nhắc canh mua " + item.productName}
        disabled={clock.phase === "ended" && !enabled} className={"desk-button " + (enabled ? "!border-indigo-200 !bg-indigo-50 !text-indigo-900" : "")} onClick={onToggle}>
        {enabled ? <Bell size={14} /> : <BellOff size={14} />} {enabled ? "Đã bật nhắc" : "Bật nhắc"}
      </button>
    </div>
  </article>;
}

function OrderList({ orders }: { orders: SyncedOrder[] }) {
  return <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <div aria-hidden="true" className="hidden grid-cols-[1.2fr_0.7fr_1.6fr_0.9fr_0.8fr] gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-600 md:grid">
      <span>Mã đơn</span><span>Sàn nguồn</span><span>Vận chuyển</span><span className="text-right">Tổng tiền</span><span className="text-right">Tiết kiệm</span>
    </div>
    <ul className="divide-y divide-slate-100">
      {orders.map((order) => {
        const delivery = tracking[order.trackingStatus];
        return <li key={order.platform + ":" + order.orderCode} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3.5 md:grid-cols-[1.2fr_0.7fr_1.6fr_0.9fr_0.8fr] md:gap-4 md:px-5">
          <div><p className="font-mono text-sm font-semibold text-slate-900">{order.orderCode}</p><p className="mt-0.5 text-xs text-slate-500">{orderStatus[order.status]}</p></div>
          <PlatformBadge platform={order.platform} />
          <div className="col-span-2 flex flex-wrap items-center gap-2 md:col-span-1">
            <span className={"inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold " + delivery.badge}><Truck size={13} /> {delivery.label}</span>
            <span className="text-xs text-slate-500">{order.shippingCarrier}</span>
          </div>
          <div className="text-sm tabular-nums text-slate-700 md:text-right"><span className="mr-1 text-xs text-slate-500 md:sr-only">Tổng tiền</span>{cash(order.totalAmount)}</div>
          <div className="text-right text-sm font-semibold tabular-nums text-emerald-800"><span className="mr-1 text-xs font-normal md:sr-only">Tiết kiệm</span>{cash(order.discountAmount)}</div>
        </li>;
      })}
    </ul>
  </div>;
}

function EmptyState({ icon, title, description }: { icon: "cart" | "order"; title: string; description: string }) {
  const Icon = icon === "cart" ? ShoppingCart : Package;
  return <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/65 px-4 py-5">
    <Icon size={20} className="shrink-0 text-slate-500" />
    <div><p className="text-sm font-semibold">{title}</p><p className="mt-0.5 text-xs leading-relaxed text-slate-600">{description}</p></div>
  </div>;
}

interface ConsentDialogProps {
  platform: MarketplacePlatform;
  busy: boolean;
  error: string;
  onDismiss: () => void;
  onConfirm: () => void;
}

function ConsentDialog({ platform, busy, error, onDismiss, onConfirm }: ConsentDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const style = platforms[platform];
  return <dialog ref={dialog} aria-labelledby="consent-title" aria-describedby="consent-description"
    onCancel={(event) => { event.preventDefault(); if (!busy) onDismiss(); }}
    className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50">
    <div className="p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className={"grid size-10 place-items-center rounded-xl " + style.accent}><ShieldCheck size={20} /></span>
        <button type="button" aria-label="Đóng ủy quyền" className="desk-button !p-1.5" onClick={onDismiss} disabled={busy}><X size={17} /></button>
      </div>
      <h2 id="consent-title" className="text-xl font-semibold tracking-tight">Ủy quyền demo cho {style.name}</h2>
      <p id="consent-description" className="mt-1.5 text-sm text-slate-600">ReplyMind chỉ đọc năm nhóm dữ liệu giả lập dưới đây.</p>
      <ul aria-label="Quyền chỉ đọc" className="my-4 space-y-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3.5">
        {permissions.map((permission) => <li key={permission} className="flex items-center gap-2 text-sm text-emerald-950"><Check size={16} className="text-emerald-700" />{permission}</li>)}
      </ul>
      <p className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm leading-relaxed text-rose-900">
        <CircleAlert size={17} className="mt-0.5 shrink-0" />Không truy cập QR thanh toán, ví điện tử, mật khẩu hay thông tin cá nhân.
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-rose-800">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="desk-button" onClick={onDismiss} disabled={busy}>Hủy</button>
        <button type="button" className="desk-primary" onClick={onConfirm} disabled={busy}><ShieldCheck size={15} />{busy ? "Đang ủy quyền…" : "Đồng ý ủy quyền"}</button>
      </div>
    </div>
  </dialog>;
}
