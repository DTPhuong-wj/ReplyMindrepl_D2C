"use client";

/** Storefront and support widget backed by the existing customer and order APIs. */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowDown, ArrowRight, Check, ChevronDown, Headphones, ImageIcon, MessageCircle, Minus, Package, Plus, RefreshCw, Search, Send, ShoppingBag, Sparkles, Trash2, X } from "lucide-react";
import { MessageBubble, OrderCard } from "@/components/chat/OrderCard";
import { OrderClaim } from "@/components/chat/OrderClaim";
import { apiJson, money, type ChatMessage, type OrderCardData } from "@/types/chat";

interface Product { id: string; name: string; category: string; price: number; stock: number; description: string | null; imageUrl: string | null; }
interface CustomerSession { fullName: string; email: string; phone: string | null; }
interface CustomerConversation { id: string; status: string; lastMessageAt: string; }
type Drawer = "cart" | "orders" | null;
const messageOf = (error: unknown) => error instanceof Error ? error.message : "Không thể kết nối. Vui lòng thử lại.";
const quickReplies = ["📦 Tra cứu đơn hàng của tôi", "📍 Đổi địa chỉ giao hàng", "🔄 Chính sách đổi trả", "👤 Gặp nhân viên hỗ trợ"];

export default function StorePage() {
  const [customer, setCustomer] = useState<CustomerSession | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [cart, setCart] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [newOrderCode, setNewOrderCode] = useState("");
  const [orders, setOrders] = useState<OrderCardData[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [closed, setClosed] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const [chatError, setChatError] = useState("");
  const [unread, setUnread] = useState(0);
  const [chatConnected, setChatConnected] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<CustomerConversation[]>([]);
  const bottom = useRef<HTMLDivElement>(null);
  const seenMessageIds = useRef<Set<string> | null>(null);
  const widgetOpenRef = useRef(widgetOpen);
  widgetOpenRef.current = widgetOpen;

  const loadProducts = useCallback(async (signal?: AbortSignal) => {
    setProductsLoading(true); setProductsError("");
    try { const data = await apiJson<Product[]>("/api/products", { signal }); if (!signal?.aborted) setProducts(data); }
    catch (error) { if (!signal?.aborted) { setProducts([]); setProductsError(messageOf(error)); } }
    finally { if (!signal?.aborted) setProductsLoading(false); }
  }, []);
  const loadOrders = useCallback(async (signal?: AbortSignal) => {
    setOrdersLoading(true); setOrdersError("");
    try { const data = await apiJson<OrderCardData[]>("/api/orders?audience=customer", { signal }); if (!signal?.aborted) setOrders(data); }
    catch (error) { if (!signal?.aborted) { setOrders([]); setOrdersError(messageOf(error)); } }
    finally { if (!signal?.aborted) setOrdersLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadProducts(controller.signal);
    fetch("/api/auth/me?audience=customer", { signal: controller.signal, cache: "no-store" }).then(async (response) => {
      if (response.status === 401) return;
      if (!response.ok) throw new Error("Không thể kiểm tra phiên đăng nhập.");
      const data: { user: CustomerSession } = await response.json();
      if (!controller.signal.aborted) { setCustomer(data.user); setPhone(data.user.phone ?? ""); }
    }).catch((error: unknown) => { if (!controller.signal.aborted) setChatError(messageOf(error)); });
    return () => controller.abort();
  }, [loadProducts]);
  useEffect(() => {
    if (!customer) { setOrders([]); return; }
    const controller = new AbortController(); void loadOrders(controller.signal); return () => controller.abort();
  }, [customer, loadOrders]);
  useEffect(() => {
    if (!conversationId) return;
    const controller = new AbortController(); let active = false;
    async function poll() {
      if (active || controller.signal.aborted) return;
      active = true;
      try {
        const response = await fetch("/api/messages?audience=customer&conversationId=" + encodeURIComponent(conversationId ?? ""), { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Không tải được tin nhắn. Hãy kiểm tra kết nối.");
        const data: ChatMessage[] = await response.json();
        if (!controller.signal.aborted) {
          if (seenMessageIds.current && !widgetOpenRef.current) {
            const count = data.filter((message) => !seenMessageIds.current?.has(message.id) && ["AGENT", "AI_REPLY", "SYSTEM"].includes(message.senderType)).length;
            if (count) setUnread((current) => current + count);
          }
          seenMessageIds.current = new Set(data.map((message) => message.id));
          setMessages(data); setChatConnected(true); setClosed(response.headers.get("X-ReplyMind-Ticket-Closed") === "true");
        }
      } catch (error) { if (!controller.signal.aborted) { setChatConnected(false); setChatError(messageOf(error)); } }
      finally { active = false; }
    }
    void poll(); const timer = setInterval(poll, 1500);
    return () => { controller.abort(); clearInterval(timer); };
  }, [conversationId]);
  useEffect(() => { if (widgetOpen) { setUnread(0); bottom.current?.scrollIntoView({ block: "end" }); } }, [widgetOpen, messages.length]);
  useEffect(() => {
    if (!drawer && !widgetOpen) return;
    function onKey(event: globalThis.KeyboardEvent) { if (event.key === "Escape") { setDrawer(null); setWidgetOpen(false); } }
    document.addEventListener("keydown", onKey); return () => document.removeEventListener("keydown", onKey);
  }, [drawer, widgetOpen]);

  async function connectConversation(): Promise<string> {
    const conversation = await apiJson<{ id: string }>("/api/conversations", { method: "POST", body: "{}" });
    seenMessageIds.current = null; setChatConnected(false); setConversationId(conversation.id); setClosed(false); return conversation.id;
  }
  async function openChat(): Promise<void> {
    setWidgetOpen(true); setDrawer(null); setUnread(0);
    if (!customer || conversationId || connecting) return;
    setConnecting(true); setChatError("");
    try { await connectConversation(); } catch (error) { setChatError(messageOf(error)); } finally { setConnecting(false); }
  }
  async function openHistory(): Promise<void> {
    setHistoryOpen(true); setChatError("");
    try { setHistory(await apiJson<CustomerConversation[]>("/api/conversations?audience=customer")); }
    catch (error) { setChatError(messageOf(error)); }
  }
  async function sendContent(content: string, targetId: string): Promise<void> {
    setSending(true); setChatError("");
    try {
      const message = await apiJson<ChatMessage>("/api/messages", { method: "POST", body: JSON.stringify({ conversationId: targetId, senderType: "CUSTOMER", content }) });
      setMessages((current) => current.some((item) => item.id === message.id) ? current.map((item) => item.id === message.id ? message : item) : [...current, message]);
      setText(""); void loadOrders();
    } catch (error) { setText(content); setChatError(messageOf(error)); } finally { setSending(false); }
  }
  async function send(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); const content = text.trim();
    if (content && conversationId && !sending && !closed) await sendContent(content, conversationId);
  }
  async function trackOrder(code: string): Promise<void> {
    setDrawer(null); setWidgetOpen(true); setUnread(0);
    const content = `Kiểm tra giúp mình tình trạng đơn hàng #${code}`;
    if (!customer || closed || sending || connecting) { setText(content); return; }
    setConnecting(true); setChatError("");
    try { const id = conversationId ?? await connectConversation(); await sendContent(content, id); }
    catch (error) { setText(content); setChatError(messageOf(error)); } finally { setConnecting(false); }
  }
  async function placeOrder(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!cart || ordering || !customer) return;
    setOrdering(true); setOrderError(""); setNewOrderCode("");
    try {
      const result = await apiJson<{ orderCode: string }>("/api/orders", { method: "POST", body: JSON.stringify({ productId: cart.id, quantity, address, phone }) });
      setNewOrderCode(result.orderCode); setCart(null); setQuantity(1); await Promise.all([loadProducts(), loadOrders()]);
    } catch (error) { setOrderError(messageOf(error)); } finally { setOrdering(false); }
  }
  function selectProduct(product: Product): void {
    if (cart && cart.id !== product.id && !window.confirm("Mỗi đơn chỉ có một sản phẩm. Thay sản phẩm hiện có trong giỏ?")) return;
    setCart(product); setQuantity(1); setOrderError(""); setNewOrderCode(""); setWidgetOpen(false); setDrawer("cart");
  }
  function composerKey(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
  }
  const categories = Array.from(new Set(products.map((product) => product.category))).sort((a, b) => a.localeCompare(b, "vi"));
  const filtered = products.filter((product) => (!category || product.category === category) && `${product.name} ${product.category}`.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi")));

  return <main className="min-h-screen bg-white text-slate-900">
    <div className="bg-[#111827] px-4 py-2 text-center text-[10px] font-medium tracking-[0.16em] text-slate-200 sm:text-[11px]">MUA SẮM DỄ DÀNG · HỖ TRỢ TẬN TÂM</div>
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-3 px-4 sm:px-8 lg:px-12">
        <Link href="/store" className="mr-auto flex shrink-0 items-center gap-2.5" aria-label="ReplyMind Store"><span className="grid size-9 place-items-center rounded-xl bg-[#243766] text-white"><ShoppingBag size={17} /></span><span className="text-[15px] font-bold tracking-tight">replymind<span className="text-indigo-600">.</span><span className="ml-2 hidden text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400 sm:inline">store</span></span></Link>
        <label className="relative hidden w-full max-w-[360px] md:block"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><span className="sr-only">Tìm sản phẩm</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm sản phẩm..." className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" /></label>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">{customer ? <button type="button" onClick={() => { void apiJson("/api/auth/logout?audience=customer", { method: "POST" }).then(() => window.location.reload()).catch((error: unknown) => setChatError(messageOf(error))); }} className="hidden text-xs font-semibold text-slate-600 hover:text-indigo-700 lg:inline">Đăng xuất</button> : <Link href="/login" className="hidden text-xs font-semibold text-slate-600 hover:text-indigo-700 lg:inline">Đăng nhập</Link>}<button type="button" onClick={() => { setWidgetOpen(false); setDrawer("orders"); if (customer) void loadOrders(); }} className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:px-3"><Package size={17} /><span className="hidden sm:inline">Đơn hàng của tôi</span></button><button type="button" onClick={() => { setWidgetOpen(false); setDrawer("cart"); }} aria-label={`Giỏ hàng, ${cart ? quantity : 0} sản phẩm`} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold transition hover:border-slate-400"><ShoppingBag size={16} /><span className="hidden sm:inline">Giỏ hàng</span><span className="grid size-5 place-items-center rounded-full bg-slate-900 text-[10px] text-white">{cart ? quantity : 0}</span></button></div>
      </div>
    </header>
    <div className="mx-auto max-w-[1320px] px-4 pb-28 sm:px-8 lg:px-12">
      <section className="relative mt-6 overflow-hidden rounded-2xl bg-[#f3f5f9] px-6 py-9 sm:px-12 sm:py-12 lg:px-16">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-32 hidden size-[380px] rounded-full border-[55px] border-white/60 sm:block" /><div aria-hidden="true" className="pointer-events-none absolute right-32 top-0 hidden h-full w-px bg-slate-200/70 sm:block" />
        <div className="relative max-w-2xl"><p className="mb-3 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.22em] text-indigo-700"><span className="h-px w-6 bg-indigo-600" /> The curated collection</p><h1 className="max-w-xl text-[32px] font-semibold leading-[1.12] tracking-[-.045em] text-slate-900 sm:text-[46px]">Những lựa chọn tốt, <span className="text-slate-400">cho mỗi ngày.</span></h1><p className="mt-3 max-w-md text-sm leading-6 text-slate-500">Khám phá bộ sưu tập và tìm sự trợ giúp khi bạn cần.</p><div className="mt-6 flex flex-wrap gap-2.5"><a href="#san-pham" className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white transition hover:bg-indigo-700">Khám phá sản phẩm <ArrowDown size={14} /></a><button type="button" onClick={() => void openChat()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold transition hover:border-indigo-300 hover:text-indigo-700"><Sparkles size={14} /> Hỏi trợ lý AI</button></div></div>
      </section>
      <section className="mx-auto mt-8 max-w-xl" aria-label="Tra cứu đơn hàng và bảo hành">
        {customer ? <OrderClaim conversationId={conversationId} onLinked={() => void loadOrders()} /> : <div className="rounded-xl border border-slate-200 p-4 text-sm">Đăng nhập để tra cứu đơn hàng và bảo hành. <Link className="font-semibold text-indigo-700 underline" href="/login">Đăng nhập</Link></div>}
      </section>
      <section id="san-pham" className="scroll-mt-24 pt-12 sm:pt-16" aria-label="Danh sách sản phẩm">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5"><div><p className="mb-2 text-[10px] font-bold uppercase tracking-[.2em] text-indigo-600">THE SHOP</p><h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Khám phá sản phẩm</h2><p className="mt-1.5 text-sm text-slate-500">Chọn điều phù hợp với bạn.</p></div><div className="flex w-full gap-2 sm:w-auto"><label className="relative flex-1 md:hidden"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><span className="sr-only">Tìm sản phẩm</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm sản phẩm..." className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm" /></label><label className="relative"><span className="sr-only">Lọc danh mục</span><select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 max-w-[180px] appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs font-semibold text-slate-600"><option value="">Tất cả danh mục</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-3 text-slate-400" /></label></div></div>
        {productsError && <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-800"><span>{productsError}</span><button className="font-semibold underline" onClick={() => void loadProducts()}>Thử lại</button></div>}
        {productsLoading && !products.length && <p role="status" className="py-14 text-center text-sm text-slate-500">Đang tải sản phẩm…</p>}
        {!productsLoading && !productsError && !filtered.length && <div className="py-16 text-center"><ShoppingBag size={26} className="mx-auto text-slate-300" /><p className="mt-3 text-sm text-slate-500">{products.length ? "Không tìm thấy sản phẩm phù hợp." : "Hiện chưa có sản phẩm."}</p></div>}
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 pt-6 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6">{filtered.map((product) => <article key={product.id} className="group min-w-0">
          <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#f4f6f8]">{product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" onError={(event) => { event.currentTarget.hidden = true; event.currentTarget.parentElement?.setAttribute("data-image-error", "true"); }} /> : null}<div className={`absolute inset-0 flex flex-col items-center justify-center text-slate-300 ${product.imageUrl ? "store-image-fallback" : ""}`}><ImageIcon size={28} strokeWidth={1.2} /><span className="mt-2 text-[10px] text-slate-400">Chưa có ảnh sản phẩm</span></div>{product.stock < 1 && <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-slate-600">Hết hàng</span>}</div>
          <div className="pt-4"><p className="text-[10px] font-semibold uppercase tracking-[.14em] text-slate-400">{product.category}</p><h3 className="mt-1 truncate text-sm font-semibold sm:text-base">{product.name}</h3><p className="mt-1 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-slate-500">{product.description || "Thông tin sản phẩm đang được cập nhật."}</p><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold">{money(product.price)}</p><button type="button" disabled={product.stock < 1} onClick={() => selectProduct(product)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] font-semibold transition hover:border-slate-900 hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"><Plus size={13} /> Thêm vào giỏ</button></div></div>
        </article>)}</div>
      </section>
      <footer className="mt-20 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-400"><span className="font-semibold text-slate-700">replymind.</span><span>Mua sắm nhẹ nhàng, hỗ trợ chu đáo.</span><button onClick={() => void openChat()} className="font-semibold text-slate-600 hover:text-indigo-600">Cần hỗ trợ? Liên hệ chúng tôi <ArrowRight size={12} className="inline" /></button></footer>
    </div>
    {drawer && <><button aria-label="Đóng bảng" className="fixed inset-0 z-40 bg-slate-950/35" onClick={() => setDrawer(null)} /><aside role="dialog" aria-modal="true" aria-label={drawer === "cart" ? "Giỏ hàng" : "Đơn hàng của tôi"} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col bg-white shadow-2xl">
      <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-slate-200 px-6"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-indigo-600">{drawer === "cart" ? "YOUR BAG" : "YOUR ORDERS"}</p><h2 className="mt-0.5 text-lg font-semibold">{drawer === "cart" ? "Giỏ hàng" : "Đơn hàng của tôi"}</h2></div><button onClick={() => setDrawer(null)} aria-label="Đóng" className="grid size-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={19} /></button></header>
      {drawer === "cart" ? <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        {newOrderCode && <div role="status" className="mb-6 rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><div className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Check size={16} /></span><div><p className="font-semibold text-emerald-900">Đặt hàng thành công</p><p className="mt-1 text-sm text-emerald-800">Mã đơn <strong>#{newOrderCode}</strong></p><button onClick={() => void trackOrder(newOrderCode)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 underline">Theo dõi đơn này qua AI Chat <ArrowRight size={13} /></button></div></div></div>}
        {!cart && !newOrderCode && <div className="py-20 text-center"><ShoppingBag size={30} className="mx-auto text-slate-300" /><p className="mt-4 text-sm font-semibold">Giỏ hàng của bạn đang trống</p><p className="mt-1 text-xs text-slate-500">Hãy khám phá những sản phẩm dành cho bạn.</p><button onClick={() => setDrawer(null)} className="mt-5 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white">Tiếp tục mua sắm</button></div>}
        {cart && <form onSubmit={placeOrder} className="space-y-5"><div className="flex gap-4 border-b border-slate-100 pb-5"><div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-50">{cart.imageUrl ? <img src={cart.imageUrl} alt="" className="size-full object-cover" /> : <ImageIcon className="text-slate-300" />}</div><div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-wider text-slate-400">{cart.category}</p><h3 className="mt-1 truncate text-sm font-semibold">{cart.name}</h3><p className="mt-1 text-sm font-bold">{money(cart.price)}</p><p className="mt-1 text-xs text-slate-500">Còn {cart.stock} sản phẩm</p></div><button type="button" aria-label="Xóa sản phẩm" onClick={() => setCart(null)} className="self-start p-1 text-slate-400 hover:text-rose-600"><Trash2 size={16} /></button></div>
          <div className="flex items-center justify-between"><span className="text-sm font-medium">Số lượng</span><div className="flex items-center rounded-lg border border-slate-200"><button type="button" aria-label="Giảm số lượng" onClick={() => setQuantity((n) => Math.max(1, n - 1))} className="p-2.5"><Minus size={13} /></button><span className="w-6 text-center text-sm">{quantity}</span><button type="button" aria-label="Tăng số lượng" onClick={() => setQuantity((n) => Math.min(99, cart.stock, n + 1))} className="p-2.5"><Plus size={13} /></button></div></div>
          <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">Mỗi đơn hàng hiện gồm một sản phẩm, với số lượng bạn chọn.</p>
          {customer ? <><div className="space-y-3"><h3 className="text-sm font-semibold">Thông tin giao hàng</h3><label className="block text-xs font-medium text-slate-500">Họ tên<input className="desk-input mt-1.5 w-full bg-slate-50" value={customer.fullName} readOnly /></label><label className="block text-xs font-medium text-slate-500">Email<input className="desk-input mt-1.5 w-full bg-slate-50" value={customer.email} readOnly /></label><label className="block text-xs font-medium text-slate-500">Số điện thoại<input className="desk-input mt-1.5 w-full" type="tel" pattern="\+?[0-9]{8,15}" value={phone} onChange={(event) => setPhone(event.target.value)} required /></label><label className="block text-xs font-medium text-slate-500">Địa chỉ giao hàng<input className="desk-input mt-1.5 w-full" minLength={8} maxLength={255} value={address} onChange={(event) => setAddress(event.target.value)} required /></label></div><div className="flex justify-between border-t border-slate-200 pt-4 text-sm"><span className="text-slate-500">Tạm tính</span><strong>{money(cart.price * quantity)}</strong></div><p className="text-xs text-slate-500">Phí vận chuyển và thanh toán chưa được cung cấp.</p>{orderError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{orderError}</p>}<button disabled={ordering} className="w-full rounded-xl bg-slate-900 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50">{ordering ? "Đang tạo đơn…" : "Đặt hàng"}</button></> : <div className="rounded-xl border border-slate-200 p-4 text-sm"><p>Đăng nhập để đặt hàng bằng tài khoản của bạn.</p><Link href="/login" className="mt-3 inline-block font-semibold text-indigo-700 underline">Đăng nhập</Link></div>}
        </form>}
      </div> : <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/70 px-6 py-5">{!customer ? <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm"><p>Đăng nhập để xem đơn hàng của bạn.</p><Link href="/login" className="mt-3 inline-block font-semibold text-indigo-700 underline">Đăng nhập</Link></div> : <><div className="mb-4 flex items-center justify-between text-xs text-slate-500"><span>{customer.fullName}</span><div className="flex gap-3"><button onClick={() => void loadOrders()} disabled={ordersLoading} className="flex items-center gap-1 font-semibold text-indigo-700"><RefreshCw size={13} className={ordersLoading ? "animate-spin" : ""} /> Làm mới</button><button onClick={() => { void apiJson("/api/auth/logout?audience=customer", { method: "POST" }).then(() => window.location.reload()).catch((error: unknown) => setOrdersError(messageOf(error))); }} className="font-semibold text-slate-600">Đăng xuất</button></div></div>{ordersError && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{ordersError} <button onClick={() => void loadOrders()} className="underline">Thử lại</button></div>}{ordersLoading && !orders.length && <p role="status" className="text-sm text-slate-500">Đang tải đơn hàng…</p>}{!ordersLoading && !ordersError && !orders.length && <p className="py-12 text-center text-sm text-slate-500">Bạn chưa có đơn hàng nào.</p>}<div className="space-y-3">{orders.map((order) => <div key={order.id} className="rounded-xl bg-white p-1"><OrderCard order={order} compact /><p className="px-3 pb-2 pt-1 text-[11px] text-slate-500">Thanh toán: Chưa có thông tin</p><button onClick={() => void trackOrder(order.orderCode)} className="px-3 pb-3 text-xs font-semibold text-indigo-700">Hỏi về đơn hàng <ArrowRight size={12} className="inline" /></button></div>)}</div></>}</div>}
    </aside></>}
    {!widgetOpen && <button type="button" onClick={() => void openChat()} aria-label="Mở chat hỗ trợ" className="fixed bottom-5 right-5 z-30 flex items-center gap-3 rounded-full bg-[#243766] py-2 pl-4 pr-2 text-sm font-semibold text-white shadow-xl transition hover:-translate-y-0.5 hover:bg-indigo-700 sm:bottom-7 sm:right-7"><span className="hidden pl-1 sm:inline">Trò chuyện với chúng tôi</span><span className="relative grid size-10 place-items-center rounded-full bg-white/15"><MessageCircle size={20} />{chatConnected && <span title="Kết nối hội thoại đang hoạt động" className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-[#243766] bg-emerald-400" />}{unread > 0 && <span className="absolute -right-2 -top-2 grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] text-white">{unread > 99 ? "99+" : unread}</span>}</span></button>}
    {widgetOpen && <section role="dialog" aria-label="Trò chuyện với ReplyMind" className="fixed bottom-3 right-3 z-50 flex h-[min(560px,calc(100dvh-24px))] max-h-[80dvh] w-[calc(100vw-24px)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:bottom-7 sm:right-7">
      <header className="flex shrink-0 items-center gap-3 bg-[#243766] px-4 py-4 text-white"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15"><Headphones size={20} /></span><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold">ReplyMind Concierge</h2><p className="mt-0.5 text-[11px] text-indigo-100">Đội ngũ hỗ trợ sẵn sàng tiếp nhận</p></div><button type="button" aria-label="Lịch sử hội thoại" onClick={() => { if (historyOpen) setHistoryOpen(false); else void openHistory(); }} disabled={!customer} className="grid size-8 place-items-center rounded-lg text-indigo-100 hover:bg-white/10 disabled:opacity-40"><MessageCircle size={15} /></button><button type="button" aria-label="Làm mới hội thoại" onClick={() => { if (customer) { setHistoryOpen(false); setConversationId(null); setMessages([]); setClosed(false); setConnecting(true); setChatError(""); void connectConversation().catch((error: unknown) => setChatError(messageOf(error))).finally(() => setConnecting(false)); } }} disabled={connecting || sending || !customer} className="grid size-8 place-items-center rounded-lg text-indigo-100 hover:bg-white/10 disabled:opacity-40"><RefreshCw size={15} /></button><button onClick={() => setWidgetOpen(false)} aria-label="Thu nhỏ chat" className="grid size-8 place-items-center rounded-lg text-indigo-100 hover:bg-white/10"><Minus size={18} /></button></header>
      {historyOpen && <div className="max-h-48 shrink-0 overflow-y-auto border-b border-slate-200 bg-white p-3"><div className="mb-2 flex items-center justify-between"><p className="text-xs font-semibold">Hội thoại của bạn</p><button type="button" onClick={() => setHistoryOpen(false)} className="text-xs text-indigo-700">Đóng</button></div>{history.length === 0 && <p className="text-xs text-slate-500">Chưa có hội thoại.</p>}{history.map((item) => <button type="button" key={item.id} onClick={() => { seenMessageIds.current = null; setMessages([]); setConversationId(item.id); setClosed(["CLOSED", "RESOLVED"].includes(item.status)); setHistoryOpen(false); }} className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs hover:bg-slate-50"><span>{new Date(item.lastMessageAt).toLocaleString("vi-VN")}</span><span className="text-slate-500">{["CLOSED", "RESOLVED"].includes(item.status) ? "Đã đóng" : "Đang xử lý"}</span></button>)}</div>}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#f8fafc] px-4 py-5">
        {customer && <div><button type="button" onClick={() => setClaimOpen(!claimOpen)} className="text-xs font-semibold text-indigo-700">{claimOpen ? "Đóng tra cứu" : "Tra cứu đơn hàng & bảo hành"}</button>{claimOpen && <div className="mt-2"><OrderClaim conversationId={conversationId} onLinked={() => void loadOrders()} /></div>}</div>}
        {connecting && <p role="status" className="text-xs text-slate-500">Đang mở hội thoại…</p>}
        {!conversationId && !connecting && <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm font-semibold">Chào bạn 👋</p><p className="mt-1 text-xs leading-5 text-slate-500">Chúng tôi có thể giúp gì cho bạn hôm nay?</p>{!customer ? <Link href="/login" className="mt-3 inline-block text-xs font-semibold text-indigo-700 underline">Đăng nhập để trò chuyện</Link> : <button type="button" className="mt-3 text-xs font-semibold text-indigo-700 underline" onClick={() => void openChat()}>Mở hội thoại</button>}</div>}
        {conversationId && !messages.length && !connecting && <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm font-semibold">Chào {customer?.fullName} 👋</p><p className="mt-1 text-xs leading-5 text-slate-500">Bạn cần chúng tôi hỗ trợ điều gì?</p><div className="mt-3 flex flex-wrap gap-1.5">{quickReplies.map((reply) => <button key={reply} type="button" onClick={() => setText(reply.replace(/^\S+\s/u, ""))} className="rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700">{reply}</button>)}</div></div>}
        {messages.map((message) => <MessageBubble key={message.id} message={message} audience="customer" />)}
        {sending && <div role="status" className="flex w-fit items-center gap-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-400"><span className="sr-only">Đang gửi và xử lý tin nhắn</span><span className="store-dot" /><span className="store-dot [animation-delay:150ms]" /><span className="store-dot [animation-delay:300ms]" /></div>}<div ref={bottom} />
      </div>
      {chatError && <p role="alert" className="border-t border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-800">{chatError} <button type="button" className="underline" onClick={() => { setChatError(""); if (!conversationId) void openChat(); }}>Thử lại</button></p>}
      {conversationId && (closed ? <div className="border-t border-slate-200 bg-white p-3"><p className="mb-2 text-xs text-slate-500">Hội thoại đã đóng.</p><button type="button" className="desk-button" disabled={connecting} onClick={() => { setConnecting(true); setChatError(""); void connectConversation().then(() => setMessages([])).catch((error: unknown) => setChatError(messageOf(error))).finally(() => setConnecting(false)); }}>Bắt đầu hội thoại mới</button></div> : <form onSubmit={send} className="shrink-0 border-t border-slate-200 bg-white p-3"><div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-1.5 focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-50"><textarea rows={1} aria-label="Tin nhắn cho ReplyMind" maxLength={5000} value={text} onChange={(event) => { setText(event.target.value); event.currentTarget.style.height = "auto"; event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 100)}px`; }} onKeyDown={composerKey} placeholder="Viết tin nhắn..." className="max-h-[100px] min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-slate-400" /><button type="submit" aria-label="Gửi tin nhắn" disabled={sending || connecting || !text.trim()} className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#243766] text-white transition hover:bg-indigo-700 disabled:opacity-40"><Send size={15} /></button></div><p className="mt-2 text-center text-[10px] text-slate-400">Được hỗ trợ bởi ReplyMind · Enter để gửi</p></form>)}
    </section>}
  </main>;
}
