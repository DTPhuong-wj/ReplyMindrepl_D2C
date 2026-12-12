"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Archive, ArrowLeft, BarChart3, Bell, Bot, ChevronRight, CircleAlert, ClipboardList, Headphones, Inbox, LibraryBig, Lock, LogOut, Mail, MessageCircle, PanelRight, Phone, RefreshCw, Search, Send, Settings, Sparkles, ThumbsDown, ThumbsUp, UserRound, Users, X } from "lucide-react";
import { CitationBadges, OrderCard } from "@/components/chat/OrderCard";
import { apiJson, money, type ChatMessage, type CustomerContext, type OrderCardData, type ReplyDraft, type Ticket, type TicketStatus } from "@/types/chat";

type View = "ALL" | TicketStatus;
type OrderAction = "address" | "cancel" | "refund" | "partial_refund";

const views = [
  { id: "ALL", label: "All Open", icon: Inbox },
  { id: "BOT_ACTIVE", label: "AI Active", icon: Bot },
  { id: "HUMAN_NEEDED", label: "Needs Human Action", icon: CircleAlert },
  { id: "CLOSED", label: "Closed", icon: Archive },
] as const;

const statuses: Record<TicketStatus, { label: string; style: string }> = {
  HUMAN_NEEDED: { label: "Needs Handoff", style: "bg-amber-100 text-amber-800 ring-amber-200" },
  BOT_ACTIVE: { label: "AI Active", style: "bg-blue-100 text-blue-700 ring-blue-200" },
  OPEN: { label: "Open", style: "bg-green-100 text-green-700 ring-green-200" },
  CLOSED: { label: "Đã đóng", style: "bg-slate-100 text-slate-600 ring-slate-200" },
};
const sentiments: Record<string, string> = { ANGRY: "Giận dữ", FRUSTRATED: "Bức xúc", NEGATIVE: "Tiêu cực", NEUTRAL: "Trung lập", SATISFIED: "Hài lòng", EXCITED: "Hứng thú", POSITIVE: "Tích cực" };
const channels: Record<string, string> = { WEB_CHAT: "Web Chat", FACEBOOK: "Facebook", ZALO: "Zalo", SHOPEE: "Shopee" };

