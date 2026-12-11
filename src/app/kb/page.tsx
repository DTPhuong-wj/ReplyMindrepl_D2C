"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface KBArticle {
  id: string; category: string; title: string; content: string;
  keywords: string[] | null; isActive: boolean; createdAt: string;
}

const CATEGORIES = ["Đổi trả", "Vận chuyển", "Hoàn tiền", "Hủy đơn", "Sản phẩm", "Khác"];

export default function KBPage() {
  const router = useRouter();
  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [keywords, setKeywords] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/knowledge-base").then(async (response) => {
      if (response.status === 401) { router.replace("/login"); return; }
      if (!response.ok) throw new Error("Không tải được cơ sở tri thức.");
      setArticles(await response.json());
    }).catch(() => setError("Không tải được cơ sở tri thức."))
      .finally(() => setLoading(false));
  }, [router]);

  function resetForm() {
    setEditingId(null);
    setCategory(CATEGORIES[0]);
    setTitle("");
    setContent("");
    setKeywords("");
    setShowForm(false);
  }

  function startEdit(article: KBArticle) {
    setEditingId(article.id);
    setCategory(article.category);
    setTitle(article.title);
    setContent(article.content);
    setKeywords(Array.isArray(article.keywords) ? article.keywords.join(", ") : "");
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);

    const payload = {
      id: editingId ?? undefined,
      category,
      title: title.trim(),
      content: content.trim(),
      keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean),
    };

    try {
    setError("");
    const res = await fetch("/api/knowledge-base", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const saved = await res.json();

    if (res.ok) {
      if (editingId) {
        setArticles((prev) => prev.map((a) => (a.id === editingId ? saved : a)));
      } else {
        setArticles((prev) => [saved, ...prev]);
      }
      resetForm();
    } else { setError("Không lưu được bài viết."); }
    } catch { setError("Không lưu được bài viết."); }
    finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Bạn có chắc chắn muốn xóa bài viết này khỏi Cơ sở Tri thức?")) return;
    try {
    const res = await fetch(`/api/knowledge-base?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setArticles((prev) => prev.filter((a) => a.id !== id));
    } else { setError("Không xóa được bài viết."); }
    } catch { setError("Không xóa được bài viết."); }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="h-14 bg-white border-b border-gray-200 flex items-center px-6 gap-4">
        <h1 className="text-lg font-bold text-brand-700">🤖 ReplyMind</h1>
        <button onClick={() => router.push("/admin")} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">← Tickets</button>
        <span className="px-3 py-1.5 text-sm font-medium text-brand-700 bg-brand-50 rounded-lg">Tri thức</span>
        <button onClick={() => router.push("/dashboard")} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Dashboard</button>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-6">
        {error && <div role="alert" className="mb-4 text-red-700">{error} <button className="underline" onClick={() => window.location.reload()}>Tải lại</button></div>}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">📚 Cơ sở Tri thức</h2>
          <button
            onClick={() => (showForm ? resetForm() : setShowForm(true))}
            className="btn-primary"
          >
            {showForm ? "✕ Đóng" : "➕ Thêm bài viết"}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSave} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 space-y-4">
            <h3 className="text-base font-semibold text-gray-800">
              {editingId ? "✏️ Chỉnh sửa bài viết" : "➕ Thêm bài viết mới"}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Danh mục</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tiêu đề *</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" required />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nội dung *</label>
              <textarea value={content} onChange={(e) => setContent(e.target.value)} className="input-field min-h-[120px]" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Từ khóa (phân cách bằng dấu phẩy)</label>
              <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} className="input-field" placeholder="đổi trả, kích ứng, 7 ngày" />
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? "Đang lưu..." : editingId ? "💾 Cập nhật" : "💾 Lưu bài viết"}
              </button>
              <button type="button" onClick={resetForm} className="btn-secondary">Hủy</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {articles.map((article) => (
            <div key={article.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="px-2 py-0.5 bg-brand-100 text-brand-700 text-xs font-medium rounded-full">{article.category}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">{new Date(article.createdAt).toLocaleDateString("vi-VN")}</span>
                  <button onClick={() => startEdit(article)} className="text-xs text-brand-600 hover:underline">Sửa</button>
                  <button onClick={() => handleDelete(article.id)} className="text-xs text-red-600 hover:underline">Xóa</button>
                </div>
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">{article.title}</h3>
              <p className="text-sm text-gray-600 line-clamp-3 mb-3 whitespace-pre-line">{article.content}</p>
              {Array.isArray(article.keywords) && article.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {article.keywords.map((kw, i) => (
                    <span key={i} className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{kw}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        {!loading && !error && articles.length === 0 && <p className="text-center text-gray-400 mt-10">Chưa có bài viết nào</p>}
      </div>
    </div>
  );
}
