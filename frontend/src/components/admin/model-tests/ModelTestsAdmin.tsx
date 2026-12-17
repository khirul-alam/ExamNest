// frontend/src/components/admin/model-tests/ModelTestsAdmin.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Pencil, Trash2, Search } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { Field, inputClass, useFlash, FlashMessage } from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { difficultyLabels, difficulties } from "@/lib/admin/content-store";
import type { Difficulty } from "@/lib/admin/content-store";
import { toBanglaNumber } from "@/lib/pricing";

type MTRow = {
  _id: string;
  slug: string;
  title: string;
  description: string;
  questionMode: "manual" | "rule";
  questionIds: string[];
  rule: {
    subjectSlug: string;
    topicSlug: string;
    count: number;
    difficulty: "" | "easy" | "medium" | "hard";
  };
  durationMin: number;
  passPercent: number;
  isPremium: boolean;
  startsAt: string | null;
  endsAt: string | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  status: "draft" | "published";
};

type FormState = {
  title: string;
  description: string;
  questionMode: "manual" | "rule";
  questionIds: string[];
  rule: { subjectSlug: string; topicSlug: string; count: string; difficulty: Difficulty };
  durationMin: string;
  passPercent: string;
  isPremium: boolean;
  startsAt: string;
  endsAt: string;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  status: "draft" | "published";
};

const emptyForm: FormState = {
  title: "",
  description: "",
  questionMode: "manual",
  questionIds: [],
  rule: { subjectSlug: "", topicSlug: "", count: "", difficulty: "" },
  durationMin: "60",
  passPercent: "40",
  isPremium: false,
  startsAt: "",
  endsAt: "",
  shuffleQuestions: true,
  shuffleOptions: false,
  status: "draft",
};

