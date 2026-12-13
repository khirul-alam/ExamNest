// frontend/src/components/admin/subjects/SubjectEditor.tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Loader2, Plus } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { FlashMessage, formatDateTime, inputClass, useFlash } from "@/components/admin/shared/ui";
import { chaptersOf } from "@/lib/admin/content-store";
import { toBanglaNumber } from "@/lib/pricing";
import { ChapterBlock } from "./ChapterBlock";
import { SubjectDetailsForm } from "./SubjectDetailsForm";

export function SubjectEditor({ slug }: { slug: string }) {
  const content = useAdminContent();
  const { flash, notify } = useFlash();
  const [chapterName, setChapterName] = useState("");

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const { state } = content;
  const subject = state.subjects.find((s) => s.slug === slug);

  if (!subject) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-8 text-center">
        <h1 className="mb-2 font-display text-xl font-bold">বিষয় পাওয়া যায়নি</h1>
        <Link href="/admin/subjects" className="text-sm text-primary hover:underline">
          বিষয়ের তালিকায় ফিরে যান
        </Link>
      </div>
    );
  }

  const chapters = chaptersOf(state, slug);
  const chapterSlugs = new Set(chapters.map((c) => c.slug));
  // এই বিষয় ও এর অধ্যায় সংক্রান্ত সাম্প্রতিক পরিবর্তন
  const recent = state.history
    .filter((h) => h.target === slug || (h.kind === "chapter" && chapterSlugs.has(h.target)))
    .slice(0, 6);

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await content.addChapter(slug, chapterName);
    notify(outcome, "অধ্যায় যোগ হয়েছে");
    if (outcome.ok) setChapterName("");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/admin/subjects"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={14} /> সব বিষয়
        </Link>
        <h1 className="flex flex-wrap items-center gap-3 font-display text-2xl font-bold">
          <span>
            {subject.icon} {subject.name}
          </span>
          <span
            className={`rounded px-2 py-0.5 text-xs font-medium ${
              subject.active
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
            }`}
          >
            {subject.active ? "সক্রিয়" : "বন্ধ"}
          </span>
        </h1>
        <p className="font-mono text-xs text-muted-foreground">{subject.slug}</p>
      </div>

      <SubjectDetailsForm key={subject.slug} subject={subject} />

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-semibold">অধ্যায় ও টপিক</h2>
            <p className="text-xs text-muted-foreground">
              {toBanglaNumber(chapters.length)}টি অধ্যায়। একটি টপিক একই বিষয়ে একবারই থাকতে পারে, তবে
              অন্য বিষয়েও যুক্ত করা যায়।
            </p>
          </div>
          <form onSubmit={handleAddChapter} className="flex items-center gap-2">
            <input
              value={chapterName}
              onChange={(e) => setChapterName(e.target.value)}
              placeholder="নতুন অধ্যায়ের নাম"
              aria-label="নতুন অধ্যায়ের নাম"
              className={`${inputClass} w-56`}
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus size={14} /> অধ্যায় যোগ
            </button>
          </form>
        </div>

        <FlashMessage flash={flash} />

        {chapters.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            এই বিষয়ে এখনও কোনো অধ্যায় নেই। উপরের ঘর থেকে প্রথম অধ্যায় যোগ করুন।
          </p>
        ) : (
          <div className="space-y-4">
            {chapters.map((chapter, index) => (
              <ChapterBlock
                key={chapter.slug}
                chapter={chapter}
                isFirst={index === 0}
                isLast={index === chapters.length - 1}
              />
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-3 font-semibold">সাম্প্রতিক পরিবর্তন</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">এই বিষয়ে এখনও কোনো পরিবর্তন করা হয়নি।</p>
        ) : (
          <ul className="space-y-2">
            {recent.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span>{entry.text}</span>
                <span className="font-mono text-xs text-muted-foreground">{formatDateTime(entry.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}