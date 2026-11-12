"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { OrderCard, CitationBadges } from "@/components/chat/OrderCard";
import type { SessionUser } from "@/lib/auth";
import type { ChatMessage, OrderCardData, ReplyDraft } from "@/types/chat";

interface Conversation {
  id: string; customerName: string; customerIdentifier: string; channel: string;
  status: string; priority: string; latestIntent: string | null; latestSentiment: string | null;
  assignedAgent: { id: string; fullName: string } | null;
  lastMessagePreview: string; lastMessageAt: string; lastSenderType: string | null;
}
interface StaffMessage extends ChatMessage {
  intent: string | null; sentiment: string | null; priority: string | null;
  confidence: number | null; aiMetadata: Record<string, unknown> | null;
}

const PRIORITY_STYLES: Record<string, string> = {
  URGENT: "bg-red-100 text-red-800 animate-pulse",
  HIGH: "bg-orange-100 text-orange-800",
  MEDIUM: "bg-yellow-100 text-yellow-800",
  LOW: "bg-green-100 text-green-800",
};
const INTENT_LABELS: Record<string, string> = {
  ORDER_STATUS: "📦 Tra cứu đơn", RETURN_EXCHANGE: "🔄 Đổi trả", PRODUCT_INQUIRY: "💡 Tư vấn SP",
  COMPLAINT: "😤 Khiếu nại", PAYMENT_PROMO: "💳 Thanh toán", OTHER: "📋 Khác",
};
const SENTIMENT_LABELS: Record<string, string> = {
  ANGRY: "😠 Giận dữ", FRUSTRATED: "😤 Thất vọng", NEGATIVE: "😟 Tiêu cực",
  NEUTRAL: "😐 Trung tính", SATISFIED: "😊 Hài lòng", EXCITED: "🤩 Phấn khích", POSITIVE: "😄 Tích cực",
};

