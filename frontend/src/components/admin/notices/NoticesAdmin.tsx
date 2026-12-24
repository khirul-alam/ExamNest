// frontend/src/components/admin/notices/NoticesAdmin.tsx
"use client";

// ঘোষণা পেজ: স্ক্রলিং নোটিশ, ব্যানার ও বিজ্ঞাপনের CRUD —
// ধরন/সক্রিয় ফিল্টার, নতুন ঘোষণা যোগ, সম্পাদনা ও মুছুন
import { useCallback, useEffect, useState } from "react";
import { Loader2, Megaphone, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import {
  Field,
  FlashMessage,
  inputClass,
  useFlash,
} from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits } from "@/lib/format";
import { formatDateTime } from "@/components/admin/shared/ui";

// --- API-র ধরন (backend notices.model.ts-এর সাথে মিল) ---
type NoticeType = "scrolling_notice" | "banner" | "ad";

type NoticeRow = {
  _id: string;
  type: NoticeType;
  title: string;
  content: string;
  linkUrl: string;
  active: boolean;
  createdAt: string;
};

const TYPE_LABELS: Record<NoticeType, string> = {
  scrolling_notice: "স্ক্রলিং নোটিশ",
  banner: "ব্যানার",
  ad: "বিজ্ঞাপন",
};

type FormState = {
  type: NoticeType;
  title: string;
  content: string;
  linkUrl: string;
  active: boolean;
};

const emptyForm: FormState = {
  type: "scrolling_notice",
  title: "",
  content: "",
  linkUrl: "",
  active: true,
};

