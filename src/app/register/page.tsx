"use client";

/** Public registration for customer accounts. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Headphones } from "lucide-react";
import { apiJson } from "@/types/chat";

export default function RegisterPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get("password") ?? "");
    if (password !== fields.get("confirmPassword")) { setError("Mật khẩu xác nhận không khớp."); return; }
    setBusy(true); setError("");
    try {
      const phone = String(fields.get("phone") ?? "").trim();
      await apiJson("/api/auth/register", { method: "POST", body: JSON.stringify({ fullName: String(fields.get("fullName") ?? ""), email: String(fields.get("email") ?? ""), password, ...(phone ? { phone } : {}) }) });
      router.replace("/store");
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể đăng ký."); setBusy(false); }
  }
  return <main className="grid min-h-screen place-items-center bg-[#F8FAFC] px-4 py-10"><div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
    <div className="mb-7 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-[#243766] text-white"><Headphones size={23} /></span><div><p className="text-xs font-semibold text-slate-500">ReplyMind</p><h1 className="text-xl font-semibold">Tạo tài khoản</h1></div></div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-medium">Họ và tên<input name="fullName" autoComplete="name" required minLength={2} maxLength={100} className="desk-input mt-1.5 w-full" /></label>
      <label className="block text-sm font-medium">Email<input name="email" type="email" autoComplete="email" required maxLength={150} className="desk-input mt-1.5 w-full" /></label>
      <label className="block text-sm font-medium">Số điện thoại <span className="text-slate-400">(không bắt buộc)</span><input name="phone" type="tel" autoComplete="tel" pattern="\+?[0-9]{8,15}" className="desk-input mt-1.5 w-full" /></label>
      <label className="block text-sm font-medium">Mật khẩu<input name="password" type="password" autoComplete="new-password" required minLength={12} className="desk-input mt-1.5 w-full" /><span className="mt-1 block text-xs text-slate-500">Ít nhất 12 ký tự, tối đa 72 byte.</span></label>
      <label className="block text-sm font-medium">Xác nhận mật khẩu<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} className="desk-input mt-1.5 w-full" /></label>
      <button type="submit" disabled={busy} className="desk-primary min-h-10 w-full">{busy ? "Đang tạo tài khoản…" : "Đăng ký"}<ArrowRight size={14} /></button>
    </form><p className="mt-5 text-sm text-slate-600">Đã có tài khoản? <Link href="/login" className="font-semibold text-indigo-800 underline">Đăng nhập</Link></p>
  </div></main>;
}