export default function WorkspacePage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<StaffMessage[]>([]);
  const [orders, setOrders] = useState<OrderCardData[]>([]);
  const [rightTab, setRightTab] = useState<"copilot" | "gorgias">("copilot");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | "OPEN" | "URGENT">("ALL");
  const [aiDraft, setAiDraft] = useState<ReplyDraft | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [draftSentMsgId, setDraftSentMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user && ["ADMIN", "MANAGER", "SUPERVISOR", "AGENT"].includes(data.user.role)) {
          setUser(data.user);
        } else {
          router.push("/login");
        }
      })
      .catch(() => router.push("/login"));
  }, [router]);

  const fetchConversations = useCallback(() => {
    const params = filter === "OPEN" ? "?status=OPEN" : filter === "URGENT" ? "?status=URGENT" : "";
    fetch(`/api/conversations${params}`)
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setConversations(data); })
      .catch(console.error);
  }, [filter]);

  useEffect(() => {
    if (!user) return;
    fetchConversations();
    const interval = setInterval(fetchConversations, 2000);
    return () => clearInterval(interval);
  }, [user, fetchConversations]);

  const fetchMessages = useCallback(() => {
    if (!selectedConvId) return;
    fetch(`/api/messages?conversationId=${selectedConvId}`)
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setMessages(data); })
      .catch(console.error);
  }, [selectedConvId]);

  useEffect(() => {
    if (!selectedConvId) return;
    fetchMessages();
    const interval = setInterval(fetchMessages, 2000);
    return () => clearInterval(interval);
  }, [selectedConvId, fetchMessages]);

  const selectedConv = conversations.find((c) => c.id === selectedConvId);

  const fetchCustomerOrders = useCallback(() => {
    if (!selectedConv) {
      setOrders([]);
      return;
    }
    fetch(`/api/orders?customerIdentifier=${encodeURIComponent(selectedConv.customerIdentifier)}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setOrders(data);
        } else {
          // Fallback: hiển thị toàn bộ đơn mẫu để Agent thao tác nhanh khi khách dùng tên mới
          fetch("/api/orders")
            .then((r) => r.json())
            .then((all) => { if (Array.isArray(all)) setOrders(all); });
        }
      })
      .catch(console.error);
  }, [selectedConv]);

  useEffect(() => {
    fetchCustomerOrders();
  }, [fetchCustomerOrders]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const lastCustomerMsg = [...messages].reverse().find((m) => m.senderType === "CUSTOMER");

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    if (!input.trim() || !selectedConvId || !user || sending) return;
    setSending(true);
    const content = input.trim();
    setInput("");

    try {
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: selectedConvId, content, senderType: "AGENT", senderId: user.id }),
      });
      fetchMessages();
    } catch (err) {
      console.error("Send error:", err);
    } finally {
      setSending(false);
    }
  }

  async function handleAiSuggest() {
    if (!selectedConvId) return;
    setAiLoading(true);
    setAiDraft(null);
    setFeedbackSent(false);
    setDraftSentMsgId(null);

    try {
      const res = await fetch("/api/ai/suggest-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: selectedConvId }),
      });
      const data = await res.json();
      setAiDraft(data);
    } catch (err) {
      console.error("AI suggest error:", err);
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSendDraft() {
    if (!aiDraft || !selectedConvId || !user) return;
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: selectedConvId,
          content: aiDraft.draftReply,
          senderType: "AGENT",
          senderId: user.id,
          attachments: {
            orderCard: aiDraft.orderCard ?? null,
            citations: aiDraft.citations ?? [],
          },
        }),
      });
      const msg = await res.json();
      setDraftSentMsgId(msg.id);
      fetchMessages();
    } catch (err) {
      console.error("Send draft error:", err);
    } finally {
      setSending(false);
    }
  }

  async function handleCancelOrder(order: OrderCardData) {
    if (!confirm(`Xác nhận hủy đơn hàng #${order.orderCode}?`)) return;
    const res = await fetch("/api/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: order.id,
        status: "CANCELLED",
        shippingNote: "Đã hủy theo yêu cầu khách hàng qua CSKH",
        conversationId: selectedConvId,
      }),
    });
    if (res.ok) {
      setActionMsg(`✅ Đã hủy đơn #${order.orderCode}`);
      fetchCustomerOrders();
      fetchMessages();
      setTimeout(() => setActionMsg(null), 3000);
    }
  }

  async function handleRefundOrder(order: OrderCardData) {
    const reason = prompt(`Nhập lý do tạo phiếu hoàn tiền cho #${order.orderCode}:`, "Giao hàng trễ hạn / Khách yêu cầu hoàn tiền");
    if (!reason) return;
    const res = await fetch("/api/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: order.id,
        conversationId: selectedConvId,
        reason,
        refundAmount: order.totalAmount,
      }),
    });
    if (res.ok) {
      setActionMsg(`💸 Đã tạo phiếu hoàn tiền cho #${order.orderCode}`);
      fetchCustomerOrders();
      fetchMessages();
      setTimeout(() => setActionMsg(null), 3000);
    }
  }

  async function handleFeedback(rating: "HELPFUL" | "NOT_HELPFUL") {
    if (!selectedConvId || !user || !aiDraft) return;
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: selectedConvId,
          messageId: draftSentMsgId,
          agentId: user.id,
          rating,
          originalDraft: aiDraft.draftReply,
          finalSentText: aiDraft.draftReply,
        }),
      });
      setFeedbackSent(true);
    } catch (err) {
      console.error("Feedback error:", err);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const min = Math.floor(diff / 60000);
    if (min < 1) return "vừa xong";
    if (min < 60) return `${min}p`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h`;
    return `${Math.floor(hr / 24)}d`;
  }

  if (!user) return <div className="h-screen flex items-center justify-center"><div className="animate-pulse text-gray-500">Đang tải...</div></div>;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-gray-50">
      {/* Top Navbar */}
      <nav className="h-14 bg-white border-b border-gray-200 flex items-center px-4 gap-4 flex-shrink-0">
        <h1 className="text-lg font-bold text-brand-700">🤖 ReplyMind</h1>
        <div className="flex items-center gap-1 ml-4">
          <button onClick={() => router.push("/workspace")} className="px-3 py-1.5 text-sm font-medium text-brand-700 bg-brand-50 rounded-lg">Workspace</button>
          <button onClick={() => router.push("/kb")} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Tri thức</button>
          <button onClick={() => router.push("/dashboard")} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Dashboard</button>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-gray-600">{user.fullName} ({user.role})</span>
          <button onClick={handleLogout} className="text-sm text-red-600 hover:text-red-800">Đăng xuất</button>
        </div>
      </nav>

      {/* 3-Column Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Column 1: Inbox */}
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
          <div className="p-3 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-800 mb-2">📥 Hộp thư đến</h2>
            <div className="flex gap-1">
              {(["ALL", "OPEN", "URGENT"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-1 text-xs rounded-full font-medium transition-colors ${filter === f ? "bg-brand-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                  {f === "ALL" ? "Tất cả" : f === "OPEN" ? "Đang mở" : "🔥 Khẩn"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {conversations.map((conv) => (
              <div key={conv.id} onClick={() => { setSelectedConvId(conv.id); setAiDraft(null); setFeedbackSent(false); }}
                className={`px-4 py-3 border-b border-gray-50 cursor-pointer transition-colors ${
                  selectedConvId === conv.id ? "bg-brand-50 border-l-4 border-l-brand-500" : "hover:bg-gray-50"
                }`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-sm text-gray-900 truncate">{conv.customerName}</span>
                  <span className="text-[10px] text-gray-400">{timeAgo(conv.lastMessageAt)}</span>
                </div>
                <p className="text-xs text-gray-500 truncate mb-1.5">{conv.lastMessagePreview}</p>
                <div className="flex items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${PRIORITY_STYLES[conv.priority] || "bg-gray-100 text-gray-600"}`}>
                    {conv.priority}
                  </span>
                  <span className="text-[10px] text-gray-400">{conv.channel}</span>
                </div>
              </div>
            ))}
            {conversations.length === 0 && <p className="text-center text-gray-400 text-sm mt-10">Chưa có hội thoại</p>}
          </div>
        </div>

        {/* Column 2: Chat Panel */}
        <div className="flex-1 flex flex-col min-w-0">
          {selectedConv ? (
            <>
              <div className="h-14 bg-white border-b border-gray-200 flex items-center px-4 gap-3 flex-shrink-0">
                <div className="w-9 h-9 bg-brand-100 rounded-full flex items-center justify-center text-brand-700 font-semibold text-sm">
                  {selectedConv.customerName.charAt(0)}
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm text-gray-900 truncate">{selectedConv.customerName}</h3>
                  <div className="flex items-center gap-2">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${selectedConv.status === "OPEN" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>{selectedConv.status}</span>
                    <span className="text-[10px] text-gray-400">{selectedConv.customerIdentifier} • {selectedConv.channel}</span>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-gray-50">
                {messages.map((msg) => {
                  const isAgent = msg.senderType === "AGENT";
                  const isSystem = msg.senderType === "SYSTEM";
                  const isDraft = msg.senderType === "AI_DRAFT";

                  if (isSystem) {
                    return (
                      <div key={msg.id} className="text-center">
                        <span className="inline-block text-xs text-gray-500 italic bg-gray-200/70 px-3 py-1 rounded-full">{msg.content}</span>
                      </div>
                    );
                  }

                  const orderCard = msg.attachments?.orderCard;
                  const citations = msg.attachments?.citations;

                  return (
                    <div key={msg.id} className={`flex ${isAgent || isDraft ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[75%] px-4 py-2.5 ${
                        isAgent ? "bg-brand-500 text-white rounded-2xl rounded-br-sm"
                          : isDraft ? "bg-purple-100 text-purple-900 rounded-2xl rounded-br-sm border border-purple-200"
                          : "bg-white text-gray-800 rounded-2xl rounded-bl-sm shadow-sm"
                      }`}>
                        {isDraft && <p className="text-[10px] font-medium text-purple-600 mb-1">✨ AI Draft</p>}
                        {!isAgent && !isDraft && <p className="text-[10px] font-medium text-gray-500 mb-1">{msg.sender?.fullName ?? selectedConv.customerName}</p>}
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                        {orderCard && <OrderCard order={orderCard} compact />}
                        {isAgent && <CitationBadges citations={citations} />}
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-[10px] ${isAgent ? "text-brand-200" : isDraft ? "text-purple-400" : "text-gray-400"}`}>
                            {new Date(msg.sentAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                          {msg.intent && <span className="text-[10px] px-1 bg-blue-50 text-blue-600 rounded">{msg.intent}</span>}
                          {msg.sentiment && <span className="text-[10px] px-1 bg-gray-50 text-gray-500 rounded">{msg.sentiment}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleSend} className="bg-white border-t border-gray-200 p-3 flex items-center gap-2 flex-shrink-0">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  placeholder="Nhập phản hồi cho khách hàng..."
                  className="flex-1 px-3 py-2 bg-gray-100 rounded-lg resize-none outline-none focus:ring-2 focus:ring-brand-500 text-sm"
                  rows={1}
                />
                <button type="submit" disabled={!input.trim() || sending} className="btn-primary px-4">Gửi</button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400">
              <div className="text-center">
                <p className="text-5xl mb-3">💬</p>
                <p className="text-lg">Chọn hội thoại bên trái để bắt đầu</p>
              </div>
            </div>
          )}
        </div>

        {/* Column 3: Gorgias Context + AI Co-pilot */}
        <div className="w-96 bg-white border-l border-gray-200 flex flex-col flex-shrink-0 overflow-hidden">
          {/* 2 Tabs Switcher */}
          <div className="grid grid-cols-2 border-b border-gray-200 flex-shrink-0 bg-gray-50">
            <button
              onClick={() => setRightTab("copilot")}
              className={`py-3 text-xs font-semibold transition-colors border-b-2 ${
                rightTab === "copilot" ? "border-brand-600 text-brand-700 bg-white" : "border-transparent text-gray-500 hover:text-gray-800"
              }`}
            >
              🤖 AI Co-pilot
            </button>
            <button
              onClick={() => setRightTab("gorgias")}
              className={`py-3 text-xs font-semibold transition-colors border-b-2 ${
                rightTab === "gorgias" ? "border-brand-600 text-brand-700 bg-white" : "border-transparent text-gray-500 hover:text-gray-800"
              }`}
            >
              👤 Hồ sơ & Đơn ({orders.length})
            </button>
          </div>

          {actionMsg && (
            <div className="mx-3 mt-3 px-3 py-2 bg-green-50 border border-green-200 text-green-700 text-xs rounded-lg font-medium">
              {actionMsg}
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {rightTab === "copilot" ? (
              <>
                {/* AI Analysis */}
                <div className="p-4 border-b border-gray-100">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">Phân tích AI (F02)</h3>
                  {lastCustomerMsg?.intent ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Ý định:</span>
                        <span className="text-sm font-medium">{INTENT_LABELS[lastCustomerMsg.intent] || lastCustomerMsg.intent}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Cảm xúc:</span>
                        <span className="text-sm font-medium">{SENTIMENT_LABELS[lastCustomerMsg.sentiment ?? ""] || lastCustomerMsg.sentiment}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Ưu tiên:</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PRIORITY_STYLES[lastCustomerMsg.priority ?? "MEDIUM"]}`}>
                          {lastCustomerMsg.priority}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-gray-500">Độ tin cậy:</span>
                          <span className="text-xs font-medium">{Math.round((lastCustomerMsg.confidence ?? 0) * 100)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div className="bg-brand-500 h-2 rounded-full transition-all" style={{ width: `${(lastCustomerMsg.confidence ?? 0) * 100}%` }}></div>
                        </div>
                      </div>
                      {lastCustomerMsg.aiMetadata && (
                        <p className="text-xs text-gray-500 italic">
                          {typeof lastCustomerMsg.aiMetadata.summary_reason === "string" ? lastCustomerMsg.aiMetadata.summary_reason : ""}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400 text-center py-4">Chọn hội thoại để xem phân tích</p>
                  )}
                </div>

                {/* AI Reply Suggestion (RAG + Tool Calling) */}
                <div className="p-4">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">Gợi ý phản hồi AI (RAG + Tool Calling)</h3>

                  <button onClick={handleAiSuggest} disabled={!selectedConvId || aiLoading}
                    className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-brand-600 text-white rounded-lg font-medium text-sm hover:from-purple-700 hover:to-brand-700 transition-all disabled:opacity-50 mb-4">
                    {aiLoading ? "⏳ Đang truy xuất KB & Đơn hàng..." : "✨ Gợi ý câu trả lời AI (F04)"}
                  </button>

                  {aiDraft && (
                    <div className="space-y-3">
                      {aiDraft.orderCard && (
                        <div>
                          <p className="text-[11px] font-semibold text-brand-700 mb-1">🔍 Đơn hàng AI vừa truy xuất:</p>
                          <OrderCard order={aiDraft.orderCard} compact />
                        </div>
                      )}

                      <textarea
                        value={aiDraft.draftReply}
                        onChange={(e) => setAiDraft({ ...aiDraft, draftReply: e.target.value })}
                        className="w-full p-3 border border-purple-200 rounded-lg text-sm bg-purple-50 min-h-[130px] resize-y outline-none focus:ring-2 focus:ring-purple-400"
                      />

                      <CitationBadges citations={aiDraft.citations} />

                      {aiDraft.suggestedAction && (
                        <p className="text-xs text-gray-500">💡 Hành động: <span className="text-gray-700">{aiDraft.suggestedAction}</span></p>
                      )}

                      <div className="flex gap-2">
                        <button onClick={handleSendDraft} disabled={sending}
                          className="flex-1 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                          📤 1-Click Send
                        </button>
                      </div>

                      {draftSentMsgId && !feedbackSent && (
                        <div className="pt-3 border-t border-gray-100">
                          <p className="text-xs text-gray-500 mb-2">Đánh giá gợi ý AI (F06):</p>
                          <div className="flex gap-2">
                            <button onClick={() => handleFeedback("HELPFUL")}
                              className="flex-1 py-2 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg text-sm font-medium border border-green-200">
                              👍 Hữu ích
                            </button>
                            <button onClick={() => handleFeedback("NOT_HELPFUL")}
                              className="flex-1 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-sm font-medium border border-red-200">
                              👎 Không hữu ích
                            </button>
                          </div>
                        </div>
                      )}
                      {feedbackSent && (
                        <p className="text-center text-green-600 text-sm font-medium py-2">✅ Đã ghi nhận đánh giá!</p>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Gorgias Style: Customer Profile & Orders */
              <div className="p-4 space-y-4">
                {selectedConv ? (
                  <>
                    <div className="bg-gray-50 rounded-xl p-3 border border-gray-200">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Hồ sơ Khách hàng</h3>
                      <p className="font-semibold text-sm text-gray-900">{selectedConv.customerName}</p>
                      <p className="text-xs text-gray-500 mt-0.5">Định danh: {selectedConv.customerIdentifier}</p>
                      <p className="text-xs text-gray-500">Kênh liên hệ: {selectedConv.channel}</p>
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Lịch sử Đơn hàng (MySQL)</h3>
                      <div className="space-y-3">
                        {orders.map((order) => (
                          <div key={order.id} className="bg-gray-50 rounded-xl p-2 border border-gray-200">
                            <OrderCard order={order} compact />
                            <div className="flex gap-2 mt-2">
                              <button
                                onClick={() => handleCancelOrder(order)}
                                disabled={order.status === "CANCELLED" || order.status === "REFUNDED"}
                                className="flex-1 py-1.5 px-2 text-[11px] font-medium rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-40"
                              >
                                ❌ Hủy đơn hàng
                              </button>
                              <button
                                onClick={() => handleRefundOrder(order)}
                                disabled={order.status === "REFUNDED"}
                                className="flex-1 py-1.5 px-2 text-[11px] font-medium rounded-lg border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 disabled:opacity-40"
                              >
                                💸 Phiếu hoàn tiền
                              </button>
                            </div>
                          </div>
                        ))}
                        {orders.length === 0 && <p className="text-xs text-gray-400 text-center py-4">Không tìm thấy đơn hàng nào</p>}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-gray-400 text-center py-8">Chọn hội thoại để xem hồ sơ & đơn hàng</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
