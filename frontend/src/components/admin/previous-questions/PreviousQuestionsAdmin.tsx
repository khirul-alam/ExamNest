// frontend/src/components/admin/previous-questions/PreviousQuestionsAdmin.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Pencil, Trash2, Search } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { Field, inputClass, useFlash, FlashMessage } from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { examTypes } from "@/lib/previous-questions-data";
import { toBanglaNumber } from "@/lib/pricing";

type PyqRow = {
  _id: string;
  slug: string;
  name: string;
  organization: string;
  post: string;
  year: number;
  kind: string;
  questionIds: string[];
  status: "draft" | "published";
};

type FormState = {
  name: string;
  organization: string;
  post: string;
  year: string;
  kind: string;
  questionIds: string[];
  status: "draft" | "published";
};

const emptyForm: FormState = {
  name: "",
  organization: "",
  post: "",
  year: String(new Date().getFullYear()),
  kind: "MCQ পরীক্ষা",
  questionIds: [],
  status: "draft",
};

export function PreviousQuestionsAdmin() {
  const { state, ready: contentReady } = useAdminContent();
  const [items, setItems] = useState<PyqRow[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PyqRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState("");
  const [mcqSearch, setMcqSearch] = useState("");
  const { flash, notify } = useFlash();

  const fetchItems = async () => {
    const res = await apiFetch<{ items: PyqRow[] }>("/api/admin/previous-questions");
    if (res.ok) setItems(res.data.items);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    void fetchItems();
  }, []);

  // ব্যবহৃত প্রতিষ্ঠানের তালিকা (datalist-এর জন্য)
  const organizations = useMemo(() => {
    const set = new Set<string>([...examTypes, ...items.map((i) => i.organization)]);
    return Array.from(set);
  }, [items]);

  // MCQ সার্চ ফিল্টার
  const filteredMcqs = useMemo(() => {
    const term = mcqSearch.trim().toLowerCase();
    const base = state.mcqs.filter((m) => !m.deletedAt && m.status !== "closed");
    if (!term) return base;
    return base.filter(
      (m) =>
        m.text.toLowerCase().includes(term) ||
        m.primarySubjectSlug.toLowerCase().includes(term) ||
        m.topicSlugs.some((s) => s.toLowerCase().includes(term)),
    );
  }, [state.mcqs, mcqSearch]);

  const subjectName = (slug: string) => state.subjects.find((s) => s.slug === slug)?.name ?? slug;

  if (!ready || !contentReady)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  const startNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setMcqSearch("");
    setShowForm(true);
  };

  const startEdit = (item: PyqRow) => {
    setEditing(item);
    setForm({
      name: item.name,
      organization: item.organization,
      post: item.post,
      year: String(item.year),
      kind: item.kind,
      questionIds: item.questionIds,
      status: item.status,
    });
    setMcqSearch("");
    setShowForm(true);
  };

  const toggleMcq = (id: string) => {
    setForm((f) => ({
      ...f,
      questionIds: f.questionIds.includes(id)
        ? f.questionIds.filter((x) => x !== id)
        : [...f.questionIds, id],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    const year = Number(form.year);
    const body = {
      name: form.name.trim(),
      organization: form.organization.trim(),
      post: form.post.trim(),
      year,
      kind: form.kind.trim(),
      questionIds: form.questionIds,
      status: form.status,
    };

    if (!body.name || !body.organization || !Number.isFinite(year) || year < 1980 || year > 2100) {
      notify({ ok: false, message: "নাম, প্রতিষ্ঠান ও সঠিক সাল (১৯৮০–২১০০) দিতে হবে" });
      setSaving(false);
      return;
    }

    if (editing) {
      const res = await apiFetch(`/api/admin/previous-questions/${editing.slug}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "বিগত পরীক্ষাটি হালনাগাদ হয়েছে");
    } else {
      const res = await apiFetch("/api/admin/previous-questions", { method: "POST", body });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "বিগত পরীক্ষাটি যোগ হয়েছে");
    }

    setShowForm(false);
    setSaving(false);
    await fetchItems();
  };

  const handleDelete = async (item: PyqRow) => {
    if (!confirm(`"${item.name}" মুছতে চান?`)) return;
    const res = await apiFetch(`/api/admin/previous-questions/${item.slug}`, { method: "DELETE" });
    if (res.ok) {
      notify({ ok: true }, "বিগত পরীক্ষাটি মুছে ফেলা হয়েছে");
      await fetchItems();
    } else {
      notify(res);
    }
  };

  const term = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (orgFilter && item.organization !== orgFilter) return false;
    if (term && !`${item.name} ${item.post} ${item.year}`.toLowerCase().includes(term))
      return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">বিগত প্রশ্ন</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(items.length)}টি বিগত পরীক্ষা আছে
          </p>
        </div>
        <button
          onClick={startNew}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> নতুন বিগত পরীক্ষা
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
            placeholder="নাম, পদ, সাল খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={orgFilter}
          onChange={(e) => setOrgFilter(e.target.value)}
          className={`${inputClass} w-44`}
        >
          <option value="">সব প্রতিষ্ঠান</option>
          {organizations.map((org) => (
            <option key={org} value={org}>
              {org}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {items.length === 0
            ? "কোনো বিগত পরীক্ষা নেই। নতুন বিগত পরীক্ষা যোগ করুন।"
            : "কোনো ফলাফল পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <article key={item._id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      {item.organization}
                    </span>
                    {item.post && (
                      <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                        {item.post}
                      </span>
                    )}
                    <span className="rounded bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-700">
                      {toBanglaNumber(item.year)}
                    </span>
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
                  <h2 className="truncate font-semibold">{item.name}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.kind} · {toBanglaNumber(item.questionIds.length)}টি প্রশ্ন যুক্ত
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
              {editing ? "বিগত পরীক্ষা সম্পাদনা" : "নতুন বিগত পরীক্ষা যোগ করুন"}
            </h2>

            <div className="space-y-3">
              <Field label="পরীক্ষার নাম" htmlFor="pyq-name">
                <input
                  id="pyq-name"
                  className={inputClass}
                  placeholder="যেমন: BCS প্রিলিমিনারি ২০২৫ — প্রশাসন ক্যাডার"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="প্রতিষ্ঠান" htmlFor="pyq-org">
                  <input
                    id="pyq-org"
                    list="pyq-organizations"
                    className={inputClass}
                    value={form.organization}
                    onChange={(e) => setForm({ ...form, organization: e.target.value })}
                  />
                  <datalist id="pyq-organizations">
                    {organizations.map((org) => (
                      <option key={org} value={org} />
                    ))}
                  </datalist>
                </Field>
                <Field label="পদ (ঐচ্ছিক)" htmlFor="pyq-post">
                  <input
                    id="pyq-post"
                    className={inputClass}
                    value={form.post}
                    onChange={(e) => setForm({ ...form, post: e.target.value })}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="সাল" htmlFor="pyq-year">
                  <input
                    id="pyq-year"
                    type="number"
                    min={1980}
                    max={2100}
                    className={inputClass}
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                  />
                </Field>
                <Field label="ধরন" htmlFor="pyq-kind">
                  <input
                    id="pyq-kind"
                    className={inputClass}
                    value={form.kind}
                    onChange={(e) => setForm({ ...form, kind: e.target.value })}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <Field label="অবস্থা" htmlFor="pyq-status">
                  <select
                    id="pyq-status"
                    className={inputClass}
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as "draft" | "published" })
                    }
                  >
                    <option value="draft">Draft</option>
                    <option value="published">প্রকাশিত</option>
                  </select>
                </Field>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium">
                  প্রশ্ন বাছাই করুন ({toBanglaNumber(form.questionIds.length)}টি নির্বাচিত)
                </p>
                <input
                  type="search"
                  value={mcqSearch}
                  onChange={(e) => setMcqSearch(e.target.value)}
                  placeholder="প্রশ্ন খুঁজুন (বিষয়, টপিকও)... "
                  className={`${inputClass} mb-2`}
                />
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
                  {filteredMcqs.length === 0 ? (
                    <p className="px-2 py-3 text-center text-xs text-muted-foreground">
                      কোনো প্রশ্ন পাওয়া যায়নি
                    </p>
                  ) : (
                    filteredMcqs.map((m) => (
                      <label
                        key={m.id}
                        className="flex cursor-pointer items-start gap-2 rounded-md p-2 text-sm hover:bg-muted"
                      >
                        <input
                          type="checkbox"
                          checked={form.questionIds.includes(m.id)}
                          onChange={() => toggleMcq(m.id)}
                          className="mt-0.5 accent-[var(--primary)]"
                        />
                        <span className="min-w-0">
                          <span className="line-clamp-2">{m.text}</span>
                          <span className="text-xs text-muted-foreground">
                            {subjectName(m.primarySubjectSlug)}
                          </span>
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </div>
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
