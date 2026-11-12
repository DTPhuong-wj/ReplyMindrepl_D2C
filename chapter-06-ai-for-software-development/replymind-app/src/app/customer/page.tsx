"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { OrderCard, CitationBadges } from "@/components/chat/OrderCard";
import type { ChatMessage } from "@/types/chat";

const STORE_PRODUCTS = [
  { name: "Serum Trị Mụn BHA 2% Lumina", price: "420.000đ", tag: "Bestseller", desc: "Giảm mụn ẩn, thông thoáng lỗ chân lông dịu nhẹ." },
  { name: "Kem Chống Nắng Phổ Rộng SPF50+", price: "350.000đ", tag: "Mới", desc: "Kiềm dầu 8h, không nâng tone bết dính." },
  { name: "Serum Niacinamide 10% + Zinc", price: "380.000đ", tag: "Da nhạy cảm", desc: "Phục hồi hàng rào da, mờ thâm sau mụn." },
  { name: "Kem Dưỡng Phục Hồi B5", price: "320.000đ", tag: "Yêu thích", desc: "Cấp ẩm sâu, làm dịu da kích ứng tức thì." },
];

const QUICK_PROMPTS = [
  "Kiểm tra giúp mình đơn #ORD-102",
  "Chính sách đổi trả khi kích ứng thế nào?",
  "Kiểm tra đơn #ORD-103 và hỗ trợ hủy đơn",
];

