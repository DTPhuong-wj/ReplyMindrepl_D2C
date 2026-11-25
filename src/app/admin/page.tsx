"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Archive, ArrowLeft, Bot, ChevronRight, CircleAlert, ClipboardList, Headphones, Inbox, Layers, LibraryBig, Link2, Lock, LogOut, Mail, MessageCircle, PanelRight, Phone, RefreshCw, Search, Send, ShoppingBag, Sparkles, ThumbsDown, ThumbsUp, UserRound, X, Zap } from "lucide-react";
import { CitationBadges, MessageBubble, OrderCard } from "@/components/chat/OrderCard";
import { apiJson, money, type ChatMessage, type CustomerContext, type OrderCardData, type ReplyDraft, type Ticket, type TicketStatus } from "@/types/chat";

type View = "ALL" | TicketStatus;
type OrderAction = "address" | "cancel" | "refund";

const views = [
  { id: "ALL", label: "Tất cả hội thoại", icon: Inbox },
  { id: "HUMAN_NEEDED", label: "Cần nhân viên", icon: CircleAlert },
  { id: "BOT_ACTIVE", label: "AI đang xử lý", icon: Bot },
  { id: "CLOSED", label: "Đã đóng", icon: Archive },
] as const;

const statuses: Record<TicketStatus, { label: string; style: string }> = {
  HUMAN_NEEDED: { label: "Cần nhân viên", style: "bg-rose-50 text-rose-800 ring-rose-200" },
  BOT_ACTIVE: { label: "AI đang xử lý", style: "bg-indigo-50 text-indigo-800 ring-indigo-200" },
  CLOSED: { label: "Đã đóng", style: "bg-slate-100 text-slate-600 ring-slate-200" },
};
const intents: Record<string, string> = { ORDER_STATUS: "Tra cứu đơn", RETURN_EXCHANGE: "Đổi trả", PRODUCT_INQUIRY: "Tư vấn", COMPLAINT: "Khiếu nại", PAYMENT_PROMO: "Thanh toán", OTHER: "Khác" };
const sentiments: Record<string, string> = { ANGRY: "Giận dữ", FRUSTRATED: "Bức xúc", NEGATIVE: "Tiêu cực", NEUTRAL: "Trung lập", SATISFIED: "Hài lòng", EXCITED: "Hứng thú", POSITIVE: "Tích cực" };
const channels: Record<string, string> = { WEB_CHAT: "Web Chat", FACEBOOK: "Facebook", ZALO: "Zalo", SHOPEE: "Shopee" };

const errorText = (error: unknown) => error instanceof Error ? error.message : "Có lỗi khi kết nối ReplyMind.";
const clockTime = (value: string) => new Date(value).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map((part) => part[0]?.toUpperCase()).join("");

function StatusBadge({ status }: { status: TicketStatus }) {
  return <span className={"inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset " + statuses[status].style}>
    <span className="h-1.5 w-1.5 rounded-full bg-current" />{statuses[status].label}
  </span>;
}

