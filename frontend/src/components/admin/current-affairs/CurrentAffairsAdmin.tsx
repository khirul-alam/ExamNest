// frontend/src/components/admin/current-affairs/CurrentAffairsAdmin.tsx
"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Pencil, Trash2, Search } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { Field, inputClass, useFlash, FlashMessage } from "@/components/admin/shared/ui";
import { currentAffairsCategories } from "@/lib/current-affairs-data";
import { toBanglaNumber } from "@/lib/pricing";

type CARow = {
  _id: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  detail: string;
  date: string;
  source: string;
  important: boolean;
  status: string;
};

type EmptyForm = {
  category: string;
  title: string;
  summary: string;
  detail: string;
  date: string;
  source: string;
  important: boolean;
  status: string;
};

const emptyForm: EmptyForm = {
  category: "",
  title: "",
  summary: "",
  detail: "",
  date: "",
  source: "",
  important: false,
  status: "published",
};

export function CurrentAffairsAdmin() {
  const [items, setItems] = useState<CARow[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CARow | null>(null);
  const [form, setForm] = useState<EmptyForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const { flash, notify } = useFlash();

  const fetchItems = async () => {
    const res = await apiFetch<{ items: CARow[] }>("/api/admin/current-affairs");
    if (res.ok) setItems(res.data.items);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    void fetchItems();
  }, []);

  if (!ready)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  const startNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const startEdit = (item: CARow) => {
    setEditing(item);
    setForm({
      category: item.category,
      title: item.title,
      summary: item.summary,
      detail: item.detail,
      date: item.date,
      source: item.source,
      important: item.important,
      status: item.status,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const body = {
      ...form,
      category: form.category.trim(),
      title: form.title.trim(),
      summary: form.summary.trim(),
      detail: form.detail.trim(),
      date: form.date,
      source: form.source.trim(),
    };

    if (!body.category || !body.title || !body.date) {
      notify({ ok: false, message: "ক্যাটাগরি, শিরোনাম ও তারিখ আবশ্যক" });
      setSaving(false);
      return;
    }

    if (editing) {
      const res = await apiFetch(`/api/admin/current-affairs/${editing.slug}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "সংবাদ হালনাগাদ হয়েছে");
    } else {
      const res = await apiFetch("/api/admin/current-affairs", { method: "POST", body });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "সংবাদ যোগ হয়েছে");
    }

    setShowForm(false);
    setSaving(false);
    await fetchItems();
  };

  const handleDelete = async (item: CARow) => {
    if (!confirm(`"${item.title}" মুছতে চান?`)) return;
    const res = await apiFetch(`/api/admin/current-affairs/${item.slug}`, { method: "DELETE" });
    if (res.ok) {
      notify({ ok: true }, "সংবাদ মুছে ফেলা হয়েছে");
      await fetchItems();
    } else {
      notify(res);
    }
  };

  const term = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (term && !`${item.title} ${item.category} ${item.summary}`.toLowerCase().includes(term))
      return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">কারেন্ট অ্যাফেয়ার্স</h1>
          <p className="text-sm text-muted-foreground">{toBanglaNumber(items.length)}টি সংবাদ আছে</p>
        </div>
        <button
          onClick={startNew}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> নতুন সংবাদ
        </button>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="শিরোনাম, ক্যাটাগরি খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {items.length === 0 ? "কোনো সংবাদ নেই। নতুন সংবাদ যোগ করুন।" : "কোনো ফলাফল পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <article key={item._id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      {item.category}
                    </span>
                    {item.important && (
                      <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600">
                        🔥 গুরুত্বপূর্ণ
                      </span>
                    )}
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        item.status === "published"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {item.status === "published" ? "প্রকাশিত" : "Draft"}
                    </span>
                  </div>
                  <h2 className="truncate font-semibold">{item.title}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    তারিখ: {item.date} · সূত্র: {item.source || "—"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    onClick={() => startEdit(item)}
                    className="rounded border border-border p-1.5 hover:bg-muted"
                    aria-label="সম্পাদনা"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => handleDelete(item)}
                    className="rounded border border-red-200 p-1.5 text-red-500 hover:bg-red-50"
                    aria-label="মুছুন"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold">
              {editing ? "সংবাদ সম্পাদনা" : "নতুন সংবাদ যোগ করুন"}
            </h2>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="ক্যাটাগরি" htmlFor="ca-category">
                  <select
                    id="ca-category"
                    className={inputClass}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    <option value="">— বেছে নিন —</option>
                    {currentAffairsCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="অবস্থা" htmlFor="ca-status">
                  <select
                    id="ca-status"
                    className={inputClass}
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="published">প্রকাশিত</option>
                    <option value="draft">Draft</option>
                  </select>
                </Field>
              </div>

              <Field label="শিরোনাম" htmlFor="ca-title">
                <input
                  id="ca-title"
                  className={inputClass}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </Field>

              <Field label="সংক্ষিপ্ত বিবরণ (কার্ডে দেখা যায়)" htmlFor="ca-summary">
                <textarea
                  id="ca-summary"
                  rows={2}
                  className={inputClass}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                />
              </Field>

              <Field
                label="বিস্তারিত (অনুচ্ছেদ আলাদা করতে ফাঁকা লাইন দিন)"
                htmlFor="ca-detail"
              >
                <textarea
                  id="ca-detail"
                  rows={5}
                  className={inputClass}
                  value={form.detail}
                  onChange={(e) => setForm({ ...form, detail: e.target.value })}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="তারিখ (YYYY-MM-DD)" htmlFor="ca-date">
                  <input
                    id="ca-date"
                    type="date"
                    className={inputClass}
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </Field>
                <Field label="সূত্র" htmlFor="ca-source">
                  <input
                    id="ca-source"
                    className={inputClass}
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                  />
                </Field>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.important}
                  onChange={(e) => setForm({ ...form, important: e.target.checked })}
                  className="accent-[var(--primary)]"
                />
                পরীক্ষার জন্য গুরুত্বপূর্ণ চিহ্নিত
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
              >
                বাতিল
              </button>
              <button
                onClick={() => void handleSave()}
                disabled={saving}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {saving ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