export default function CustomerPage() {
  const [widgetOpen, setWidgetOpen] = useState(true);
  const [phase, setPhase] = useState<"loading" | "register" | "chat">("loading");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user?.role === "CUSTOMER") {
          setCustomerName(data.user.fullName);
          fetch("/api/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ customerName: data.user.fullName, customerIdentifier: data.user.email }),
          })
            .then((r) => r.json())
            .then((conv) => {
              setConversationId(conv.id);
              setPhase("chat");
            });
        } else {
          setPhase("register");
        }
      })
      .catch(() => setPhase("register"));
  }, []);

  const fetchMessages = useCallback(() => {
    if (!conversationId) return;
    fetch(`/api/messages?conversationId=${conversationId}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setMessages(data);
      })
      .catch(console.error);
  }, [conversationId]);

  useEffect(() => {
    if (phase !== "chat" || !conversationId) return;
    fetchMessages();
    const interval = setInterval(fetchMessages, 1500);
    return () => clearInterval(interval);
  }, [phase, conversationId, fetchMessages]);

  useEffect(() => {
    if (widgetOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, widgetOpen]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim()) return;

    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName: customerName.trim(),
        customerIdentifier: customerPhone.trim() || `guest-${Date.now()}`,
      }),
    });
    const conv = await res.json();
    setConversationId(conv.id);
    setPhase("chat");
  }

  async function sendText(text: string) {
    if (!text.trim() || !conversationId || sending) return;
    const content = text.trim();
    setInput("");
    setSending(true);

    setMessages((prev) => [
      ...prev,
      { id: `temp-${Date.now()}`, content, senderType: "CUSTOMER", sentAt: new Date().toISOString(), sender: null },
    ]);

    try {
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, content, senderType: "CUSTOMER" }),
      });
      fetchMessages();
    } catch (err) {
      console.error("Send error:", err);
    } finally {
      setSending(false);
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    await sendText(input);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-50 via-white to-brand-50 relative">
      {/* Storefront Header (Lumina Store D2C) */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-rose-100 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">✨</span>
            <div>
              <h1 className="font-bold text-gray-900 text-base leading-tight">Lumina Skincare</h1>
              <p className="text-[11px] text-rose-500 font-medium">D2C Official Store</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <span className="px-2.5 py-1 bg-rose-50 text-rose-700 rounded-full font-medium">Freeship đơn ≥ 300k</span>
          </div>
        </div>
      </header>

      {/* Storefront Content */}
      <main className="max-w-5xl mx-auto px-4 py-6 pb-24">
        <div className="rounded-2xl bg-gradient-to-r from-brand-600 to-indigo-700 text-white p-6 mb-6 shadow-lg">
          <p className="text-xs uppercase tracking-wider text-brand-200 font-semibold">Chăm sóc da khoa học</p>
          <h2 className="text-2xl font-bold mt-1">Ưu đãi Đổi trả 1-đổi-1 trong 7 ngày</h2>
          <p className="text-sm text-brand-100 mt-1">Cần tra cứu đơn #ORD-102 hoặc tư vấn? Nhấn nút chat góc phải bên dưới!</p>
        </div>

        <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wide mb-3">Sản phẩm nổi bật</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {STORE_PRODUCTS.map((p) => (
            <div key={p.name} className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm flex flex-col justify-between">
              <div>
                <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 mb-2">{p.tag}</span>
                <h4 className="font-semibold text-gray-900 text-sm">{p.name}</h4>
                <p className="text-xs text-gray-500 mt-1">{p.desc}</p>
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                <span className="font-bold text-brand-700 text-sm">{p.price}</span>
                <button
                  onClick={() => setWidgetOpen(true)}
                  className="text-xs px-3 py-1.5 bg-brand-50 text-brand-700 hover:bg-brand-100 rounded-lg font-medium transition-colors"
                >
                  Hỏi tư vấn
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Floating Chat Widget */}
      {widgetOpen && (
        <div className="fixed inset-0 sm:inset-auto sm:bottom-20 sm:right-6 sm:w-[400px] sm:h-[600px] z-40 flex flex-col bg-gray-100 sm:rounded-2xl sm:shadow-2xl sm:border sm:border-gray-200 overflow-hidden">
          {/* Widget Header */}
          <div className="bg-brand-600 text-white px-4 py-3 flex items-center justify-between shadow-md flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center text-lg">🤖</div>
              <div>
                <h2 className="font-semibold text-sm">Lumina Support • ReplyMind AI</h2>
                <p className="text-[11px] text-brand-100">Hỗ trợ tra cứu đơn & đổi trả 24/7</p>
              </div>
            </div>
            <button
              onClick={() => setWidgetOpen(false)}
              className="w-8 h-8 rounded-full hover:bg-white/20 flex items-center justify-center text-white text-lg"
              aria-label="Thu gọn chat"
            >
              ✕
            </button>
          </div>

          {phase === "loading" && (
            <div className="flex-1 flex items-center justify-center text-gray-500 text-sm animate-pulse">
              Đang kết nối hỗ trợ...
            </div>
          )}

          {phase === "register" && (
            <div className="flex-1 flex items-center justify-center p-5 bg-white">
              <form onSubmit={handleRegister} className="w-full space-y-4">
                <div className="text-center">
                  <p className="text-lg font-bold text-gray-800">Xin chào! 👋</p>
                  <p className="text-xs text-gray-500 mt-1">Nhập thông tin để bắt đầu chat với Lumina Skincare</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tên của bạn *</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="input-field text-[16px]"
                    placeholder="Nguyễn Văn An"
                    required
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">SĐT hoặc Email (để khớp đơn hàng)</label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="input-field text-[16px]"
                    placeholder="0912345678 hoặc customer@lumina.vn"
                  />
                </div>
                <button type="submit" className="w-full btn-primary py-2.5 text-sm">
                  Bắt đầu trò chuyện
                </button>
              </form>
            </div>
          )}

          {phase === "chat" && (
            <>
              {/* Quick Prompts */}
              <div className="bg-white border-b border-gray-200 px-3 py-2 flex gap-1.5 overflow-x-auto flex-shrink-0">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    onClick={() => sendText(qp)}
                    className="shrink-0 text-[11px] px-2.5 py-1 bg-brand-50 text-brand-700 hover:bg-brand-100 rounded-full border border-brand-200 transition-colors"
                  >
                    {qp}
                  </button>
                ))}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
                {messages.length === 0 && (
                  <div className="text-center text-gray-400 mt-8 text-sm">
                    <p className="text-3xl mb-2">👋</p>
                    <p>Xin chào <strong>{customerName}</strong>!</p>
                    <p className="text-xs mt-1">Bạn có thể hỏi chính sách hoặc nhập mã đơn (vd: <code>#ORD-102</code>).</p>
                  </div>
                )}
                {messages.map((msg) => {
                  const isCustomer = msg.senderType === "CUSTOMER";
                  const isSystem = msg.senderType === "SYSTEM";
                  if (isSystem) {
                    return <p key={msg.id} className="text-center text-[11px] text-gray-500 italic bg-gray-200/70 rounded-lg py-1 px-2">{msg.content}</p>;
                  }
                  const orderCard = msg.attachments?.orderCard;
                  const citations = msg.attachments?.citations;

                  return (
                    <div key={msg.id} className={`flex ${isCustomer ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] px-3.5 py-2.5 ${
                          isCustomer
                            ? "bg-brand-600 text-white rounded-2xl rounded-br-sm"
                            : "bg-white text-gray-800 rounded-2xl rounded-bl-sm shadow-sm border border-gray-100"
                        }`}
                      >
                        {!isCustomer && (
                          <p className="text-[11px] font-semibold text-brand-600 mb-1">
                            {msg.sender?.fullName || "CSKH Lumina"}
                          </p>
                        )}
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                        {orderCard && <OrderCard order={orderCard} compact />}
                        {!isCustomer && <CitationBadges citations={citations} />}
                        <p className={`text-[10px] mt-1 ${isCustomer ? "text-brand-200" : "text-gray-400"}`}>
                          {new Date(msg.sentAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <form
                onSubmit={handleSend}
                className="bg-white border-t border-gray-200 px-3 py-2.5 flex items-center gap-2 flex-shrink-0"
                style={{ paddingBottom: "env(safe-area-inset-bottom, 10px)" }}
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Hỏi chính sách hoặc nhập #ORD-102..."
                  className="flex-1 text-[16px] px-3.5 py-2 bg-gray-100 rounded-full outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending}
                  className="w-10 h-10 bg-brand-600 hover:bg-brand-700 text-white rounded-full flex items-center justify-center transition-colors disabled:opacity-40 shrink-0"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating Toggle Bubble */}
      <button
        onClick={() => setWidgetOpen((v) => !v)}
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 w-14 h-14 bg-brand-600 hover:bg-brand-700 text-white rounded-full shadow-xl flex items-center justify-center text-2xl transition-transform hover:scale-105"
        aria-label="Mở Chat Widget"
      >
        {widgetOpen ? "💬" : "🤖"}
      </button>
    </div>
  );
}
