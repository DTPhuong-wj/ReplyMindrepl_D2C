"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface Message {
  id: string;
  content: string;
  senderType: string;
  sender?: { fullName: string } | null;
  sentAt: string;
}

export default function CustomerPage() {
  const [phase, setPhase] = useState<"loading" | "register" | "chat">("loading");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Check auth on mount
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user?.role === "CUSTOMER") {
          setCustomerName(data.user.fullName);
          // Find or create conversation for this customer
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

  // Poll messages every 1.5s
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

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    if (!input.trim() || !conversationId || sending) return;

    const content = input.trim();
    setInput("");
    setSending(true);

    // Optimistic update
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
    } catch (err) {
      console.error("Send error:", err);
    } finally {
      setSending(false);
    }
  }

  // Loading
  if (phase === "loading") {
    return (
      <div className="h-[100dvh] flex items-center justify-center bg-brand-600">
        <div className="text-white text-xl animate-pulse">Đang tải...</div>
      </div>
    );
  }

  // Register form
  if (phase === "register") {
    return (
      <div className="h-[100dvh] bg-gradient-to-b from-brand-600 to-brand-800 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-800">💬 ReplyMind</h1>
            <p className="text-gray-500 text-sm mt-1">Hỗ trợ khách hàng Lumina Skincare</p>
          </div>
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tên của bạn *</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="input-field text-[16px]"
                placeholder="Nguyễn Văn A"
                required
                autoFocus
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">SĐT hoặc Email</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="input-field text-[16px]"
                placeholder="0912345678"
              />
            </div>
            <button type="submit" className="w-full btn-primary py-3 text-lg">
              Bắt đầu trò chuyện
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Chat interface
  return (
    <div className="h-[100dvh] flex flex-col bg-gray-100">
      {/* Header */}
      <div className="bg-brand-600 text-white px-4 py-3 flex items-center gap-3 shadow-md flex-shrink-0">
        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center text-lg">💬</div>
        <div>
          <h1 className="font-semibold text-sm">Lumina Skincare - CSKH</h1>
          <p className="text-xs text-brand-200">Thường trả lời trong vài phút</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-10">
            <p className="text-4xl mb-2">👋</p>
            <p>Xin chào {customerName}!</p>
            <p className="text-sm">Hãy gửi tin nhắn để được hỗ trợ.</p>
          </div>
        )}
        {messages.map((msg) => {
          const isCustomer = msg.senderType === "CUSTOMER";
          return (
            <div key={msg.id} className={`flex ${isCustomer ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] px-4 py-2.5 ${
                  isCustomer
                    ? "bg-brand-500 text-white rounded-2xl rounded-br-sm"
                    : "bg-white text-gray-800 rounded-2xl rounded-bl-sm shadow-sm"
                }`}
              >
                {!isCustomer && (
                  <p className="text-xs font-medium text-brand-600 mb-1">
                    {msg.sender?.fullName || "Nhân viên CSKH"}
                  </p>
                )}
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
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
        className="bg-white border-t border-gray-200 px-4 py-3 flex items-center gap-2 flex-shrink-0"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 12px)" }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhập tin nhắn..."
          className="flex-1 text-[16px] px-4 py-2.5 bg-gray-100 rounded-full outline-none focus:ring-2 focus:ring-brand-500"
          autoFocus
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          className="w-10 h-10 bg-brand-600 hover:bg-brand-700 text-white rounded-full flex items-center justify-center transition-colors disabled:opacity-40"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </form>
    </div>
  );
}