// datetime-local ইনপুটের জন্য ISO ↔ লোকাল ফরম্যাট রূপান্তর
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ModelTestsAdmin() {
  const { state, ready: contentReady } = useAdminContent();
  const [items, setItems] = useState<MTRow[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<MTRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [mcqSearch, setMcqSearch] = useState("");
  const { flash, notify } = useFlash();

  const fetchItems = async () => {
    const res = await apiFetch<{ items: MTRow[] }>("/api/admin/model-tests");
    if (res.ok) setItems(res.data.items);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    void fetchItems();
  }, []);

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
  const topicName = (slug: string) => state.topics.find((t) => t.slug === slug)?.name ?? slug;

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

  const startEdit = (item: MTRow) => {
    setEditing(item);
    setForm({
      title: item.title,
      description: item.description,
      questionMode: item.questionMode,
      questionIds: item.questionIds,
      rule: {
        subjectSlug: item.rule.subjectSlug,
        topicSlug: item.rule.topicSlug,
        count: item.rule.count ? String(item.rule.count) : "",
        difficulty: item.rule.difficulty,
      },
      durationMin: String(item.durationMin),
      passPercent: String(item.passPercent),
      isPremium: item.isPremium,
      startsAt: toLocalInput(item.startsAt),
      endsAt: toLocalInput(item.endsAt),
      shuffleQuestions: item.shuffleQuestions,
      shuffleOptions: item.shuffleOptions,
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

  const buildBody = () => {
    const body = {
      title: form.title.trim(),
      description: form.description.trim(),
      questionMode: form.questionMode,
      questionIds: form.questionMode === "manual" ? form.questionIds : [],
      rule:
        form.questionMode === "rule"
          ? {
              subjectSlug: form.rule.subjectSlug,
              topicSlug: form.rule.topicSlug,
              count: Number(form.rule.count) || 0,
              difficulty: form.rule.difficulty,
            }
          : { subjectSlug: "", topicSlug: "", count: 0, difficulty: "" as Difficulty },
      durationMin: Number(form.durationMin) || 0,
      passPercent: Number(form.passPercent) || 0,
      isPremium: form.isPremium,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      shuffleQuestions: form.shuffleQuestions,
      shuffleOptions: form.shuffleOptions,
      status: form.status,
    };
    return body;
  };

  const handleSave = async () => {
    setSaving(true);
    const body = buildBody();

    if (!body.title || body.durationMin <= 0) {
      notify({ ok: false, message: "শিরোনাম ও সময় (মিনিট) আবশ্যক" });
      setSaving(false);
      return;
    }
    if (body.questionMode === "manual" && body.questionIds.length === 0) {
      notify({ ok: false, message: "ম্যানুয়াল পদ্ধতিতে অন্তত একটি প্রশ্ন বাছাই করুন" });
      setSaving(false);
      return;
    }
    if (body.questionMode === "rule" && (!body.rule.subjectSlug || body.rule.count <= 0)) {
      notify({ ok: false, message: "নিয়মভিত্তিক পদ্ধতিতে বিষয় ও প্রশ্নের সংখ্যা দিতে হবে" });
      setSaving(false);
      return;
    }

    if (editing) {
      const res = await apiFetch(`/api/admin/model-tests/${editing.slug}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "মডেল টেস্ট হালনাগাদ হয়েছে");
    } else {
      const res = await apiFetch("/api/admin/model-tests", { method: "POST", body });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "মডেল টেস্ট যোগ হয়েছে");
    }

    setShowForm(false);
    setSaving(false);
    await fetchItems();
  };

  const handleDelete = async (item: MTRow) => {
    if (!confirm(`"${item.title}" মুছতে চান?`)) return;
    const res = await apiFetch(`/api/admin/model-tests/${item.slug}`, { method: "DELETE" });
    if (res.ok) {
      notify({ ok: true }, "মডেল টেস্ট মুছে ফেলা হয়েছে");
      await fetchItems();
    } else {
      notify(res);
    }
  };

  const term = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (term && !`${item.title} ${item.description}`.toLowerCase().includes(term)) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">মডেল টেস্ট</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(items.length)}টি মডেল টেস্ট আছে
          </p>
        </div>
        <button
          onClick={startNew}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> নতুন মডেল টেস্ট
        </button>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="শিরোনাম, বিবরণ খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {items.length === 0
            ? "কোনো মডেল টেস্ট নেই। নতুন মডেল টেস্ট যোগ করুন।"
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
                      {item.questionMode === "manual" ? "ম্যানুয়াল" : "নিয়মভিত্তিক"}
                    </span>
                    {item.isPremium && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                        প্রিমিয়াম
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
                    {toBanglaNumber(item.durationMin)} মিনিট · পাস {toBanglaNumber(item.passPercent)}%
                    {item.questionMode === "manual"
                      ? ` · ${toBanglaNumber(item.questionIds.length)}টি প্রশ্ন`
                      : ` · ${subjectName(item.rule.subjectSlug)} ${
                          item.rule.topicSlug ? `> ${topicName(item.rule.topicSlug)}` : ""
                        }, ${toBanglaNumber(item.rule.count)}টি প্রশ্ন`}
                    {item.startsAt && ` · শুরু ${new Date(item.startsAt).toLocaleDateString("bn-BD")}`}
                    {item.endsAt && ` · শেষ ${new Date(item.endsAt).toLocaleDateString("bn-BD")}`}
                  </p>
                  {item.description && (
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  )}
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
              {editing ? "মডেল টেস্ট সম্পাদনা" : "নতুন মডেল টেস্ট যোগ করুন"}
            </h2>

            <div className="space-y-3">
              <Field label="শিরোনাম" htmlFor="mt-title">
                <input
                  id="mt-title"
                  className={inputClass}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </Field>

              <Field label="বিবরণ" htmlFor="mt-desc">
                <textarea
                  id="mt-desc"
                  rows={2}
                  className={inputClass}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="প্রশ্নের পদ্ধতি" htmlFor="mt-mode">
                  <select
                    id="mt-mode"
                    className={inputClass}
                    value={form.questionMode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        questionMode: e.target.value as "manual" | "rule",
                      })
                    }
                  >
                    <option value="manual">ম্যানুয়াল (নিজেরা প্রশ্ন বাছাই)</option>
                    <option value="rule">নিয়মভিত্তিক (বিষয়/সংখ্যা দিয়ে স্বয়ংক্রিয়)</option>
                  </select>
                </Field>
                <Field label="অবস্থা" htmlFor="mt-status">
                  <select
                    id="mt-status"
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

              {form.questionMode === "manual" ? (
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
                              {subjectName(m.primarySubjectSlug)} ·{" "}
                              {difficultyLabels[m.difficulty]}
                            </span>
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3">
                  <Field label="বিষয়" htmlFor="mt-subj">
                    <select
                      id="mt-subj"
                      className={inputClass}
                      value={form.rule.subjectSlug}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          rule: { ...form.rule, subjectSlug: e.target.value, topicSlug: "" },
                        })
                      }
                    >
                      <option value="">— বেছে নিন —</option>
                      {state.subjects
                        .filter((s) => s.active)
                        .map((s) => (
                          <option key={s.slug} value={s.slug}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field label="টপিক (ঐচ্ছিক)" htmlFor="mt-topic">
                    <select
                      id="mt-topic"
                      className={inputClass}
                      value={form.rule.topicSlug}
                      onChange={(e) =>
                        setForm({ ...form, rule: { ...form.rule, topicSlug: e.target.value } })
                      }
                    >
                      <option value="">সব টপিক</option>
                      {state.topics
                        .filter((t) => !t.deletedAt && t.status === "published")
                        .map((t) => (
                          <option key={t.slug} value={t.slug}>
                            {t.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field label="প্রশ্নের সংখ্যা" htmlFor="mt-count">
                    <input
                      id="mt-count"
                      type="number"
                      min={1}
                      className={inputClass}
                      value={form.rule.count}
                      onChange={(e) =>
                        setForm({ ...form, rule: { ...form.rule, count: e.target.value } })
                      }
                    />
                  </Field>
                  <Field label="কঠিনতম গ্রেড" htmlFor="mt-diff">
                    <select
                      id="mt-diff"
                      className={inputClass}
                      value={form.rule.difficulty}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          rule: { ...form.rule, difficulty: e.target.value as Difficulty },
                        })
                      }
                    >
                      {difficulties.map((d) => (
                        <option key={d} value={d}>
                          {difficultyLabels[d]}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Field label="সময় (মিনিট)" htmlFor="mt-dur">
                  <input
                    id="mt-dur"
                    type="number"
                    min={1}
                    className={inputClass}
                    value={form.durationMin}
                    onChange={(e) => setForm({ ...form, durationMin: e.target.value })}
                  />
                </Field>
                <Field label="পাস মার্ক (%)" htmlFor="mt-pass">
                  <input
                    id="mt-pass"
                    type="number"
                    min={0}
                    max={100}
                    className={inputClass}
                    value={form.passPercent}
                    onChange={(e) => setForm({ ...form, passPercent: e.target.value })}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="শুরুর সময় (ঐচ্ছিক)" htmlFor="mt-start">
                  <input
                    id="mt-start"
                    type="datetime-local"
                    className={inputClass}
                    value={form.startsAt}
                    onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                  />
                </Field>
                <Field label="শেষের সময় (ঐচ্ছিক)" htmlFor="mt-end">
                  <input
                    id="mt-end"
                    type="datetime-local"
                    className={inputClass}
                    value={form.endsAt}
                    onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                  />
                </Field>
              </div>

              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isPremium}
                    onChange={(e) => setForm({ ...form, isPremium: e.target.checked })}
                    className="accent-[var(--primary)]"
                  />
                  প্রিমিয়াম
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.shuffleQuestions}
                    onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })}
                    className="accent-[var(--primary)]"
                  />
                  প্রশ্ন এলোমেলো করুন
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.shuffleOptions}
                    onChange={(e) => setForm({ ...form, shuffleOptions: e.target.checked })}
                    className="accent-[var(--primary)]"
                  />
                  অপশন এলোমেলো করুন
                </label>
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
