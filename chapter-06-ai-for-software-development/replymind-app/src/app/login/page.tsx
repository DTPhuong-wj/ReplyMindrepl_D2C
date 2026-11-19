"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Headphones } from "lucide-react";
import { apiJson } from "@/types/chat";

const demo = [
  { id: "admin", label: "Quản trị viên" },
  { id: "manager", label: "Trưởng nhóm" },
  { id: "agent", label: "Nhân viên" },
  { id: "customer", label: "Khách hàng" },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal, cache: "no-store" })
      .then((response) => { if (!controller.signal.aborted) setShowDemo(response.headers.get("X-ReplyMind-Demo") === "true"); })
      .catch(() => { if (!controller.signal.aborted) setShowDemo(false); });
    return () => controller.abort();
  }, []);

  async function login(body: { email: string; password: string } | { demo: typeof demo[number]["id"] }) {
    setBusy(true);
    setError("");
    try {
      const result = await apiJson<{ user: { role: string } }>("/api/auth/login", { method: "POST", body: JSON.stringify(body) });
      router.replace(result.user.role === "CUSTOMER" ? "/store" : "/admin");
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể đăng nhập."); setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void login({ email: String(fields.get("email") ?? ""), password: String(fields.get("password") ?? "") });
  }

  return <main className="grid min-h-screen place-items-center bg-[#F8FAFC] px-4 py-10">
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-7 flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-[#243766] text-white"><Headphones size={23} /></span>
        <div><p className="text-xs font-semibold text-slate-500">ReplyMind</p><h1 className="text-xl font-semibold tracking-tight">Đăng nhập</h1></div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium">Email<input name="email" type="email" autoComplete="username" required className="desk-input mt-1.5 w-full" /></label>
        <label className="block text-sm font-medium">Mật khẩu<input name="password" type="password" autoComplete="current-password" required className="desk-input mt-1.5 w-full" /></label>
        <button type="submit" disabled={busy} className="desk-primary min-h-10 w-full">{busy ? "Đang đăng nhập…" : "Đăng nhập"} <ArrowRight size={14} /></button>
      </form>
      {showDemo && <section className="mt-6 border-t border-slate-200 pt-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Đăng nhập nhanh · Demo</h2>
        <div className="grid grid-cols-2 gap-2">
          {demo.map((account) => <button type="button" key={account.id} disabled={busy} onClick={() => login({ demo: account.id })} className="desk-button">{account.label}</button>)}
        </div>
      </section>}
      <Link href="/store" className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-800 hover:underline">Mở cửa hàng Lumina <ArrowRight size={13} /></Link>
    </div>
  </main>;
}

