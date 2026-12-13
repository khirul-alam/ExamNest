// frontend/src/components/admin/subjects/ChapterBlock.tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { FlashMessage, StatusBadge, inputClass, useFlash } from "@/components/admin/shared/ui";
import { getTopicPlacementsIn, isPlacementVisible } from "@/lib/admin/content-stats";
import { placementsOf, type AdminChapter } from "@/lib/admin/content-store";
import { toBanglaNumber } from "@/lib/pricing";
import { TopicPickerModal } from "./TopicPickerModal";

type Props = {
  chapter: AdminChapter;
  isFirst: boolean;
  isLast: boolean;
};

const iconButton =
  "rounded p-1.5 text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30";

export function ChapterBlock({ chapter, isFirst, isLast }: Props) {
  const content = useAdminContent();
  const { state } = content;
  const { flash, notify } = useFlash();

  const [renaming, setRenaming] = useState(false);
  const [nameValue, setNameValue] = useState(chapter.name);
  const [pickerOpen, setPickerOpen] = useState(false);
  // দুবার চেপে নিশ্চিত করার চাবি ("chapter" বা "টপিকের স্লাগ")
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  const rows = placementsOf(state, chapter.slug);
  const closed = chapter.status === "closed";

  const handleRename = async () => {
    const outcome = await content.updateChapter(chapter.slug, { name: nameValue });
    notify(outcome);
    if (outcome.ok) setRenaming(false);
  };

  // একবার চাপলে "নিশ্চিত?", দ্বিতীয়বার চাপলে কাজ হয়
  const confirmThen = (key: string, action: () => void) => {
    if (confirmKey !== key) {
      setConfirmKey(key);
      return;
    }
    setConfirmKey(null);
    action();
  };

  return (
    <section className={`rounded-xl border bg-card ${closed ? "border-red-300 dark:border-red-900" : "border-border"}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {renaming ? (
            <>
              <input
                value={nameValue}
                onChange={(e) => setNameValue(e.target.value)}
                aria-label="অধ্যায়ের নাম"
                className={`${inputClass} max-w-sm`}
                autoFocus
              />
              <button onClick={handleRename} aria-label="সংরক্ষণ" className={`${iconButton} text-emerald-600`}>
                <Check size={16} />
              </button>
              <button
                onClick={() => {
                  setRenaming(false);
                  setNameValue(chapter.name);
                }}
                aria-label="বাতিল"
                className={iconButton}
              >
                <X size={16} />
              </button>
            </>
          ) : (
            <>
              <h3 className="truncate font-semibold">{chapter.name}</h3>
              <button
                onClick={() => {
                  setNameValue(chapter.name);
                  setRenaming(true);
                }}
                aria-label="নাম বদলান"
                className={iconButton}
              >
                <Pencil size={14} />
              </button>
              {closed && (
                <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                  বন্ধ
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => notify(content.moveChapter(chapter.slug, -1))}
            disabled={isFirst}
            aria-label="অধ্যায় ওপরে সরান"
            className={iconButton}
          >
            <ArrowUp size={15} />
          </button>
          <button
            onClick={() => notify(content.moveChapter(chapter.slug, 1))}
            disabled={isLast}
            aria-label="অধ্যায় নিচে সরান"
            className={iconButton}
          >
            <ArrowDown size={15} />
          </button>
          <button
            onClick={() =>
              notify(
                content.updateChapter(chapter.slug, { status: closed ? "published" : "closed" }),
                closed ? "অধ্যায় চালু হয়েছে" : "অধ্যায় বন্ধ হয়েছে",
              )
            }
            className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted"
          >
            {closed ? "চালু করুন" : "বন্ধ করুন"}
          </button>
          <button
            onClick={() =>
              confirmThen("chapter", () => notify(content.deleteChapter(chapter.slug), "অধ্যায় মোছা হয়েছে"))
            }
            aria-label="অধ্যায় মুছুন"
            className={`${iconButton} ${confirmKey === "chapter" ? "text-red-600" : ""}`}
          >
            <Trash2 size={15} />
            {confirmKey === "chapter" && <span className="ml-1 text-xs">নিশ্চিত?</span>}
          </button>
        </div>
      </header>

      <div className="p-4">
        <FlashMessage flash={flash} />

        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
            এই অধ্যায়ে এখনও কোনো টপিক নেই।
          </p>
        ) : (
          <ul className="space-y-2">
            {rows.map((placement, index) => {
              const topic = state.topics.find((t) => t.slug === placement.topicSlug);
              if (!topic || topic.deletedAt) return null;

              const places = getTopicPlacementsIn(state, topic.slug);
              const subjectCount = new Set(places.map((p) => p.subject.slug)).size;
              const visible = isPlacementVisible(state, placement);
              const removeKey = `remove-${topic.slug}`;

              return (
                <li
                  key={topic.slug}
                  className={`flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2 ${
                    placement.visible ? "" : "opacity-60"
                  }`}
                >
                  <span className="flex items-center">
                    <button
                      onClick={() => notify(content.movePlacement(chapter.slug, topic.slug, -1))}
                      disabled={index === 0}
                      aria-label="টপিক ওপরে সরান"
                      className={iconButton}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      onClick={() => notify(content.movePlacement(chapter.slug, topic.slug, 1))}
                      disabled={index === rows.length - 1}
                      aria-label="টপিক নিচে সরান"
                      className={iconButton}
                    >
                      <ArrowDown size={13} />
                    </button>
                  </span>

                  <span className="w-5 font-mono text-xs text-muted-foreground">
                    {toBanglaNumber(index + 1)}
                  </span>

                  <Link
                    href={`/admin/topics/${topic.slug}`}
                    className="min-w-0 flex-1 truncate text-sm font-medium hover:text-primary"
                  >
                    {topic.name}
                  </Link>

                  <StatusBadge status={topic.status} />
                  {subjectCount >= 2 && (
                    <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[11px] text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {toBanglaNumber(subjectCount)}টি বিষয়ে
                    </span>
                  )}
                  {places.length >= 2 && placement.primary && (
                    <span className="flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                      <Star size={10} fill="currentColor" /> মূল
                    </span>
                  )}
                  {!visible && (
                    <span className="text-[11px] text-muted-foreground">শিক্ষার্থী দেখে না</span>
                  )}

                  <span className="flex items-center">
                    {places.length >= 2 && !placement.primary && (
                      <button
                        onClick={() =>
                          notify(content.setPrimaryPlacement(chapter.slug, topic.slug), "মূল সংযোগ বদলানো হয়েছে")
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
                          notify(content.removePlacement(chapter.slug, topic.slug), "টপিক অধ্যায় থেকে সরানো হয়েছে"),
                        )
                      }
                      aria-label="অধ্যায় থেকে সরান"
                      title="অধ্যায় থেকে সরান (টপিক লাইব্রেরিতেই থাকে)"
                      className={`${iconButton} ${confirmKey === removeKey ? "text-red-600" : ""}`}
                    >
                      <X size={14} />
                      {confirmKey === removeKey && <span className="ml-1 text-xs">নিশ্চিত?</span>}
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        <button
          onClick={() => setPickerOpen(true)}
          className="mt-3 flex items-center gap-1.5 rounded-lg border border-primary px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/10"
        >
          <Plus size={14} /> টপিক যুক্ত করুন
        </button>
      </div>

      <TopicPickerModal
        open={pickerOpen}
        chapter={chapter}
        onClose={() => setPickerOpen(false)}
        onPick={async (topicSlug) => {
          const outcome = await content.addPlacement(chapter.slug, topicSlug);
          notify(outcome, "টপিক যুক্ত হয়েছে");
          if (outcome.ok) setPickerOpen(false);
        }}
      />
    </section>
  );
}