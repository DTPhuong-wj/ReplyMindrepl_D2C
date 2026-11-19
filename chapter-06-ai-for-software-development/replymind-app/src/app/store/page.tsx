"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowRight, Leaf, MessageCircle, Send, ShoppingBag, X } from "lucide-react";
import { MessageBubble } from "@/components/chat/OrderCard";
import { apiJson, DEMO_CUSTOMERS, money, type ChatMessage } from "@/types/chat";

interface Product {
  name: string;
  category: string;
  short: string;
  price: number;
  palette: string;
  packageColor: string;
  style: "dropper" | "tube" | "jar";
}

const products: Product[] = [
  { name: "Serum Niacinamide 10%", category: "Serum", short: "NIACINAMIDE", price: 380000, palette: "bg-[#e7eae2]", packageColor: "bg-[#777f68]", style: "dropper" },
  { name: "Sữa rửa mặt dịu nhẹ", category: "Làm sạch", short: "DAILY CLEANSE", price: 245000, palette: "bg-[#f1e6df]", packageColor: "bg-[#b48a74]", style: "tube" },
  { name: "Serum BHA 2%", category: "Serum", short: "BHA 2%", price: 420000, palette: "bg-[#e6dce3]", packageColor: "bg-[#8b697d]", style: "dropper" },
  { name: "Chống nắng SPF50+", category: "Bảo vệ", short: "SPF 50+", price: 350000, palette: "bg-[#f3e8d2]", packageColor: "bg-[#b69055]", style: "tube" },
  { name: "Kem dưỡng phục hồi B5", category: "Dưỡng ẩm", short: "BARRIER B5", price: 320000, palette: "bg-[#dee8e9]", packageColor: "bg-[#638084]", style: "jar" },
  { name: "Serum Vitamin C 15%", category: "Serum", short: "VITAMIN C", price: 480000, palette: "bg-[#f2e2d7]", packageColor: "bg-[#af745b]", style: "dropper" },
];

type DemoId = typeof DEMO_CUSTOMERS[number]["id"];
interface CustomerSession { fullName: string; email: string; }
const errorText = (error: unknown) => error instanceof Error ? error.message : "Không thể kết nối cửa hàng.";

