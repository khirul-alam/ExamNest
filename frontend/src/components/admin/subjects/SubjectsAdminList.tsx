// frontend/src/components/admin/subjects/SubjectsAdminList.tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { Field, FlashMessage, inputClass, useFlash, Modal } from "@/components/admin/shared/ui";
import { getSubjectAdminStats } from "@/lib/admin/content-stats";
import { toBanglaNumber } from "@/lib/pricing";

// ইংরেজি নাম থেকে স্লাগের প্রস্তাব (যেমন "General Knowledge" → "general-knowledge")
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function SubjectsAdminList() {
  const content = useAdminContent();
  const { flash, notify } = useFlash();
  const router = useRouter();

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", nameEn: "", slug: "" });
  const [slugTouched, setSlugTouched] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // নতুন অধ্যায়: নাম + একাধিক বিষয়ে যুক্ত করার অপশন
  const [chapterCreating, setChapterCreating] = useState(false);
  const [chapterName, setChapterName] = useState("");
  const [chapterSubjects, setChapterSubjects] = useState<Set<string>>(new Set());
  const [addingChapter, setAddingChapter] = useState(false);

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const { state } = content;
  const subjects = [...state.subjects].sort((a, b) => a.order - b.order);

  const handleDeleteSubject = (slug: string) => {
    setDeleteConfirm(slug);
  };

  const handleDeleteConfirmed = async (slug: string) => {
    setDeleteConfirm(null);
    const outcome = await content.deleteSubject(slug);
    notify(outcome, "বিষয় মুছে ফেলা হয়েছে");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await content.createSubject(form);
    if (outcome.ok && outcome.slug) {
      router.push(`/admin/subjects/${outcome.slug}`);
      return;
    }
    notify(outcome);
  };

  const toggleChapterSubject = (slug: string) => {
    setChapterSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const toggleAllChapterSubjects = () => {
    setChapterSubjects((prev) =>
      prev.size === subjects.length ? new Set() : new Set(subjects.map((s) => s.slug)),
    );
  };

  const handleCreateChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = chapterName.trim();
    if (!name || chapterSubjects.size === 0) return;
    setAddingChapter(true);
    const targets = [...chapterSubjects];
    let okCount = 0;
    let firstError = "";
    for (const subjectSlug of targets) {
      const outcome = await content.addChapter(subjectSlug, name);
      if (outcome.ok) okCount += 1;
      else if (!firstError) firstError = outcome.message;
    }
    setAddingChapter(false);
    if (okCount > 0) {
      setChapterCreating(false);
      setChapterName("");
      setChapterSubjects(new Set());
      notify({ ok: true }, `${toBanglaNumber(okCount)}টি বিষয়ে অধ্যায় যোগ হয়েছে`);
    } else {
      notify({ ok: false, message: firstError });
    }
  };

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">বিষয় ও অধ্যায়</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(subjects.length)}টি বিষয়। বিষয়ে ঢুকে অধ্যায় সাজান ও টপিক যুক্ত করুন।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setChapterCreating((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary/10"
          >
            <Plus size={15} /> নতুন অধ্যায়
          </button>
          <button
            onClick={() => setCreating((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus size={15} /> নতুন বিষয়
          </button>
        </div>
      </div>

      <FlashMessage flash={flash} />

      {creating && (
        <form
          onSubmit={handleCreate}
          className="mb-5 grid gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-3"
        >
          <Field label="বাংলা নাম" htmlFor="subject-name">
            <input
              id="subject-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className={inputClass}
              placeholder="যেমন: সাধারণ জ্ঞান"
            />
          </Field>
          <Field label="ইংরেজি নাম (ঐচ্ছিক)" htmlFor="subject-name-en">
            <input
              id="subject-name-en"
              value={form.nameEn}
              onChange={(e) => {
                const nameEn = e.target.value;
                setForm((f) => ({ ...f, nameEn, slug: slugTouched ? f.slug : slugify(nameEn) }));
              }}
              className={inputClass}
              placeholder="General Knowledge"
            />
          </Field>
          <Field
            label="স্লাগ (URL-এর জন্য)"
            htmlFor="subject-slug"
            hint="ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন"
          >
            <input
              id="subject-slug"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setForm((f) => ({ ...f, slug: e.target.value }));
              }}
              className={`${inputClass} font-mono`}
              placeholder="general-knowledge"
            />
          </Field>
          <div className="flex items-center gap-2 md:col-span-3">
            <button
              type="submit"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              তৈরি করুন
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
            >
              বাতিল
            </button>
          </div>
        </form>
      )}

      {chapterCreating && (
        <form
          onSubmit={handleCreateChapter}
          className="mb-5 rounded-xl border border-border bg-card p-4"
        >
          <div className="grid gap-3">
            <Field label="অধ্যায়ের নাম / শিরোনাম" htmlFor="chapter-name">
              <input
                id="chapter-name"
                value={chapterName}
                onChange={(e) => setChapterName(e.target.value)}
                className={inputClass}
                placeholder="যেমন: অধ্যায় ১"
                required
              />
            </Field>

            <Field
              label="যে বিষয়ে যুক্ত হবে (একাধিক বেছে নিতে পারেন)"
              hint="নিচে সকল বিষয় দেখানো হয়েছে; একাধিক চেক করে একবারে সবখানে যোগ করুন"
            >
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-3">
                {subjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">কোনো বিষয় নেই। আগে একটি বিষয় তৈরি করুন।</p>
                ) : (
                  <>
                    <label className="flex cursor-pointer items-center gap-2 py-1 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={chapterSubjects.size === subjects.length && subjects.length > 0}
                        onChange={toggleAllChapterSubjects}
                        className="h-4 w-4 accent-primary"
                      />
                      সকল বিষয় ({toBanglaNumber(subjects.length)})
                    </label>
                    <div className="border-t border-border" />
                    {subjects.map((subject) => (
                      <label
                        key={subject.slug}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                      >
                        <input
                          type="checkbox"
                          checked={chapterSubjects.has(subject.slug)}
                          onChange={() => toggleChapterSubject(subject.slug)}
                          className="h-4 w-4 accent-primary"
                        />
                        <span className="flex items-center gap-2">
                          <span className="text-base">{subject.icon}</span>
                          <span>{subject.name}</span>
                        </span>
                      </label>
                    ))}
                  </>
                )}
              </div>
            </Field>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="submit"
              disabled={addingChapter || !chapterName.trim() || chapterSubjects.size === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {addingChapter ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              {addingChapter
                ? "যোগ হচ্ছে…"
                : `${toBanglaNumber(chapterSubjects.size)}টি বিষয়ে যোগ করুন`}
            </button>
            <button
              type="button"
              onClick={() => setChapterCreating(false)}
              disabled={addingChapter}
              className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted disabled:opacity-50"
            >
              বাতিল
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-3 font-medium">ক্রম</th>
              <th className="px-3 py-3 font-medium">বিষয়</th>
              <th className="px-3 py-3 font-medium">অ্যাক্সেস</th>
              <th className="px-3 py-3 font-medium">অবস্থা</th>
              <th className="px-3 py-3 text-center font-medium">অধ্যায়</th>
              <th className="px-3 py-3 text-center font-medium">টপিক (যুক্ত)</th>
              <th className="px-3 py-3 text-center font-medium">শিক্ষার্থী দেখে</th>
              <th className="px-4 py-3 text-right font-medium">কাজ</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((subject, index) => {
              const stats = getSubjectAdminStats(state, subject.slug);
              return (
                <tr key={subject.slug} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1">
                      <span className="w-5 font-mono text-xs text-muted-foreground">
                        {toBanglaNumber(index + 1)}
                      </span>
                      <button
                        onClick={() => notify(content.moveSubject(subject.slug, -1))}
                        disabled={index === 0}
                        aria-label="ওপরে সরান"
                        className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        onClick={() => notify(content.moveSubject(subject.slug, 1))}
                        disabled={index === subjects.length - 1}
                        aria-label="নিচে সরান"
                        className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                      >
                        <ArrowDown size={14} />
                      </button>
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      href={`/admin/subjects/${subject.slug}`}
                      className="flex items-center gap-2 font-medium hover:text-primary"
                    >
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-lg"
                        style={{ backgroundColor: `${subject.color}1a` }}
                      >
                        {subject.icon}
                      </span>
                      <span>
                        {subject.name}
                        <span className="block font-mono text-xs font-normal text-muted-foreground">
                          {subject.slug}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        subject.access === "premium"
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {subject.access === "premium" ? "প্রিমিয়াম" : "ফ্রি"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        subject.active
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                      }`}
                    >
                      {subject.active ? "সক্রিয়" : "বন্ধ"}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center font-mono">{toBanglaNumber(stats.chapters)}</td>
                  <td className="px-3 py-3 text-center font-mono">
                    {toBanglaNumber(stats.placedTopics)}
                  </td>
                  <td className="px-3 py-3 text-center font-mono">
                    {toBanglaNumber(stats.visibleTopics)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/subjects/${subject.slug}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                      >
                        <Pencil size={12} /> সম্পাদনা
                      </Link>
                      <button
                        onClick={() => handleDeleteSubject(subject.slug)}
                        aria-label="বিষয় মুছুন"
                        title="বিষয় মুছুন (রিসাইকেল বিনে যাবে)"
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                      >
                        <Trash2 size={12} /> মুছুন
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        <strong>যুক্ত:</strong> অধ্যায়ে যুক্ত স্বতন্ত্র টপিক। <strong>শিক্ষার্থী দেখে:</strong> শুধু
        যেগুলো সত্যিই দেখা যায় (বিষয় সক্রিয়, অধ্যায় প্রকাশিত, সংযোগ দৃশ্যমান ও টপিক প্রকাশিত)।
      </p>

      <Modal
        open={deleteConfirm !== null}
        title="বিষয় মুছে ফেলবেন?"
        onClose={() => setDeleteConfirm(null)}
      >
        <p className="mb-4 text-sm">
          "{state.subjects.find((s) => s.slug === deleteConfirm)?.name}" বিষয়টি মুছে ফেলা হলে এর সব
          অধ্যায় ও টপিকও রিসাইকেল বিনে যাবে। শিক্ষার্থীদের কাছ থেকে এই বিষয়টি সরে যাবে।
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => setDeleteConfirm(null)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            বাতিল
          </button>
          <button
            onClick={() => deleteConfirm && handleDeleteConfirmed(deleteConfirm)}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            হ্যাঁ, মুছে ফেলুন
          </button>
        </div>
      </Modal>
    </div>
  );
}