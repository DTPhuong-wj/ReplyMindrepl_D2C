"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface Stats {
  totalConversations: number;
  openConversations: number;
  totalMessages: number;
  feedbackStats: { helpful: number; notHelpful: number; total: number; helpfulRate: number };
  intentDistribution: { label: string; count: number }[];
  sentimentDistribution: { label: string; count: number }[];
}

const INTENT_NAMES: Record<string, string> = {
  ORDER_STATUS: "Tra cứu đơn", RETURN_EXCHANGE: "Đổi trả", PRODUCT_INQUIRY: "Tư vấn SP",
  COMPLAINT: "Khiếu nại", PAYMENT_PROMO: "Thanh toán", OTHER: "Khác",
};
const SENTIMENT_COLORS: Record<string, string> = {
  ANGRY: "bg-red-500", FRUSTRATED: "bg-orange-500", NEGATIVE: "bg-red-400",
  NEUTRAL: "bg-gray-400", SATISFIED: "bg-green-400", EXCITED: "bg-green-500", POSITIVE: "bg-green-500",
};

export default function DashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/dashboard/stats").then(async (response) => {
      if (response.status === 401) { router.replace("/login"); return; }
      if (!response.ok) throw new Error("Không tải được dashboard.");
      setStats(await response.json());
    }).catch(() => setError("Không tải được dashboard."));
  }, [router]);

  if (!stats) return <div className="min-h-screen flex items-center justify-center"><div className="text-gray-600" role={error ? "alert" : "status"}>{error || "Đang tải dashboard…"}{error && <button className="ml-3 underline" onClick={() => window.location.reload()}>Thử lại</button>}</div></div>;

  const maxIntent = Math.max(...stats.intentDistribution.map((i) => i.count), 1);
  const maxSentiment = Math.max(...stats.sentimentDistribution.map((s) => s.count), 1);

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="h-14 bg-white border-b border-gray-200 flex items-center px-6 gap-4">
        <h1 className="text-lg font-bold text-brand-700">🤖 ReplyMind</h1>
        <button onClick={() => router.push("/admin")} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">← Tickets</button>
        <button onClick={() => router.push("/kb")} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Tri thức</button>
        <span className="px-3 py-1.5 text-sm font-medium text-brand-700 bg-brand-50 rounded-lg">Dashboard</span>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">📊 Dashboard Phân tích ReplyMind</h2>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-xl p-5 shadow-lg">
            <p className="text-sm opacity-80">💬 Tổng hội thoại</p>
            <p className="text-3xl font-bold mt-1">{stats.totalConversations}</p>
          </div>
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white rounded-xl p-5 shadow-lg">
            <p className="text-sm opacity-80">🔥 Đang xử lý</p>
            <p className="text-3xl font-bold mt-1">{stats.openConversations}</p>
          </div>
          <div className="bg-gradient-to-br from-green-500 to-green-600 text-white rounded-xl p-5 shadow-lg">
            <p className="text-sm opacity-80">📨 Tổng tin nhắn</p>
            <p className="text-3xl font-bold mt-1">{stats.totalMessages}</p>
          </div>
          <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white rounded-xl p-5 shadow-lg">
            <p className="text-sm opacity-80">⭐ AI hữu ích</p>
            <p className="text-3xl font-bold mt-1">{stats.feedbackStats.helpfulRate}%</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Intent Distribution */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-800 mb-4">🏷️ Phân bố Ý định (Intent)</h3>
            <div className="space-y-3">
              {stats.intentDistribution.map((item) => (
                <div key={item.label}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-gray-700">{INTENT_NAMES[item.label] || item.label}</span>
                    <span className="text-sm font-medium text-gray-900">{item.count}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3">
                    <div className="bg-brand-500 h-3 rounded-full transition-all" style={{ width: `${(item.count / maxIntent) * 100}%` }}></div>
                  </div>
                </div>
              ))}
              {stats.intentDistribution.length === 0 && <p className="text-sm text-gray-400">Chưa có dữ liệu</p>}
            </div>
          </div>

          {/* Sentiment Distribution */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-800 mb-4">😊 Phân bố Cảm xúc (Sentiment)</h3>
            <div className="space-y-3">
              {stats.sentimentDistribution.map((item) => (
                <div key={item.label}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-gray-700">{item.label}</span>
                    <span className="text-sm font-medium text-gray-900">{item.count}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3">
                    <div className={`${SENTIMENT_COLORS[item.label] || "bg-gray-400"} h-3 rounded-full transition-all`} style={{ width: `${(item.count / maxSentiment) * 100}%` }}></div>
                  </div>
                </div>
              ))}
              {stats.sentimentDistribution.length === 0 && <p className="text-sm text-gray-400">Chưa có dữ liệu</p>}
            </div>
          </div>

          {/* Feedback */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 md:col-span-2">
            <h3 className="text-sm font-semibold text-gray-800 mb-4">📊 Đánh giá AI Co-pilot (F06)</h3>
            <div className="flex items-center gap-8">
              <div className="flex items-center gap-2">
                <span className="text-2xl">👍</span>
                <div>
                  <p className="text-2xl font-bold text-green-600">{stats.feedbackStats.helpful}</p>
                  <p className="text-xs text-gray-500">Hữu ích</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-2xl">👎</span>
                <div>
                  <p className="text-2xl font-bold text-red-600">{stats.feedbackStats.notHelpful}</p>
                  <p className="text-xs text-gray-500">Không hữu ích</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-2xl">📋</span>
                <div>
                  <p className="text-2xl font-bold text-gray-700">{stats.feedbackStats.total}</p>
                  <p className="text-xs text-gray-500">Tổng đánh giá</p>
                </div>
              </div>
              {stats.feedbackStats.total > 0 && (
                <div className="ml-auto">
                  <div className="w-32 bg-gray-200 rounded-full h-4">
                    <div className="bg-green-500 h-4 rounded-full" style={{ width: `${stats.feedbackStats.helpfulRate}%` }}></div>
                  </div>
                  <p className="text-xs text-gray-500 text-center mt-1">{stats.feedbackStats.helpfulRate}% hữu ích</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