export function NoticesAdmin() {
  const { ready: contentReady } = useAdminContent();
  const { flash, notify } = useFlash();

  const [notices, setNotices] = useState<NoticeRow[]>([]);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [activeFilter, setActiveFilter] = useState<string>("all");

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<NoticeRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchNotices = useCallback(async () => {
    const res = await apiFetch<{ items: NoticeRow[] }>("/api/admin/notices");
    if (res.ok) {
      setNotices(res.data.items);
      setLoadError("");
    } else {
      setLoadError(res.message);
    }
  }, []);

  useEffect(() => {
    if (!contentReady) return;
    void fetchNotices();
  }, [contentReady, fetchNotices]);

  if (!contentReady) {
    return (
      <div className="flex flex-1 justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const startNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const startEdit = (notice: NoticeRow) => {
    setEditing(notice);
    setForm({
      type: notice.type,
      title: notice.title,
      content: notice.content,
      linkUrl: notice.linkUrl,
      active: notice.active,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const body: Record<string, unknown> = {
      type: form.type,
      title: form.title.trim(),
      content: form.content.trim(),
      linkUrl: form.linkUrl.trim(),
      active: form.active,
    };

    if (!form.content.trim()) {
      notify({ ok: false, message: "ঘোষণার লেখা দিতে হবে" });
      setSaving(false);
      return;
    }

    if (editing) {
      const res = await apiFetch(`/api/admin/notices/${editing._id}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "ঘোষণা হালনাগাদ হয়েছে");
    } else {
      const res = await apiFetch("/api/admin/notices", { method: "POST", body });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "ঘোষণা যোগ হয়েছে");
    }

    setShowForm(false);
    setSaving(false);
    await fetchNotices();
  };

  const handleDelete = async (notice: NoticeRow) => {
    const label = notice.title || notice.content.slice(0, 40);
    const confirmed = confirm(`"${label}" ঘোষণাটি মুছতে চান?`);
    if (!confirmed) return;
    const res = await apiFetch(`/api/admin/notices/${notice._id}`, { method: "DELETE" });
    if (res.ok) {
      notify({ ok: true }, "ঘোষণা মুছে ফেলা হয়েছে");
      await fetchNotices();
    } else {
      notify(res);
    }
  };

  const term = search.trim().toLowerCase();
  const filtered = notices.filter((notice) => {
    if (typeFilter !== "all" && notice.type !== typeFilter) return false;
    if (activeFilter === "active" && !notice.active) return false;
    if (activeFilter === "inactive" && notice.active) return false;
    if (term && !`${notice.title} ${notice.content}`.toLowerCase().includes(term))
      return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">ঘোষণা</h1>
          <p className="text-sm text-muted-foreground">
            নোটিশ বার, ব্যানার ও বিজ্ঞাপন — মোট {toBanglaDigits(notices.length)}টি ঘোষণা
          </p>
        </div>
        <button
          onClick={startNew}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> নতুন ঘোষণা
        </button>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      {/* সার্চ ও ফিল্টার */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="শিরোনাম বা লেখা খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className={inputClass}
          style={{ width: "auto" }}
        >
          <option value="all">সব ধরন</option>
          <option value="scrolling_notice">স্ক্রলিং নোটিশ</option>
          <option value="banner">ব্যানার</option>
          <option value="ad">বিজ্ঞাপন</option>
        </select>
        <select
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
          className={inputClass}
          style={{ width: "auto" }}
        >
          <option value="all">সব অবস্থা</option>
          <option value="active">সক্রিয়</option>
          <option value="inactive">নিষ্ক্রিয়</option>
        </select>
      </div>

      {/* তালিকা */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {notices.length === 0
            ? "কোনো ঘোষণা নেই। নতুন ঘোষণা যোগ করুন।"
            : "কোনো ফলাফল পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-medium">ঘোষণা</th>
                <th className="px-3 py-3 font-medium">ধরন</th>
                <th className="px-3 py-3 font-medium">লিংক</th>
                <th className="px-3 py-3 font-medium">অবস্থা</th>
                <th className="px-3 py-3 font-medium">তৈরি</th>
                <th className="px-4 py-3 text-right font-medium">কাজ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((notice) => (
                <tr key={notice._id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    {notice.title && <div className="font-medium">{notice.title}</div>}
                    <div className="mt-0.5 max-w-md truncate text-xs text-muted-foreground">
                      {notice.content}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium">
                      <Megaphone size={11} /> {TYPE_LABELS[notice.type]}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs text-muted-foreground">
                    {notice.linkUrl ? notice.linkUrl : "—"}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        notice.active
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {notice.active ? "সক্রিয়" : "নিষ্ক্রিয়"}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs text-muted-foreground">
                    {formatDateTime(new Date(notice.createdAt).getTime())}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => startEdit(notice)}
                        className="rounded border border-border p-1.5 hover:bg-muted"
                        aria-label="সম্পাদনা"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => void handleDelete(notice)}
                        className="rounded border border-red-200 p-1.5 text-red-500 hover:bg-red-50"
                        aria-label="মুছুন"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* নতুন / সম্পাদনা ফর্ম */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold">
              {editing ? "ঘোষণা সম্পাদনা" : "নতুন ঘোষণা যোগ করুন"}
            </h2>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="ঘোষণার ধরন" htmlFor="type">
                  <select
                    id="type"
                    className={inputClass}
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as NoticeType })}
                  >
                    <option value="scrolling_notice">স্ক্রলিং নোটিশ</option>
                    <option value="banner">ব্যানার</option>
                    <option value="ad">বিজ্ঞাপন</option>
                  </select>
                </Field>
                <Field label="অবস্থা" htmlFor="active">
                  <select
                    id="active"
                    className={inputClass}
                    value={form.active ? "true" : "false"}
                    onChange={(e) => setForm({ ...form, active: e.target.value === "true" })}
                  >
                    <option value="true">সক্রিয়</option>
                    <option value="false">নিষ্ক্রিয়</option>
                  </select>
                </Field>
              </div>

              <Field label="শিরোনাম (ব্যানার/বিজ্ঞাপনের জন্য)" htmlFor="title">
                <input
                  id="title"
                  className={inputClass}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </Field>

              <Field label="লেখা / বিবরণ" htmlFor="content">
                <textarea
                  id="content"
                  rows={3}
                  className={inputClass}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                />
              </Field>

              <Field label="লিংক URL (ক্লিক করলে যেখানে যাবে)" htmlFor="linkUrl">
                <input
                  id="linkUrl"
                  type="url"
                  className={inputClass}
                  value={form.linkUrl}
                  onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
                />
              </Field>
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
