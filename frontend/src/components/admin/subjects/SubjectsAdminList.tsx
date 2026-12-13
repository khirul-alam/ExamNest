// frontend/src/components/admin/subjects/SubjectsAdminList.tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { Field, FlashMessage, inputClass, useFlash } from "@/components/admin/shared/ui";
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
  const router = useRouter();
  const { flash, notify } = useFlash();

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", nameEn: "", slug: "" });
  const [slugTouched, setSlugTouched] = useState(false);

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const { state } = content;
  const subjects = [...state.subjects].sort((a, b) => a.order - b.order);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await content.createSubject(form);
    if (outcome.ok && outcome.slug) {
      router.push(`/admin/subjects/${outcome.slug}`);
      return;
    }
    notify(outcome);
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
        <button
          onClick={() => setCreating((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> নতুন বিষয়
        </button>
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
                    <Link
                      href={`/admin/subjects/${subject.slug}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      <Pencil size={12} /> সম্পাদনা
                    </Link>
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
    </div>
  );
}