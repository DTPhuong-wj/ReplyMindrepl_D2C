"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const DEMO_ACCOUNTS = [
  { label: "🛡️ Admin", email: "admin@lumina.vn", password: "demo123", desc: "Quản trị viên hệ thống", color: "from-red-500 to-red-600" },
  { label: "👔 Manager", email: "manager@lumina.vn", password: "demo123", desc: "Trưởng nhóm CSKH", color: "from-amber-500 to-amber-600" },
  { label: "💬 Agent", email: "agent@lumina.vn", password: "demo123", desc: "Nhân viên hỗ trợ", color: "from-green-500 to-green-600" },
  { label: "🛒 Khách hàng", email: "customer@lumina.vn", password: "demo123", desc: "Khách hàng demo", color: "from-purple-500 to-purple-600" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại");
        setLoading(false);
        return;
      }

      const role = data.user?.role;
      if (role === "CUSTOMER") {
        router.push("/customer");
      } else {
        router.push("/workspace");
      }
    } catch {
      setError("Lỗi kết nối server");
      setLoading(false);
    }
  }

  function handleDemoLogin(account: (typeof DEMO_ACCOUNTS)[0]) {
    setEmail(account.email);
    setPassword(account.password);
    setError("");
    setLoading(true);

    fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: account.email, password: account.password }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          const role = data.user?.role;
          router.push(role === "CUSTOMER" ? "/customer" : "/workspace");
        } else {
          setError(data.error || "Đăng nhập thất bại");
          setLoading(false);
        }
      })
      .catch(() => {
        setError("Lỗi kết nối server");
        setLoading(false);
      });
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">🤖 ReplyMind</h1>
          <p className="text-brand-200 text-lg">AI Co-pilot Chăm Sóc Khách Hàng</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-semibold text-gray-800 mb-6 text-center">Đăng nhập</h2>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="your@email.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="••••••"
                required
              />
            </div>
            <button type="submit" disabled={loading} className="w-full btn-primary py-3 text-lg">
              {loading ? "Đang đăng nhập..." : "Đăng nhập"}
            </button>
          </form>

          {/* Demo Accounts */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-500 text-center mb-4">⚡ Đăng nhập nhanh với tài khoản Demo</p>
            <div className="grid grid-cols-2 gap-3">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  onClick={() => handleDemoLogin(account)}
                  disabled={loading}
                  className={`bg-gradient-to-r ${account.color} text-white rounded-xl p-3 text-left hover:shadow-lg transition-all duration-200 hover:scale-[1.02] disabled:opacity-50`}
                >
                  <div className="text-sm font-bold">{account.label}</div>
                  <div className="text-xs opacity-90 mt-1">{account.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-center text-brand-200 text-xs mt-6">Chương 6: AI for Software Development • ReplyMind v1.0</p>
      </div>
    </div>
  );
}