export default function StorePage() {
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [customer, setCustomer] = useState<CustomerSession | null>(null);
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [closed, setClosed] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me?audience=customer", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        setDemoEnabled(response.headers.get("X-ReplyMind-Demo") === "true");
        if (response.ok) {
          const data: { user: CustomerSession } = await response.json();
          if (!controller.signal.aborted) setCustomer(data.user);
        }
      }).catch((err: unknown) => { if (!controller.signal.aborted) setError(errorText(err)); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!widgetOpen || !conversationId) return;
    const controller = new AbortController();
    let active = false;
    async function poll() {
      if (active || controller.signal.aborted) return;
      active = true;
      try {
        const reply = await fetch("/api/messages?audience=customer&conversationId=" + encodeURIComponent(conversationId ?? ""), { signal: controller.signal, cache: "no-store" });
        if (!reply.ok) throw new Error("Không tải được tin nhắn. Hãy kiểm tra kết nối.");
        const data: ChatMessage[] = await reply.json();
        if (!controller.signal.aborted) {
          setMessages(data);
          setClosed(reply.headers.get("X-ReplyMind-Ticket-Closed") === "true");
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(errorText(err));
      } finally { active = false; }
    }
    void poll();
    const timer = setInterval(poll, 1500);
    return () => { controller.abort(); clearInterval(timer); };
  }, [conversationId, widgetOpen]);

  useEffect(() => {
    if (!widgetOpen) return;
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") setWidgetOpen(false); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [widgetOpen]);

  const lastMessageId = messages[messages.length - 1]?.id;
  useEffect(() => { if (widgetOpen) bottom.current?.scrollIntoView({ block: "end" }); }, [lastMessageId, widgetOpen]);

  async function connectConversation() {
    const conversation = await apiJson<{ id: string }>("/api/conversations", { method: "POST", body: "{}" });
    setConversationId(conversation.id);
    setClosed(false);
  }

  async function chooseDemo(demo: DemoId) {
    if (switching || sending) return;
    setWidgetOpen(true);
    setConversationId(null);
    setMessages([]);
    setText("");
    setError("");
    setSwitching(true);
    try {
      const result = await apiJson<{ user: CustomerSession }>("/api/auth/login", { method: "POST", body: JSON.stringify({ demo }) });
      setCustomer(result.user);
      await connectConversation();
    } catch (err) { setError(errorText(err)); }
    finally { setSwitching(false); }
  }

  async function openChat() {
    setWidgetOpen(true);
    if (!customer || conversationId || switching) return;
    setError("");
    setSwitching(true);
    try { await connectConversation(); }
    catch (err) { setError(errorText(err)); }
    finally { setSwitching(false); }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = text.trim();
    if (!content || !conversationId || sending || closed) return;
    setSending(true);
    setError("");
    try {
      const message = await apiJson<ChatMessage>("/api/messages", { method: "POST", body: JSON.stringify({ conversationId, senderType: "CUSTOMER", content }) });
      setMessages((current) => current.some((item) => item.id === message.id)
        ? current.map((item) => item.id === message.id ? message : item) : [...current, message]);
      setText("");
    } catch (err) { setError(errorText(err)); }
    finally { setSending(false); }
  }

  return (
    <main className="min-h-screen bg-[#fbf9f4] font-sans text-[#29372e]">
      <header className="border-b border-[#e7e7df] bg-[#fbf9f4]">
        <div className="mx-auto flex min-h-[70px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href="/store" className="inline-flex items-center gap-2" aria-label="Lumina Skincare">
            <span className="grid size-9 place-items-center rounded-full bg-[#354639] text-[#f4f2e8]"><Leaf size={18} /></span>
            <span className="font-serif text-2xl font-bold tracking-tight">lumina<span className="text-[#7b6b53]">.</span></span>
          </Link>
          <a href="#san-pham" className="hidden text-sm font-semibold text-[#425044] hover:underline sm:inline">Sản phẩm</a>
          <button type="button" onClick={openChat} className="inline-flex items-center gap-2 rounded-full border border-[#b5beb0] px-3.5 py-2 text-xs font-semibold text-[#354639] hover:bg-[#ebeee5] sm:text-sm"><MessageCircle size={15} /> Hỗ trợ</button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-8 sm:pt-8">
        <section className="relative grid overflow-hidden rounded-[28px] bg-[#e8ebdf] px-5 py-10 sm:px-10 sm:py-14 md:grid-cols-[1.15fr_1fr] md:items-center">
          <div className="relative z-10 max-w-lg">
            <h1 className="font-serif text-[clamp(2.5rem,6vw,5.3rem)] font-medium leading-[0.98] tracking-[-0.055em] text-[#263b30]">Chăm da,<br />theo cách của bạn.</h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#46594b] sm:mt-6 sm:text-base">Những bước chăm sóc dịu nhẹ cho làn da hằng ngày, từ làm sạch đến bảo vệ.</p>
            <a href="#san-pham" className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#354639] px-5 py-3 text-sm font-semibold text-white hover:bg-[#495c4b]">Xem sản phẩm <ArrowDown size={16} /></a>
          </div>
          <div aria-hidden="true" className="pointer-events-none relative mt-5 hidden h-56 items-end justify-center gap-7 sm:flex md:mt-0 md:h-64">
            <div className="absolute bottom-0 h-28 w-[90%] rounded-[50%] bg-[#a1ae95]/30 blur-2xl" />
            <div className="rotate-[-11deg]"><ProductPack product={products[0]} large /></div>
            <div className="translate-y-2 rotate-[10deg]"><ProductPack product={products[3]} large /></div>
          </div>
        </section>

        {demoEnabled && <section className="mt-5 rounded-2xl border border-[#dce1d5] bg-white/70 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
          <div className="mb-2 sm:mb-0"><h2 className="text-sm font-semibold">Tài khoản demo</h2>
            <p className="text-xs text-[#546154]">{customer ? "Đang dùng: " + customer.fullName : "Chọn khách hàng để thử chat và tra cứu đơn."}</p></div>
          <div className="flex flex-wrap gap-2">
            {DEMO_CUSTOMERS.map((demo) => <button type="button" key={demo.id} title={demo.detail} disabled={switching || sending} onClick={() => chooseDemo(demo.id)}
              className="inline-flex items-center gap-1 rounded-full border border-[#dce1d5] bg-white px-3 py-1.5 text-xs font-semibold hover:border-[#788a76] disabled:opacity-50">{demo.name} <ArrowRight size={12} /></button>)}
          </div>
        </section>}

        <section id="san-pham" aria-label="Sản phẩm Lumina" className="mt-10 scroll-mt-4 sm:mt-14">
          <div className="mb-5 flex items-end justify-between"><h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">Sản phẩm Lumina</h2><ShoppingBag size={22} aria-hidden className="text-[#647364]" /></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
            {products.map((product) => <article className="overflow-hidden rounded-2xl border border-[#e7e7df] bg-white" key={product.name}>
              <div className={"relative grid h-[155px] place-items-center overflow-hidden sm:h-[220px] " + product.palette}>
                <div className="absolute bottom-5 h-6 w-24 rounded-[50%] bg-black/10 blur-md" />
                <ProductPack product={product} />
              </div>
              <div className="px-3 py-3 sm:px-4 sm:py-4">
                <p className="text-xs font-medium text-[#5c695e]">{product.category}</p>
                <h3 className="mt-0.5 text-sm font-semibold sm:text-base">{product.name}</h3>
                <p className="mt-2 font-semibold text-[#334639]">{money(product.price)}</p>
              </div>
            </article>)}
          </div>
        </section>
      </div>

      {!widgetOpen && <button type="button" onClick={openChat} aria-label="Mở chat hỗ trợ" className="fixed bottom-5 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#354639] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#354639]/25 hover:bg-[#495c4b] sm:bottom-6 sm:right-6"><MessageCircle size={20} /> Trò chuyện</button>}

      {widgetOpen && <section role="dialog" aria-label="Trò chuyện với Lumina" className="fixed inset-0 z-40 flex h-dvh min-h-0 flex-col overflow-hidden bg-[#f7f8f5] text-slate-900 sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh_-_3rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:border-[#dce1d5] sm:shadow-2xl">
        <header className="flex shrink-0 items-center gap-3 bg-[#354639] px-4 py-3.5 text-white">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15"><Leaf size={18} /></span>
          <div className="min-w-0 flex-1"><h2 className="font-semibold">Hỗ trợ Lumina</h2><p className="truncate text-xs text-[#e1e8db]">{customer?.fullName ?? "Đội ngũ chăm sóc khách hàng"}</p></div>
          <button type="button" onClick={() => setWidgetOpen(false)} aria-label="Đóng chat" className="grid size-10 place-items-center rounded-full hover:bg-white/15"><X size={21} /></button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {switching && <p role="status" className="text-sm text-slate-600">Đang mở hội thoại…</p>}
          {!conversationId && !switching && <div className="rounded-xl border border-[#dce1d5] bg-white p-4">
            <p className="text-sm font-semibold">Chào bạn! Lumina có thể giúp gì?</p>
            {!customer && demoEnabled && <div className="mt-3 space-y-2">
              {DEMO_CUSTOMERS.map((demo) => <button type="button" key={demo.id} onClick={() => chooseDemo(demo.id)} className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left hover:bg-slate-50">
                <span><span className="block text-sm font-medium">{demo.name}</span><span className="text-xs text-slate-600">{demo.detail}</span></span><ArrowRight size={14} />
              </button>)}
            </div>}
            {!customer && <Link href="/login" className="mt-3 inline-block text-sm font-semibold text-[#354639] underline">Đăng nhập để trò chuyện</Link>}
            {customer && <button type="button" className="desk-button mt-3" onClick={openChat}>Mở hội thoại</button>}
          </div>}
          {conversationId && !messages.length && !switching && <div className="rounded-xl border border-[#dce1d5] bg-white p-4 text-sm">
            <p className="font-semibold">Chào {customer?.fullName}!</p>
            <p className="mt-1 text-slate-600">Bạn có thể hỏi về đơn hàng hoặc chính sách của cửa hàng.</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {["Tra cứu đơn hàng", "Chính sách đổi trả"].map((prompt) => <button type="button" className="desk-button" key={prompt} onClick={() => setText(prompt)}>{prompt}</button>)}
            </div>
          </div>}
          {messages.map((message) => <MessageBubble key={message.id} message={message} audience="customer" />)}
          <div ref={bottom} />
        </div>
        {error && <p role="alert" className="border-t border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-800">{error}</p>}
        {conversationId && (closed ? <div className="border-t border-[#dce1d5] bg-white p-3">
          <p className="mb-2 text-sm text-slate-600">Hội thoại đã đóng.</p>
          <button type="button" className="desk-button" disabled={switching} onClick={async () => {
            setSwitching(true);
            setError("");
            try { await connectConversation(); setMessages([]); }
            catch (err) { setError(errorText(err)); }
            finally { setSwitching(false); }
          }}>Bắt đầu hội thoại mới</button>
        </div> : <form onSubmit={send} className="flex shrink-0 gap-2 border-t border-[#dce1d5] bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <input aria-label="Tin nhắn cho Lumina" maxLength={5000} value={text} onChange={(event) => setText(event.target.value)} placeholder="Nhập tin nhắn…" className="desk-input flex-1 !text-base sm:!text-sm" />
          <button type="submit" aria-label="Gửi tin nhắn" disabled={sending || switching || !text.trim()} className="inline-grid size-10 shrink-0 place-items-center rounded-lg bg-[#354639] text-white hover:bg-[#495c4b] disabled:opacity-40"><Send size={17} /></button>
        </form>)}
      </section>}
    </main>
  );
}

function ProductPack({ product, large = false }: { product: Product; large?: boolean }) {
  const shape = product.style === "jar" ? "h-[55px] w-[87px] rounded-2xl" : product.style === "tube" ? "h-[116px] w-[60px] rounded-b-2xl rounded-t-md" : "h-[95px] w-[62px] rounded-b-xl rounded-t-[17px]";
  return <div aria-hidden="true" className={"relative flex flex-col items-center justify-end " + (large ? "scale-150" : "")}>
    {product.style === "dropper" && <div className="h-6 w-8 rounded-t-xl bg-[#28372e] shadow-md" />}
    {product.style === "jar" && <div className="h-4 w-[86px] rounded-t-xl bg-[#28372e]" />}
    <div className={"relative grid place-items-center overflow-hidden bg-gradient-to-r from-black/20 via-white/15 to-black/20 shadow-[9px_12px_22px_-11px_rgba(25,37,27,0.6)] " + shape + " " + product.packageColor}>
      <div className="w-[88%] bg-[#f7f3e5] px-1 py-2 text-center text-[#324033]">
        <p className="font-serif text-xs font-bold tracking-tight">lumina.</p><p className="mt-1 text-[5.5px] font-semibold leading-tight tracking-wide">{product.short}</p>
      </div>
    </div>
    {product.style === "tube" && <div className="-mt-1 h-4 w-[48px] rounded-b-md bg-[#313e34] shadow-md" />}
  </div>;
}
