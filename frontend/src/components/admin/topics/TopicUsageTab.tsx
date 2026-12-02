// frontend/src/components/admin/topics/TopicUsageTab.tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, Plus, Star, X } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { FlashMessage, inputClass, useFlash } from "@/components/admin/shared/ui";
import { isPlacementVisible, type TopicUsage } from "@/lib/admin/content-stats";
import { chaptersOf, type AdminTopic } from "@/lib/admin/content-store";
import { TopicUsagePanel } from "./TopicUsagePanel";

type Props = {
  topic: AdminTopic;
  usage: TopicUsage;
};

const iconButton =
  "rounded p-1.5 text-muted-foreground hover:bg-card disabled:cursor-not-allowed disabled:opacity-30";

export function TopicUsageTab({ topic, usage }: Props) {
  const content = useAdminContent();
  const { state } = content;
  const { flash, notify } = useFlash();

  const [subjectSlug, setSubjectSlug] = useState("");
  const [chapterSlug, setChapterSlug] = useState("");
  // সরানোর আগে দুবার চাপার চাবি
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  // যে বিষয়ে টপিকটি আগে থেকেই আছে, সেখানে আবার যুক্ত করা যায় না
  const placedSubjects = new Set(usage.places.map((p) => p.subject.slug));
  const availableSubjects = [...state.subjects]
    .filter((s) => !placedSubjects.has(s.slug))
    .sort((a, b) => a.order - b.order);

  // বাছা মান আর বৈধ না থাকলে (যেমন যুক্ত করার পর) প্রথমটি ধরা হয়
  const effectiveSubject = availableSubjects.some((s) => s.slug === subjectSlug)
    ? subjectSlug
    : (availableSubjects[0]?.slug ?? "");
  const chapters = effectiveSubject ? chaptersOf(state, effectiveSubject) : [];
  const effectiveChapter = chapters.some((c) => c.slug === chapterSlug)
    ? chapterSlug
    : (chapters[0]?.slug ?? "");

  const handleAdd = () => {
    if (!effectiveChapter) return;
    notify(content.addPlacement(effectiveChapter, topic.slug), "অধ্যায়ে যুক্ত হয়েছে");
  };

  const confirmThen = (key: string, action: () => void) => {
    if (confirmKey !== key) {
      setConfirmKey(key);
      return;
    }
    setConfirmKey(null);
    action();
  };

  return (
    <div className="space-y-5">
      <TopicUsagePanel usage={usage} />
      <FlashMessage flash={flash} />

      <section>
        <h3 className="mb-2 text-sm font-semibold">কোথায় যুক্ত আছে</h3>
        {usage.places.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
            এই টপিক এখনও কোনো অধ্যায়ে যুক্ত নয়, তাই শিক্ষার্থী এটি দেখতে পায় না। নিচের ফর্ম থেকে যুক্ত
            করুন।
          </p>
        ) : (
          <ul className="space-y-2">
            {usage.places.map(({ placement, chapter, subject }) => {
              const learnerSees = isPlacementVisible(state, placement);
              const removeKey = `remove-${chapter.slug}`;
              return (
                <li
                  key={chapter.slug}
                  className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2.5"
                >
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">
                      {subject.icon} {subject.name}
                    </span>
                    <span className="text-muted-foreground"> › {chapter.name}</span>
                  </span>

                  {usage.places.length >= 2 && placement.primary && (
                    <span className="flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                      <Star size={10} fill="currentColor" /> মূল
                    </span>
                  )}
                  {!placement.visible && (
                    <span className="rounded bg-card px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      এখানে লুকানো
                    </span>
                  )}
                  {chapter.status === "closed" && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] text-red-700 dark:bg-red-950 dark:text-red-300">
                      অধ্যায় বন্ধ
                    </span>
                  )}
                  {!subject.active && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] text-red-700 dark:bg-red-950 dark:text-red-300">
                      বিষয় বন্ধ
                    </span>
                  )}
                  <span
                    className={`text-[11px] ${learnerSees ? "text-emerald-600" : "text-muted-foreground"}`}
                  >
                    {learnerSees ? "শিক্ষার্থী দেখে" : "শিক্ষার্থী দেখে না"}
                  </span>

                  <span className="flex items-center">
                    {usage.places.length >= 2 && !placement.primary && (
                      <button
                        onClick={() =>
                          notify(
                            content.setPrimaryPlacement(chapter.slug, topic.slug),
                            "মূল সংযোগ বদলানো হয়েছে",
                          )
                        }
                        aria-label="মূল সংযোগ করুন"
                        title="এটিকে মূল সংযোগ করুন"
                        className={iconButton}
                      >
                        <Star size={14} />
                      </button>
                    )}
                    <button
                      onClick={() =>
                        notify(content.setPlacementVisible(chapter.slug, topic.slug, !placement.visible))
                      }
                      aria-label={placement.visible ? "এই বিষয়ে লুকান" : "এই বিষয়ে দেখান"}
                      title={placement.visible ? "শুধু এই অধ্যায়ে লুকান" : "আবার দেখান"}
                      className={iconButton}
                    >
                      {placement.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      onClick={() =>
                        confirmThen(removeKey, () =>
                          notify(content.removePlacement(chapter.slug, topic.slug), "অধ্যায় থেকে সরানো হয়েছে"),
                        )
                      }
                      aria-label="অধ্যায় থেকে সরান"
                      title="অধ্যায় থেকে সরান (টপিক লাইব্রেরিতেই থাকে)"
                      className={`${iconButton} ${confirmKey === removeKey ? "text-red-600" : ""}`}
                    >
                      <X size={14} />
                      {confirmKey === removeKey && <span className="ml-1 text-xs">নিশ্চিত?</span>}
                    </button>
                    <Link
                      href={`/admin/subjects/${subject.slug}`}
                      className="ml-1 rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-card"
                    >
                      বিষয়ে যান
                    </Link>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold">আরেকটি অধ্যায়ে যুক্ত করুন</h3>
        {availableSubjects.length === 0 ? (
          <p className="text-sm text-muted-foreground">এই টপিক ইতিমধ্যে সব বিষয়ে যুক্ত আছে।</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <select
              value={effectiveSubject}
              onChange={(e) => setSubjectSlug(e.target.value)}
              aria-label="বিষয়"
              className={inputClass}
            >
              {availableSubjects.map((subject) => (
                <option key={subject.slug} value={subject.slug}>
                  {subject.name}
                </option>
              ))}
            </select>
            <select
              value={effectiveChapter}
              onChange={(e) => setChapterSlug(e.target.value)}
              aria-label="অধ্যায়"
              disabled={chapters.length === 0}
              className={inputClass}
            >
              {chapters.length === 0 && <option value="">এই বিষয়ে কোনো অধ্যায় নেই</option>}
              {chapters.map((chapter) => (
                <option key={chapter.slug} value={chapter.slug}>
                  {chapter.name}
                </option>
              ))}
            </select>
            <button
              onClick={handleAdd}
              disabled={!effectiveChapter}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={14} /> যুক্ত করুন
            </button>
          </div>
        )}
        {availableSubjects.length > 0 && chapters.length === 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            বাছা বিষয়ে আগে{" "}
            <Link href={`/admin/subjects/${effectiveSubject}`} className="text-primary hover:underline">
              একটি অধ্যায় যোগ করুন
            </Link>
            ।
          </p>
        )}
      </section>
    </div>
  );
}