const errorText = (error: unknown) => error instanceof Error ? error.message : "Có lỗi khi kết nối ReplyMind.";
const clockTime = (value: string) => new Date(value).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
const relativeTime = (value: string) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return new Date(value).toLocaleDateString("vi-VN");
};
const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map((part) => part[0]?.toUpperCase()).join("");
interface CustomerRow { id: string; fullName: string; email: string; phone: string | null; createdAt: string; status: string; orderCount: number; }
type AdminTab = "inbox" | "customers" | "analytics";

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
  const [platformFilter, setPlatformFilter] = useState<"ALL" | "WEBSITE" | "SHOPEE" | "LAZADA" | "TIKI">("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileThread, setMobileThread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<AdminTab>("inbox");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [customerError, setCustomerError] = useState("");
  const [customerLoading, setCustomerLoading] = useState(false);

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
  const visible = (view === "ALL" ? tickets.filter((ticket) => ticket.status !== "CLOSED") : tickets.filter((ticket) => ticket.status === view))
    .filter((ticket) => (platformFilter === "ALL" || ticket.platform === platformFilter) && (!query || ticket.id.toLowerCase().includes(query.replace(/^#/, "")) || ticket.customerName.toLowerCase().includes(query) || ticket.lastMessagePreview.toLowerCase().includes(query)));
  const selected = visible.find((ticket) => ticket.id === selectedId) ?? visible[0];

  const loadCustomers = useCallback(async () => {
    setCustomerLoading(true); setCustomerError("");
    try { setCustomers(await apiJson<CustomerRow[]>("/api/customers")); }
    catch (err) { setCustomers([]); setCustomerError(errorText(err)); }
    finally { setCustomerLoading(false); }
  }, []);
  useEffect(() => { if (session && tab === "customers") void loadCustomers(); }, [session, tab, loadCustomers]);

  async function logout() {
    try {
      await apiJson("/api/auth/logout", { method: "POST" });
      router.replace("/login");
    } catch (err) { setError(errorText(err)); }
  }

  return (
    <main className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A]">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-blue-600 text-white"><Headphones size={17} /></span><div className="min-w-0"><p className="truncate text-sm font-bold">ReplyMind <span className="hidden font-medium text-slate-500 sm:inline">AI Helpdesk</span></p><p className="hidden text-[10px] text-slate-400 sm:block">Customer support workspace</p></div></div>
        <div className="ml-auto flex items-center gap-2 sm:gap-4"><label className="relative hidden md:block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><span className="sr-only">Tìm ticket hoặc khách hàng</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm ticket hoặc khách hàng..." className="h-9 w-[230px] rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none focus:border-blue-400" /></label>
          {session && !loading && !error && <span className="hidden items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-semibold text-green-700 sm:inline-flex"><span className="size-1.5 rounded-full bg-green-600" /> Connected</span>}
          <button type="button" title="Ticket cần nhân viên" aria-label="Ticket cần nhân viên" onClick={() => { setTab("inbox"); setView("HUMAN_NEEDED"); setSelectedId(null); }} className="relative grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Bell size={17} />{tickets.some((ticket) => ticket.status === "HUMAN_NEEDED") && <span className="absolute right-2 top-2 size-1.5 rounded-full bg-amber-500" />}</button>
          {session && <div title={session.fullName} className="grid size-8 place-items-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">{initials(session.fullName)}</div>}
          <button type="button" title="Đăng xuất" aria-label="Đăng xuất" onClick={logout} className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><LogOut size={16} /></button>
        </div>
      </header>
      <nav aria-label="Điều hướng chính" className="flex h-12 shrink-0 items-stretch gap-1 overflow-x-auto border-b border-[#E2E8F0] bg-white px-3 sm:px-5">
        {([{ id: "inbox", label: "Inbox", icon: Inbox }, { id: "customers", label: "Customers", icon: Users }, { id: "analytics", label: "Analytics", icon: BarChart3 }] as const).map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => { setTab(id); setMobileThread(false); }} aria-current={tab === id ? "page" : undefined} className={"flex shrink-0 items-center gap-2 border-b-2 px-3 text-xs font-semibold transition " + (tab === id ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-900")}><Icon size={15} />{label}</button>)}
        <Link href="/kb" className="flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-xs font-semibold text-slate-500 hover:text-slate-900"><LibraryBig size={15} /> AI Agent Rules</Link>
        <Link href="/admin/integrations" className="flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-xs font-semibold text-slate-500 hover:text-slate-900"><Settings size={15} /> Đơn hậu mãi</Link>
      </nav>
      {tab === "inbox" ? <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">

      <aside aria-label="Danh sách ticket" className={(mobileThread ? "hidden sm:flex" : "flex") + " min-w-0 flex-1 flex-col border-r border-[#E2E8F0] bg-white sm:w-[280px] sm:flex-none"}>
        <div className="border-b border-[#E2E8F0] px-4 pb-3 pt-5">
          <div className="flex items-center justify-between">
            <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-blue-600">WORKSPACE</p><h1 className="mt-1 text-xl font-semibold tracking-tight">Inbox <span className="text-sm font-medium text-slate-400">({tickets.length})</span></h1></div>
            <Inbox size={17} className="text-slate-400" />
          </div>
          <div aria-label="Lọc ticket" className="mt-4 space-y-1">
            {views.map(({ id, icon: Icon, label }) => {
              const count = id === "ALL" ? tickets.filter((t) => t.status !== "CLOSED").length : tickets.filter((t) => t.status === id).length;
              const alert = id === "HUMAN_NEEDED" && count > 0;
              return <button type="button" key={id} aria-pressed={view === id} onClick={() => { setView(id); setSelectedId(null); }} className={"flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition " + (view === id ? "bg-slate-100 font-semibold text-slate-900" : "text-slate-600 hover:bg-slate-50")}>
                <Icon size={15} className={alert ? "text-amber-600" : ""} /><span className="flex-1">{label}</span>
                <span className="text-[11px] font-semibold text-slate-400">({count})</span>
              </button>;
            })}
          </div>
          <div className="relative mt-3">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="search" aria-label="Tìm hội thoại" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên khách hoặc nội dung…" className="desk-input w-full pl-8 text-xs" />
          </div>
          <label className="mt-2 block"><span className="sr-only">Lọc theo nền tảng</span><select value={platformFilter} onChange={(event) => { const value = event.target.value; if (value === "ALL" || value === "WEBSITE" || value === "SHOPEE" || value === "LAZADA" || value === "TIKI") { setPlatformFilter(value); setSelectedId(null); } }} className="desk-input w-full text-xs"><option value="ALL">Tất cả nền tảng</option><option value="WEBSITE">Website</option><option value="SHOPEE">Shopee</option><option value="LAZADA">Lazada</option><option value="TIKI">Tiki</option></select></label>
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
              className={"block w-full border-b border-slate-100 border-l-[3px] px-3.5 py-3.5 text-left transition " + (selected?.id === ticket.id ? "border-l-blue-600 bg-blue-50" : "border-l-transparent hover:bg-slate-50")}>
              <span className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs font-semibold">#{ticket.id.slice(0, 6)} · {ticket.customerName}</span>
                <StatusBadge status={ticket.status} />
              </span>
              <span className="mt-1 block truncate text-xs text-slate-600">{ticket.lastMessagePreview || "Chưa có tin nhắn"}</span>
              <span className="mt-2 flex items-center gap-1 text-[10px] font-medium">
                <time dateTime={ticket.lastMessageAt} className="mr-auto text-slate-400" suppressHydrationWarning>{relativeTime(ticket.lastMessageAt)}</time>
                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">{ticket.platform ?? (channels[ticket.channel] ?? ticket.channel)}</span>
                {ticket.latestSentiment && <span className={"rounded px-1.5 py-0.5 " + (ticket.latestSentiment === "ANGRY" || ticket.latestSentiment === "FRUSTRATED" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600")}>{sentiments[ticket.latestSentiment] ?? ticket.latestSentiment}</span>}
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
      </div> : tab === "customers" ? <section className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-8" aria-label="Danh sách khách hàng">
        <div className="mx-auto max-w-5xl"><div className="mb-6 flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-blue-600">DIRECTORY</p><h1 className="mt-1 text-2xl font-semibold">Customers</h1><p className="mt-1 text-sm text-slate-500">Khách hàng thuộc thương hiệu của bạn.</p></div><button className="desk-button" onClick={() => void loadCustomers()} disabled={customerLoading}><RefreshCw size={13} /> Làm mới</button></div>
          {customerError && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{customerError} <button className="underline" onClick={() => void loadCustomers()}>Thử lại</button></p>}
          {customerLoading && <p className="text-sm text-slate-500">Đang tải khách hàng…</p>}
          {!customerLoading && !customerError && <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-4">Khách hàng</th><th className="p-4">Liên hệ</th><th className="p-4">Đơn hàng</th><th className="p-4">Trạng thái</th></tr></thead><tbody>{customers.filter((customer) => !query || `${customer.fullName} ${customer.email} ${customer.phone ?? ""}`.toLowerCase().includes(query)).map((customer) => <tr key={customer.id} className="border-t border-slate-100"><td className="p-4 font-semibold">{customer.fullName}</td><td className="p-4 text-xs text-slate-500">{customer.email}<br />{customer.phone ?? "Chưa có số điện thoại"}</td><td className="p-4">{customer.orderCount}</td><td className="p-4 text-xs">{customer.status === "ACTIVE" ? "Hoạt động" : "Không hoạt động"}</td></tr>)}</tbody></table>{!customers.filter((customer) => !query || `${customer.fullName} ${customer.email} ${customer.phone ?? ""}`.toLowerCase().includes(query)).length && <p className="p-8 text-center text-sm text-slate-500">Không có khách hàng phù hợp.</p>}</div>}
        </div></section> : <section className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-8" aria-label="Thống kê hội thoại"><div className="mx-auto max-w-5xl"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-blue-600">OVERVIEW</p><h1 className="mt-1 text-2xl font-semibold">Analytics</h1><p className="mt-1 text-sm text-slate-500">Trạng thái hiện tại của các hội thoại trong inbox.</p>{error ? <p role="alert" className="mt-5 text-sm text-rose-700">{error} <button className="underline" onClick={() => void refreshQueue()}>Thử lại</button></p> : loading ? <p className="mt-5 text-sm text-slate-500">Đang tải thống kê…</p> : <div className="mt-6 grid gap-4 sm:grid-cols-3">{([{ label: "AI Active", status: "BOT_ACTIVE" }, { label: "Needs Human Action", status: "HUMAN_NEEDED" }, { label: "Closed", status: "CLOSED" }] as const).map((item) => <div key={item.status} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-medium text-slate-500">{item.label}</p><p className="mt-3 text-3xl font-semibold">{tickets.filter((ticket) => ticket.status === item.status).length}</p><p className="mt-2 text-xs text-slate-400">Hội thoại hiện tại</p></div>)}</div>}<Link href="/dashboard" className="mt-6 inline-flex text-sm font-semibold text-blue-600 hover:underline">Xem báo cáo chi tiết →</Link></div></section>}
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
  const [threadLoading, setThreadLoading] = useState(true);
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
    } finally {
      if (!signal?.aborted) setThreadLoading(false);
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
    <section aria-label="Hội thoại" className="flex min-w-0 flex-1 flex-col overflow-hidden bg-white">
      <header className="flex min-h-[69px] flex-wrap items-center gap-2 border-b border-[#E2E8F0] bg-white px-3 py-2 sm:px-5">
        <button type="button" aria-label="Quay lại danh sách" className="desk-button sm:hidden" onClick={onBack}><ArrowLeft size={16} /></button>
        <div className="mr-auto flex min-w-0 items-center gap-2.5">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-800">{initials(ticket.customerName)}</div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold sm:text-base">Ticket #{ticket.id.slice(0, 6)} · {ticket.customerName}</h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500"><StatusBadge status={ticket.status} /><span>{ticket.platform ?? (channels[ticket.channel] ?? ticket.channel)}</span>{ticket.externalShopName && <span>· {ticket.externalShopName}</span>}</div>
          </div>
        </div>
        {(ticket.status === "BOT_ACTIVE" || ticket.status === "OPEN") && <button className="desk-button" onClick={() => updateTicket("takeover")} disabled={Boolean(pending)}><UserRound size={14} /> Tiếp quản</button>}
        {!closed && <button className="desk-button" onClick={() => updateTicket("close")} disabled={Boolean(pending)}><Archive size={14} /> Đóng ticket</button>}
        <button type="button" className="desk-button min-[1060px]:hidden" onClick={() => setContextOpen(!contextOpen)} aria-label="Hồ sơ và đơn hàng" aria-expanded={contextOpen}><PanelRight size={17} /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {ticket.status === "HUMAN_NEEDED" && <div className="mx-auto mb-4 flex max-w-3xl items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><CircleAlert size={15} className="mt-0.5 shrink-0" /><span><strong>Transferred to Human</strong>{ticket.aiSummary ? ` · ${ticket.aiSummary}` : " · Đang chờ nhân viên xử lý."}</span></div>}
        {ticket.aiSummary && <div className="mx-auto mb-5 flex max-w-3xl gap-3 rounded-xl border border-yellow-200 bg-yellow-50 p-3.5">
          <Bot size={18} className="mt-0.5 shrink-0 text-amber-700" />
          <div><h3 className="text-xs font-bold text-amber-950">AI Summary</h3><p className="mt-1 text-sm leading-relaxed text-amber-900">{ticket.aiSummary}</p></div>
        </div>}
        {pollError && <div role="alert" className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-800">
          <span>{pollError}</span>
          <button type="button" onClick={() => void refreshThread()} className="inline-flex items-center gap-1 font-semibold underline"><RefreshCw size={12} /> Thử lại</button>
        </div>}
        {threadLoading && !pollError && <p role="status" className="mx-auto max-w-3xl text-sm text-slate-500">Đang tải hội thoại…</p>}
        {!threadLoading && !messages.length && !pollError && <EmptyState icon={<MessageCircle size={25} />} title="Chưa có tin nhắn" detail="Tin nhắn từ cửa hàng sẽ đồng bộ tại đây." />}
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.map((message) => <StaffMessage key={message.id} message={message} />)}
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
              <button type="button" role="tab" aria-selected={composerMode === "reply"} onClick={() => setComposerMode("reply")} className={"rounded-md px-2.5 py-1 font-medium transition " + (composerMode === "reply" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600")}>Reply as Agent</button>
              <button type="button" role="tab" aria-selected={composerMode === "note"} onClick={() => { setComposerMode("note"); setDraft(null); }} className={"inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition " + (composerMode === "note" ? "bg-amber-100 text-amber-950 shadow-sm" : "text-slate-600")}><Lock size={11} /> Internal Note</button>
            </div>
            {composerMode === "reply" && <>
              <button className="desk-button !border-blue-200 !bg-blue-50 !py-1.5 !text-blue-700" type="button" disabled={Boolean(pending)} onClick={suggestReply}><Sparkles size={13} /> {pending === "ai" ? "Đang soạn…" : "AI Draft Suggested"}</button>
            </>}
          </div>
          {composerMode === "reply" && draft && <div className="mb-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-900">
            <span className="font-semibold">Bản nháp AI · Xem lại trước khi gửi</span>
            <CitationBadges citations={draft.citations} />
          </div>}
          <div className="flex items-end gap-2">
            <textarea ref={composer} aria-label="Nội dung phản hồi" rows={2} maxLength={5000} value={content} onChange={(event) => setContent(event.target.value)} onKeyDown={handleComposerKeyDown} disabled={Boolean(pending)} placeholder={composerMode === "note" ? "Ghi chú nội bộ · khách hàng không thấy…" : `Send to ${ticket.customerName}…`} className={"desk-input min-h-[62px] flex-1 resize-y " + (composerMode === "note" ? "!border-amber-300 !bg-amber-50/50" : "")} />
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
    {contextOpen && <button type="button" aria-label="Đóng lớp phủ hồ sơ" className="fixed inset-0 z-20 bg-slate-900/30 min-[1060px]:hidden" onClick={() => setContextOpen(false)} />}
    <aside aria-label="Hồ sơ khách hàng và đơn hàng" className={(contextOpen ? "fixed inset-y-0 right-0 z-30 flex w-[min(340px,92vw)]" : "hidden") + " shrink-0 flex-col border-l border-[#E2E8F0] bg-[#F8FAFC] min-[1060px]:static min-[1060px]:z-auto min-[1060px]:flex min-[1060px]:w-[340px]"}>
      <div className="flex min-h-[69px] shrink-0 items-center gap-2 border-b border-[#E2E8F0] px-4">
        <UserRound size={17} className="text-slate-500" /><h2 className="flex-1 text-sm font-semibold">Hồ sơ khách hàng</h2>
        <button type="button" className="desk-button min-[1060px]:hidden" aria-label="Đóng hồ sơ" onClick={() => setContextOpen(false)}><X size={15} /></button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {context ? <CustomerPanel context={context} conversationId={ticket.id} closed={closed} onOrderUpdated={() => void refreshThread()} /> : pollError ? <div role="alert" className="p-4 text-sm text-rose-700">Không tải được hồ sơ. <button className="underline" onClick={() => void refreshThread()}>Thử lại</button></div> : <p className="p-4 text-sm text-slate-500">Đang tải hồ sơ và đơn hàng…</p>}
      </div>
    </aside>
  </>;
}

/** Render the persisted message and any tool metadata attached to it. */
function StaffMessage({ message }: { message: ChatMessage }) {
  const note = message.senderType === "INTERNAL_NOTE";
  const customer = message.senderType === "CUSTOMER";
  const ai = message.senderType === "AI_REPLY" || message.senderType === "AI_DRAFT";
  const system = message.senderType === "SYSTEM";
  const name = note ? "Internal Note" : customer ? "Customer" : ai ? (message.senderType === "AI_DRAFT" ? "Bản nháp AI nội bộ" : "AI Copilot · Nhân viên đã duyệt") : system ? "System" : message.sender?.fullName ?? "Agent";
  const tool = message.attachments?.toolUsed;
  return <div className="flex min-w-0 gap-3">
    <span className={"grid size-8 shrink-0 place-items-center rounded-full " + (note ? "bg-amber-100 text-amber-700" : ai ? "bg-violet-100 text-violet-700" : customer ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600")}>{note ? <Lock size={14} /> : ai ? <Bot size={15} /> : <UserRound size={15} />}</span>
    <div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2 text-xs"><span className="font-semibold text-slate-800">{name}</span><time className="shrink-0 text-[11px] text-slate-400" dateTime={message.sentAt}>{clockTime(message.sentAt)}</time></div>
      <div className={"mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 " + (note ? "rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950" : "text-slate-700")}>{message.content}</div>
      {tool && <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600">Tool: {tool}{message.attachments?.orderCard ? ` · #${message.attachments.orderCard.orderCode} · ${message.attachments.orderCard.status}` : ""}</div>}
      {message.attachments?.orderCard && <OrderCard order={message.attachments.orderCard} compact />}
      <CitationBadges citations={message.attachments?.citations} />
    </div>
  </div>;
}

function EmptyState({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return <div className="mx-auto flex w-full flex-col items-center justify-center p-8 text-center">
    <div className="mb-3 rounded-xl bg-slate-100 p-3 text-slate-500">{icon}</div>
    <p className="font-semibold">{title}</p><p className="mt-1 text-sm text-slate-500">{detail}</p>
  </div>;
}

function CustomerPanel({ context, conversationId, closed, onOrderUpdated }: { context: CustomerContext; conversationId: string; closed: boolean; onOrderUpdated: () => void }) {
  return <>
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-4 text-xs font-bold uppercase tracking-wide text-slate-500">Customer Profile</h3>
      <div className="flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-100 text-sm font-bold text-indigo-800">{initials(context.name)}</div>
        <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold">{context.name}</h3>
          <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">{context.orders.length > 1 ? "Repeat Customer" : context.orders.length === 1 ? "New Customer" : "Chưa có đơn hàng"}</span>
        </div>
      </div>
      <dl className="mt-4 space-y-2.5 text-xs">
        <div className="flex items-center gap-2"><Mail size={14} className="text-slate-400" /><dt className="text-slate-500">Email</dt><dd className="ml-auto min-w-0 truncate font-medium" title={context.email ?? undefined}>{context.email ?? "Chưa có"}</dd></div>
        <div className="flex items-center gap-2"><Phone size={14} className="text-slate-400" /><dt className="text-slate-500">Điện thoại</dt><dd className="ml-auto font-medium">{context.phone ?? "Chưa có"}</dd></div>
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3"><dt className="text-slate-500">Chi tiêu · Đơn đã giao</dt><dd className="text-right text-sm font-bold">{money(context.totalSpent)} <span className="text-[10px] font-normal text-slate-500">({context.orders.length} đơn)</span></dd></div>
      </dl>
    </section>
    <section>
      <h3 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold"><ClipboardList size={16} className="text-slate-500" /> Order Inspector <span className="ml-auto rounded-md bg-slate-200 px-1.5 text-xs">{context.orders.length}</span></h3>
      {context.orders.length ? <div className="space-y-3">{context.orders.map((order) => <OrderActions key={order.id} order={order} conversationId={conversationId} closed={closed} onOrderUpdated={onOrderUpdated} />)}</div>
        : <p className="text-xs leading-relaxed text-slate-500">Khách hàng này chưa có đơn hàng.</p>}
    </section>
  </>;
}

function OrderActions({ order, conversationId, closed, onOrderUpdated }: { order: OrderCardData; conversationId: string; closed: boolean; onOrderUpdated: () => void }) {
  const [mode, setMode] = useState<"address" | "refund" | "partial_refund" | "reroute" | "rma" | null>(null);
  const [address, setAddress] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [rerouteReason, setRerouteReason] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const isWebsite = order.platform === "WEBSITE";
  const canCancel = isWebsite && order.status === "PENDING" && !order.refundRequested;
  const canRefund = isWebsite && (order.status === "SHIPPING" || order.status === "DELIVERED") && !order.refundRequested;

  async function change(action: OrderAction) {
    if (action === "cancel" && !window.confirm("Hủy đơn #" + order.orderCode + " và thông báo vào hội thoại?")) return;
    if (action === "partial_refund" && !window.confirm("Tạo yêu cầu hoàn " + money(Number(refundAmount)) + " cho đơn #" + order.orderCode + " và thông báo vào hội thoại?")) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      await apiJson<OrderCardData>("/api/orders/" + encodeURIComponent(order.id), { method: "PATCH", body: JSON.stringify({
        action, conversationId, ...(action === "address" ? { address } : {}), ...(action === "refund" || action === "partial_refund" ? { reason: refundReason.trim() } : {}), ...(action === "partial_refund" ? { amount: Number(refundAmount) } : {}),
      }) });
      setMode(null);
      setNotice("Đã cập nhật đơn và ghi xác nhận vào hội thoại.");
      onOrderUpdated();
    } catch (err) { setError(errorText(err)); }
    finally { setPending(false); }
  }
  async function recordReroute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closed || pending || rerouteReason.trim().length < 3) return;
    setPending(true); setError(""); setNotice("");
    try {
      await apiJson("/api/messages", { method: "POST", body: JSON.stringify({ conversationId, senderType: "INTERNAL_NOTE", content: `Yêu cầu kiểm tra điều hướng giao lại cho đơn #${order.orderCode}: ${rerouteReason.trim()}` }) });
      setMode(null); setRerouteReason(""); setNotice("Đã ghi yêu cầu nội bộ; chưa gửi đến đơn vị vận chuyển."); onOrderUpdated();
    } catch (err) { setError(errorText(err)); }
    finally { setPending(false); }
  }
  async function createRma(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closed || pending || rerouteReason.trim().length < 3) return;
    setPending(true); setError(""); setNotice("");
    try {
      await apiJson(`/api/orders/${encodeURIComponent(order.id)}/rma`, { method: "POST", body: JSON.stringify({ conversationId, reason: rerouteReason.trim() }) });
      setMode(null); setRerouteReason(""); setNotice("Đã tạo phiếu hậu mãi và chuyển nhân viên xử lý."); onOrderUpdated();
    } catch (err) { setError(errorText(err)); }
    finally { setPending(false); }
  }
  async function confirmWebsiteSource() {
    if (pending || order.platform || !window.confirm(`Chỉ xác nhận nếu bạn đã kiểm tra đơn #${order.orderCode} được tạo tại Website. Tiếp tục?`)) return;
    setPending(true); setError(""); setNotice("");
    try {
      await apiJson(`/api/orders/${encodeURIComponent(order.id)}/source`, { method: "POST", body: JSON.stringify({ conversationId, platform: "WEBSITE" }) });
      setNotice("Đã xác nhận nguồn Website."); onOrderUpdated();
    } catch (err) { setError(errorText(err)); }
    finally { setPending(false); }
  }
  return <article aria-label={"Đơn hàng #" + order.orderCode} className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
    <div className="[&>div]:mt-0 [&>div]:border-0 [&>div]:shadow-none"><OrderCard order={order} compact /></div>
    <div className="mt-3 space-y-1.5 px-1">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">Actions</p>
      {!isWebsite && <p className="rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">Đơn từ nguồn bên ngoài: tạo phiếu hậu mãi để nhân viên kiểm tra. Dữ liệu không tự đồng bộ với sàn.</p>}
      {!order.platform && <button type="button" className="desk-button w-full !justify-start !px-3 !py-2" disabled={closed || pending} onClick={() => void confirmWebsiteSource()}>Xác nhận nguồn Website</button>}
      <button type="button" className="desk-button w-full !justify-start !px-3 !py-2" disabled={closed || pending || !isWebsite || order.status !== "PENDING"} onClick={() => { setAddress(order.shippingAddress ?? ""); setMode(mode === "address" ? null : "address"); }}>Edit Shipping Info</button>
      <button type="button" className="desk-button w-full !justify-start !px-3 !py-2" disabled={closed || pending} onClick={() => setMode(mode === "reroute" ? null : "reroute")}>Re-route Delivery · Ghi yêu cầu</button>
      <button type="button" className="desk-button w-full !justify-start !px-3 !py-2" disabled={closed || pending} onClick={() => setMode(mode === "rma" ? null : "rma")}>Tạo phiếu hậu mãi / đổi trả</button>
      <button type="button" className="desk-button w-full !justify-start !px-3 !py-2 !text-rose-800" disabled={closed || pending || !canCancel} onClick={() => void change("cancel")}>Cancel Order{order.status === "SHIPPING" || order.status === "DELIVERED" ? " · Đã xuất kho" : ""}</button>
      <button type="button" className="desk-button w-full !justify-start !px-3 !py-2" disabled={closed || pending || !canRefund} onClick={() => setMode(mode === "refund" ? null : "refund")}>Tạo yêu cầu hoàn tiền toàn phần</button>
      <button type="button" className="desk-button w-full !justify-start !px-3 !py-2" disabled={closed || pending || !canRefund || order.totalAmount <= 1} onClick={() => setMode(mode === "partial_refund" ? null : "partial_refund")}>Yêu cầu hoàn tiền một phần</button>
      <button type="button" className="desk-button w-full !justify-start !px-3 !py-2" disabled title="Chưa có tích hợp mã khuyến mại">Create Promo Code · Chưa hỗ trợ</button>
    </div>
    {mode === "address" && !closed && order.status === "PENDING" && <form className="mt-3 flex items-end gap-1.5 px-1" onSubmit={(event) => { event.preventDefault(); void change("address"); }}>
      <label className="min-w-0 flex-1 text-xs font-medium text-slate-700">Địa chỉ mới<input autoFocus required minLength={8} maxLength={255} className="desk-input mt-1 w-full text-xs" value={address} onChange={(event) => setAddress(event.target.value)} /></label>
      <button className="desk-primary" disabled={pending || address.trim().length < 8}><ChevronRight size={14} /> Lưu</button>
    </form>}
    {mode === "refund" && !closed && canRefund && <form className="mt-3 flex items-end gap-1.5 px-1" onSubmit={(event) => { event.preventDefault(); void change("refund"); }}>
      <label className="min-w-0 flex-1 text-xs font-medium text-slate-700">Lý do hoàn tiền<input autoFocus required minLength={3} maxLength={255} className="desk-input mt-1 w-full text-xs" value={refundReason} onChange={(event) => setRefundReason(event.target.value)} /></label>
      <button className="desk-primary" disabled={pending || refundReason.trim().length < 3}><ChevronRight size={14} /> Tạo phiếu</button>
    </form>}
    {mode === "partial_refund" && !closed && canRefund && <form className="mt-3 space-y-2 px-1" onSubmit={(event) => { event.preventDefault(); void change("partial_refund"); }}>
      <label className="block text-xs font-medium text-slate-700">Số tiền yêu cầu (₫)<input required type="number" min={1} max={order.totalAmount - 1} step={1} className="desk-input mt-1 w-full text-xs" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} /></label>
      <label className="block text-xs font-medium text-slate-700">Lý do<input required minLength={3} maxLength={255} className="desk-input mt-1 w-full text-xs" value={refundReason} onChange={(event) => setRefundReason(event.target.value)} /></label>
      <p className="text-[11px] text-slate-500">Chỉ tạo yêu cầu xử lý, chưa thực hiện giao dịch hoàn tiền.</p>
      <button className="desk-primary" disabled={pending || refundReason.trim().length < 3 || !Number.isInteger(Number(refundAmount)) || Number(refundAmount) <= 0 || Number(refundAmount) >= order.totalAmount}>Tạo yêu cầu</button>
    </form>}
    {mode === "reroute" && !closed && <form className="mt-3 space-y-2 px-1" onSubmit={recordReroute}>
      <label className="block text-xs font-medium text-slate-700">Chi tiết yêu cầu<input required minLength={3} maxLength={1000} className="desk-input mt-1 w-full text-xs" value={rerouteReason} onChange={(event) => setRerouteReason(event.target.value)} /></label>
      <p className="text-[11px] text-slate-500">Ghi chú nội bộ; chưa kết nối hoặc gửi yêu cầu đến đơn vị vận chuyển.</p>
      <button className="desk-primary" disabled={pending || rerouteReason.trim().length < 3}>Lưu yêu cầu</button>
    </form>}
    {mode === "rma" && !closed && <form className="mt-3 space-y-2 px-1" onSubmit={createRma}>
      <label className="block text-xs font-medium text-slate-700">Yêu cầu hậu mãi<input required minLength={3} maxLength={1000} className="desk-input mt-1 w-full text-xs" value={rerouteReason} onChange={(event) => setRerouteReason(event.target.value)} /></label>
      <button className="desk-primary" disabled={pending || rerouteReason.trim().length < 3}>Tạo phiếu</button>
    </form>}
    {notice && <p role="status" className="mt-2 px-1 text-xs text-emerald-800">{notice}</p>}
    {error && <p role="alert" className="mt-2 px-1 text-xs text-rose-800">{error}</p>}
    <div className="mt-4 border-t border-slate-100 px-1 pt-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Timeline</p><p className="mt-1 text-xs text-slate-400">Chưa có dữ liệu lịch sử trạng thái.</p></div>
  </article>;
}