export default function AdminPage() {
  const router = useRouter();
  const [session, setSession] = useState<{ fullName: string } | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [view, setView] = useState<View>("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileThread, setMobileThread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me?audience=staff", { cache: "no-store", signal: controller.signal }).then(async (res) => {
      if (res.status === 401) { router.replace("/login"); return; }
      if (!res.ok) throw new Error("Không kiểm tra được phiên đăng nhập.");
      const data: { user: { fullName: string } } = await res.json();
      if (!controller.signal.aborted) setSession(data.user);
    }).catch((err: unknown) => { if (!controller.signal.aborted) setError(errorText(err)); });
    return () => controller.abort();
  }, [router]);

  const refreshQueue = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await apiJson<Ticket[]>("/api/conversations", { signal });
      if (!signal?.aborted) { setTickets(data); setError(""); }
    } catch (err) {
      if (!signal?.aborted) setError(errorText(err));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    let active = false;
    async function refresh() {
      if (active) return;
      active = true;
      await refreshQueue(controller.signal);
      active = false;
    }
    void refresh();
    const timer = setInterval(refresh, 1500);
    return () => { controller.abort(); clearInterval(timer); };
  }, [session, refreshQueue]);

  const query = search.trim().toLowerCase();
  const visible = (view === "ALL" ? tickets : tickets.filter((ticket) => ticket.status === view))
    .filter((ticket) => !query || ticket.customerName.toLowerCase().includes(query) || ticket.lastMessagePreview.toLowerCase().includes(query));
  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? visible[0];

  async function logout() {
    try {
      await apiJson("/api/auth/logout", { method: "POST" });
      router.replace("/login");
    } catch (err) { setError(errorText(err)); }
  }

  const rail = "flex size-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900";
  return (
    <main className="flex h-screen overflow-hidden bg-[#F8FAFC] text-slate-900">
      <nav aria-label="Điều hướng chính" className="flex w-14 shrink-0 flex-col items-center gap-2 border-r border-[#E2E8F0] bg-white py-3">
        <div title="ReplyMind" className="mb-3 grid size-9 place-items-center rounded-xl bg-[#243766] text-white"><Headphones size={20} /></div>
        <Link href="/admin" title="Tickets" aria-label="Tickets" aria-current="page" className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-800"><Inbox size={19} /></Link>
        <Link href="/store" title="Cửa hàng mẫu" aria-label="Cửa hàng mẫu" className={rail}><ShoppingBag size={19} /></Link>
        <Link href="/kb" title="Kho chính sách" aria-label="Kho chính sách" className={rail}><LibraryBig size={19} /></Link>
        <Link href="/marketplace-sync" title="Tích hợp sàn" aria-label="Tích hợp sàn" className={rail}><Link2 size={19} /></Link>
        <button type="button" title="Đăng xuất" aria-label="Đăng xuất" onClick={logout} className={rail + " mt-auto"}><LogOut size={18} /></button>
        {session && <div title={session.fullName} className="grid size-8 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">{initials(session.fullName)}</div>}
      </nav>

      <aside aria-label="Danh sách ticket" className={(mobileThread ? "hidden sm:flex" : "flex") + " min-w-0 flex-1 flex-col border-r border-[#E2E8F0] bg-white sm:w-[280px] sm:flex-none"}>
        <div className="border-b border-[#E2E8F0] px-4 pb-3 pt-5">
          <div className="flex items-center justify-between">
            <h1 className="text-[22px] font-semibold tracking-tight">Tickets</h1>
            <Layers size={17} className="text-slate-400" />
          </div>
          <div aria-label="Lọc ticket" className="mt-4 space-y-1">
            {views.map(({ id, icon: Icon, label }) => {
              const count = id === "ALL" ? tickets.length : tickets.filter((t) => t.status === id).length;
              const alert = id === "HUMAN_NEEDED" && count > 0;
              return <button type="button" key={id} aria-pressed={view === id} onClick={() => { setView(id); setSelectedId(null); }} className={"flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition " + (view === id ? "bg-indigo-50 font-semibold text-indigo-900" : "text-slate-600 hover:bg-slate-50")}>
                <Icon size={16} className={alert ? "text-rose-600" : ""} /><span className={"flex-1 " + (alert ? "text-rose-800" : "")}>{label}</span>
                <span className={"min-w-5 rounded px-1.5 text-center text-[11px] font-semibold leading-5 " + (alert ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-700")}>{count}</span>
              </button>;
            })}
          </div>
          <div className="relative mt-3">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="search" aria-label="Tìm hội thoại" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên khách hoặc nội dung…" className="desk-input w-full pl-8 text-xs" />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {error && <div role="alert" className="m-3 flex items-center justify-between gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">
            <span>{error}</span>
            <button type="button" onClick={() => void refreshQueue()} className="shrink-0 font-semibold underline">Thử lại</button>
          </div>}
          {loading && !error && <p className="p-4 text-sm text-slate-500">Đang tải hội thoại…</p>}
          {!loading && !visible.length && !error && <p className="p-4 text-sm text-slate-500">Chưa có hội thoại trong chế độ xem này.</p>}
          {visible.map((ticket) => (
            <button type="button" key={ticket.id} aria-pressed={selected?.id === ticket.id} onClick={() => { setSelectedId(ticket.id); setMobileThread(true); }}
              className={"block w-full border-b border-slate-100 border-l-[3px] px-3.5 py-3.5 text-left transition " + (selected?.id === ticket.id ? "border-l-indigo-500 bg-indigo-50/60" : ticket.status === "HUMAN_NEEDED" ? "border-l-rose-400 bg-rose-50/50 hover:bg-rose-50" : "border-l-transparent hover:bg-slate-50")}>
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold">{ticket.customerName}</span>
                <time dateTime={ticket.lastMessageAt} className="shrink-0 text-[11px] tabular-nums text-slate-500">{clockTime(ticket.lastMessageAt)}</time>
              </span>
              <span className="mt-1 block truncate text-xs text-slate-600">{ticket.lastMessagePreview || "Chưa có tin nhắn"}</span>
              <span className="mt-2 flex flex-wrap gap-1 text-[10px] font-medium">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">{channels[ticket.channel] ?? ticket.channel}</span>
                {ticket.latestIntent && <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-800">{intents[ticket.latestIntent] ?? ticket.latestIntent}</span>}
                {ticket.latestSentiment && <span className={"rounded px-1.5 py-0.5 " + (ticket.status === "HUMAN_NEEDED" ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-600")}>{sentiments[ticket.latestSentiment] ?? ticket.latestSentiment}</span>}
              </span>
            </button>
          ))}
        </div>
      </aside>

      <div className={(mobileThread ? "flex" : "hidden sm:flex") + " min-w-0 flex-1"}>
        {selected ? <TicketWorkspace key={selected.id} ticket={selected} onBack={() => setMobileThread(false)}
          onStatus={(status) => setTickets((current) => current.map((ticket) => ticket.id === selected.id ? { ...ticket, status } : ticket))} />
          : <EmptyState icon={<Inbox size={28} />} title="Chọn một hội thoại" detail="Tin nhắn và ngữ cảnh khách hàng sẽ xuất hiện tại đây." />}
      </div>
    </main>
  );
}

interface TicketWorkspaceProps {
  ticket: Ticket;
  onBack: () => void;
  onStatus: (status: TicketStatus) => void;
}
interface FeedbackTarget {
  id: string;
  original: string;
  sent: string;
}

function TicketWorkspace({ ticket, onBack, onStatus }: TicketWorkspaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [context, setContext] = useState<CustomerContext | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const [content, setContent] = useState("");
  const [composerMode, setComposerMode] = useState<"reply" | "note">("reply");
  const [draft, setDraft] = useState<ReplyDraft | null>(null);
  const [pending, setPending] = useState<"send" | "ai" | "takeover" | "close" | null>(null);
  const [feedback, setFeedback] = useState<FeedbackTarget | null>(null);
  const [rating, setRating] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pollError, setPollError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const closed = ticket.status === "CLOSED";

  const refreshThread = useCallback(async (signal?: AbortSignal) => {
    try {
      const query = "?conversationId=" + encodeURIComponent(ticket.id);
      const [thread, profile] = await Promise.all([
        apiJson<ChatMessage[]>("/api/messages" + query, { signal }),
        apiJson<CustomerContext>("/api/orders" + query, { signal }),
      ]);
      if (!signal?.aborted) {
        setMessages(thread);
        setContext(profile);
        setPollError("");
      }
    } catch (err) {
      if (!signal?.aborted) setPollError(errorText(err));
    }
  }, [ticket.id]);

  useEffect(() => {
    const controller = new AbortController();
    let active = false;
    async function poll() {
      if (active) return;
      active = true;
      await refreshThread(controller.signal);
      active = false;
    }
    void poll();
    const timer = setInterval(poll, 1500);
    return () => { controller.abort(); clearInterval(timer); };
  }, [refreshThread]);

  const lastMessageId = messages[messages.length - 1]?.id;
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [lastMessageId]);

  async function updateTicket(action: "takeover" | "close") {
    if (action === "close" && !window.confirm("Đóng hội thoại với " + ticket.customerName + "?")) return;
    setPending(action);
    setError("");
    try {
      const result = await apiJson<{ status: TicketStatus }>("/api/conversations", { method: "PATCH", body: JSON.stringify({ conversationId: ticket.id, action }) });
      onStatus(result.status);
    } catch (err) { setError(errorText(err)); }
    finally { setPending(null); }
  }

  async function suggestReply() {
    setPending("ai");
    setError("");
    try {
      const reply = await apiJson<ReplyDraft>("/api/ai/suggest-reply", { method: "POST", body: JSON.stringify({ conversationId: ticket.id }) });
      setDraft(reply);
      setContent(reply.draftReply);
    } catch (err) { setError(errorText(err)); }
    finally { setPending(null); }
  }

  async function submitMessage() {
    const text = content.trim();
    if (!text || pending || closed) return;
    setPending("send");
    setError("");
    const isNote = composerMode === "note";
    try {
      const sent = await apiJson<ChatMessage>("/api/messages", { method: "POST", body: JSON.stringify({
        conversationId: ticket.id,
        content: text,
        senderType: isNote ? "INTERNAL_NOTE" : draft ? "AI_REPLY" : "AGENT",
        ...(!isNote && draft ? { attachments: { citations: draft.citations, orderCard: draft.orderCard, ...(draft.orderCard ? { toolUsed: "lookup_order" } : {}) } } : {}),
      }) });
      setMessages((current) => current.some((message) => message.id === sent.id) ? current : [...current, sent]);
      setFeedback(!isNote && draft ? { id: sent.id, original: draft.draftReply, sent: text } : null);
      setContent("");
      setDraft(null);
      if (!isNote) onStatus("HUMAN_NEEDED");
    } catch (err) { setError(errorText(err)); }
    finally { setPending(null); }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitMessage();
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitMessage();
    }
  }

  async function rate(value: "HELPFUL" | "NOT_HELPFUL") {
    if (!feedback || rating) return;
    setRating(true);
    setError("");
    try {
      await apiJson("/api/feedback", { method: "POST", body: JSON.stringify({ conversationId: ticket.id, messageId: feedback.id, rating: value, originalDraft: feedback.original, finalSentText: feedback.sent }) });
      setFeedback(null);
      setNotice("Đã lưu phản hồi về gợi ý AI.");
    } catch (err) { setError(errorText(err)); }
    finally { setRating(false); }
  }

  return <>
    <section aria-label="Hội thoại" className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex min-h-[69px] flex-wrap items-center gap-2 border-b border-[#E2E8F0] bg-white px-3 py-2 sm:px-5">
        <button type="button" aria-label="Quay lại danh sách" className="desk-button sm:hidden" onClick={onBack}><ArrowLeft size={16} /></button>
        <div className="mr-auto flex min-w-0 items-center gap-2.5">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-800">{initials(ticket.customerName)}</div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold sm:text-base">{ticket.customerName}</h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500"><StatusBadge status={ticket.status} /><span>{channels[ticket.channel] ?? ticket.channel}</span></div>
          </div>
        </div>
        {ticket.status === "BOT_ACTIVE" && <button className="desk-button" onClick={() => updateTicket("takeover")} disabled={Boolean(pending)}><UserRound size={14} /> Tiếp quản</button>}
        {!closed && <button className="desk-button" onClick={() => updateTicket("close")} disabled={Boolean(pending)}><Archive size={14} /> Đóng ticket</button>}
        <button type="button" className="desk-button min-[1060px]:hidden" onClick={() => setContextOpen(!contextOpen)} aria-label="Hồ sơ và đơn hàng" aria-expanded={contextOpen}><PanelRight size={17} /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {ticket.aiSummary && <div className={"mx-auto mb-5 flex max-w-3xl gap-3 rounded-xl border p-3.5 " + (ticket.status === "HUMAN_NEEDED" ? "border-violet-200 bg-violet-50" : "border-indigo-100 bg-indigo-50")}>
          <Sparkles size={18} className="mt-0.5 shrink-0 text-indigo-700" />
          <div><h3 className="text-xs font-bold text-indigo-950">Tóm tắt AI</h3><p className="mt-1 text-sm leading-relaxed text-indigo-900">{ticket.aiSummary}</p></div>
        </div>}
        {pollError && <div role="alert" className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-800">
          <span>{pollError}</span>
          <button type="button" onClick={() => void refreshThread()} className="inline-flex items-center gap-1 font-semibold underline"><RefreshCw size={12} /> Thử lại</button>
        </div>}
        {!messages.length && !pollError && <EmptyState icon={<MessageCircle size={25} />} title="Chưa có tin nhắn" detail="Tin nhắn từ cửa hàng sẽ đồng bộ tại đây." />}
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.map((message) => <MessageBubble key={message.id} message={message} audience="staff" />)}
          <div ref={bottom} />
        </div>
      </div>
      <footer className="border-t border-[#E2E8F0] bg-white px-4 py-3 sm:px-5">
        {error && <p role="alert" className="mb-2 text-xs text-rose-800">{error}</p>}
        {notice && <p role="status" className="mb-2 text-xs text-emerald-800">{notice}</p>}
        {closed ? <p className="flex items-center gap-2 py-2 text-sm text-slate-500"><Archive size={16} /> Hội thoại đã đóng.</p>
        : <form onSubmit={send}>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <div role="tablist" aria-label="Chế độ soạn thảo" className="mr-1 inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
              <button type="button" role="tab" aria-selected={composerMode === "reply"} onClick={() => setComposerMode("reply")} className={"rounded-md px-2.5 py-1 font-medium transition " + (composerMode === "reply" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600")}>Trả lời khách</button>
              <button type="button" role="tab" aria-selected={composerMode === "note"} onClick={() => { setComposerMode("note"); setDraft(null); }} className={"inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition " + (composerMode === "note" ? "bg-amber-100 text-amber-950 shadow-sm" : "text-slate-600")}><Lock size={11} /> Ghi chú nội bộ</button>
            </div>
            {composerMode === "reply" && <>
              <button className="desk-button !border-indigo-200 !bg-indigo-50 !py-1.5 !text-indigo-800" type="button" disabled={Boolean(pending)} onClick={suggestReply}><Sparkles size={13} /> {pending === "ai" ? "Đang soạn…" : "Gợi ý AI"}</button>
            </>}
          </div>
          {composerMode === "reply" && draft && <div className="mb-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-900">
            <span className="font-semibold">Bản nháp AI · Xem lại trước khi gửi</span>
            <CitationBadges citations={draft.citations} />
          </div>}
          <div className="flex items-end gap-2">
            <textarea ref={composer} aria-label="Nội dung phản hồi" rows={2} maxLength={5000} value={content} onChange={(event) => setContent(event.target.value)} onKeyDown={handleComposerKeyDown} disabled={Boolean(pending)} placeholder={composerMode === "note" ? "Ghi chú nội bộ (khách hàng không thấy) · Enter để lưu, Shift+Enter xuống dòng…" : "Viết phản hồi cho khách · Enter để gửi, Shift+Enter xuống dòng…"} className={"desk-input min-h-[62px] flex-1 resize-y " + (composerMode === "note" ? "!border-amber-300 !bg-amber-50/50" : "")} />
            <button className={"min-h-10 " + (composerMode === "note" ? "inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-40" : "desk-primary")} type="submit" disabled={Boolean(pending) || !content.trim()}>
              {composerMode === "note" ? <><Lock size={13} /> Lưu ghi chú</> : <><Send size={14} /> Gửi</>}
            </button>
          </div>
          {feedback && <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">Gợi ý có hữu ích?
            <button type="button" className="desk-button !p-1.5" aria-label="Hữu ích" disabled={rating} onClick={() => rate("HELPFUL")}><ThumbsUp size={13} /></button>
            <button type="button" className="desk-button !p-1.5" aria-label="Không hữu ích" disabled={rating} onClick={() => rate("NOT_HELPFUL")}><ThumbsDown size={13} /></button>
          </div>}
        </form>}
      </footer>
    </section>
    {contextOpen && <button type="button" aria-label="Đóng hồ sơ" className="fixed inset-0 z-20 bg-slate-900/30 min-[1060px]:hidden" onClick={() => setContextOpen(false)} />}
    <aside aria-label="Hồ sơ khách hàng và đơn hàng" className={(contextOpen ? "fixed inset-y-0 right-0 z-30 flex w-[min(340px,92vw)]" : "hidden") + " shrink-0 flex-col border-l border-[#E2E8F0] bg-white min-[1060px]:static min-[1060px]:z-auto min-[1060px]:flex min-[1060px]:w-[340px]"}>
      <div className="flex min-h-[69px] shrink-0 items-center gap-2 border-b border-[#E2E8F0] px-4">
        <UserRound size={17} className="text-slate-500" /><h2 className="flex-1 text-sm font-semibold">Hồ sơ khách hàng</h2>
        <button type="button" className="desk-button min-[1060px]:hidden" aria-label="Đóng hồ sơ" onClick={() => setContextOpen(false)}><X size={15} /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {context ? <CustomerPanel context={context} conversationId={ticket.id} closed={closed} onOrderUpdated={() => void refreshThread()} /> : <p className="p-4 text-sm text-slate-500">Đang tải hồ sơ và đơn hàng…</p>}
      </div>
    </aside>
  </>;
}

function EmptyState({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return <div className="mx-auto flex w-full flex-col items-center justify-center p-8 text-center">
    <div className="mb-3 rounded-xl bg-slate-100 p-3 text-slate-500">{icon}</div>
    <p className="font-semibold">{title}</p><p className="mt-1 text-sm text-slate-500">{detail}</p>
  </div>;
}

function CustomerPanel({ context, conversationId, closed, onOrderUpdated }: { context: CustomerContext; conversationId: string; closed: boolean; onOrderUpdated: () => void }) {
  return <>
    <section className="border-b border-[#E2E8F0] p-4">
      <div className="flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-100 text-sm font-bold text-indigo-800">{initials(context.name)}</div>
        <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold">{context.name}</h3>
          <span className={"mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold " + (context.tier === "VIP" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700")}>{context.tier === "VIP" ? "VIP" : "Standard"}</span>
        </div>
      </div>
      <dl className="mt-4 space-y-2.5 text-xs">
        <div className="flex items-center gap-2"><Mail size={14} className="text-slate-400" /><dt className="text-slate-500">Email</dt><dd className="ml-auto min-w-0 truncate font-medium" title={context.email ?? undefined}>{context.email ?? "Chưa có"}</dd></div>
        <div className="flex items-center gap-2"><Phone size={14} className="text-slate-400" /><dt className="text-slate-500">Điện thoại</dt><dd className="ml-auto font-medium">{context.phone ?? "Chưa có"}</dd></div>
        <div className="flex items-center justify-between border-t border-slate-100 pt-3"><dt className="text-slate-500">Tổng chi tiêu · Đơn đã giao</dt><dd className="text-sm font-bold">{money(context.totalSpent)}</dd></div>
      </dl>
    </section>
    <section className="bg-slate-50 p-4">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><ClipboardList size={16} className="text-slate-500" /> Đơn hàng <span className="ml-auto rounded-md bg-slate-200 px-1.5 text-xs">{context.orders.length}</span></h3>
      {context.orders.length ? <div className="space-y-3">{context.orders.map((order) => <OrderActions key={order.id} order={order} conversationId={conversationId} closed={closed} onOrderUpdated={onOrderUpdated} />)}</div>
        : <p className="text-xs leading-relaxed text-slate-500">Khách hàng này chưa có đơn hàng.</p>}
    </section>
  </>;
}

function OrderActions({ order, conversationId, closed, onOrderUpdated }: { order: OrderCardData; conversationId: string; closed: boolean; onOrderUpdated: () => void }) {
  const [mode, setMode] = useState<"address" | "refund" | null>(null);
  const [address, setAddress] = useState("");
  const [refundReason, setRefundReason] = useState("Giao hàng trễ hạn / Khách yêu cầu hoàn tiền");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const canCancel = order.status === "PENDING" && !order.refundRequested;
  const canRefund = (order.status === "SHIPPING" || order.status === "DELIVERED") && !order.refundRequested;

  async function change(action: OrderAction) {
    if (action === "cancel" && !window.confirm("Hủy đơn #" + order.orderCode + " và thông báo vào hội thoại?")) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      await apiJson<OrderCardData>("/api/orders/" + encodeURIComponent(order.id), { method: "PATCH", body: JSON.stringify({
        action, conversationId, ...(action === "address" ? { address } : {}), ...(action === "refund" ? { reason: refundReason.trim() } : {}),
      }) });
      setMode(null);
      setNotice("Đã cập nhật đơn trong MySQL và ghi xác nhận vào hội thoại.");
      onOrderUpdated();
    } catch (err) { setError(errorText(err)); }
    finally { setPending(false); }
  }
  return <article aria-label={"Đơn hàng #" + order.orderCode} className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
    <div className="[&>div]:mt-0 [&>div]:border-0 [&>div]:shadow-none"><OrderCard order={order} compact /></div>
    <div className="mt-1.5 flex flex-wrap gap-1.5 px-1">
      <button type="button" className="desk-button !px-2 !py-1.5" disabled={closed || pending || order.status !== "PENDING"} onClick={() => { setAddress(order.shippingAddress ?? ""); setMode(mode === "address" ? null : "address"); }}>Đổi địa chỉ</button>
      <button type="button" className="desk-button !px-2 !py-1.5 !text-rose-800" disabled={closed || pending || !canCancel} onClick={() => void change("cancel")}>Hủy đơn</button>
      <button type="button" className="desk-button !px-2 !py-1.5" disabled={closed || pending || !canRefund} onClick={() => setMode(mode === "refund" ? null : "refund")}>Hoàn tiền</button>
    </div>
    {mode === "address" && !closed && order.status === "PENDING" && <form className="mt-3 flex items-end gap-1.5 px-1" onSubmit={(event) => { event.preventDefault(); void change("address"); }}>
      <label className="min-w-0 flex-1 text-xs font-medium text-slate-700">Địa chỉ mới<input autoFocus required minLength={8} maxLength={255} className="desk-input mt-1 w-full text-xs" value={address} onChange={(event) => setAddress(event.target.value)} /></label>
      <button className="desk-primary" disabled={pending || address.trim().length < 8}><ChevronRight size={14} /> Lưu</button>
    </form>}
    {mode === "refund" && !closed && canRefund && <form className="mt-3 flex items-end gap-1.5 px-1" onSubmit={(event) => { event.preventDefault(); void change("refund"); }}>
      <label className="min-w-0 flex-1 text-xs font-medium text-slate-700">Lý do hoàn tiền<input autoFocus required minLength={3} maxLength={255} className="desk-input mt-1 w-full text-xs" value={refundReason} onChange={(event) => setRefundReason(event.target.value)} /></label>
      <button className="desk-primary" disabled={pending || refundReason.trim().length < 3}><ChevronRight size={14} /> Tạo phiếu</button>
    </form>}
    {notice && <p role="status" className="mt-2 px-1 text-xs text-emerald-800">{notice}</p>}
    {error && <p role="alert" className="mt-2 px-1 text-xs text-rose-800">{error}</p>}
  </article>;
}
