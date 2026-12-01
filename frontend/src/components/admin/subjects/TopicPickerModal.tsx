// frontend/src/components/admin/subjects/TopicPickerModal.tsx
"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { Modal, StatusBadge, inputClass } from "@/components/admin/shared/ui";
import { getTopicPlacementsIn, liveTopics } from "@/lib/admin/content-stats";
import { chaptersOf, type AdminChapter } from "@/lib/admin/content-store";
import { toBanglaNumber } from "@/lib/pricing";

type Props = {
  open: boolean;
  chapter: AdminChapter;
  onClose: () => void;
  onPick: (topicSlug: string) => void;
};

// লাইব্রেরি থেকে একটি টপিক বেছে অধ্যায়ে যুক্ত করার জানালা
export function TopicPickerModal({ open, chapter, onClose, onPick }: Props) {
  const { state } = useAdminContent();
  const [search, setSearch] = useState("");

  // এই বিষয়ে যে টপিক আগে থেকেই আছে, সেগুলো আবার যুক্ত করা যায় না
  const subjectChapterSlugs = new Set(chaptersOf(state, chapter.subjectSlug).map((c) => c.slug));
  const alreadyInSubject = new Set(
    state.placements.filter((p) => subjectChapterSlugs.has(p.chapterSlug)).map((p) => p.topicSlug),
  );

  const term = search.trim().toLowerCase();
  const candidates = liveTopics(state)
    .filter((topic) => !alreadyInSubject.has(topic.slug))
    .filter((topic) => !term || `${topic.name} ${topic.slug}`.toLowerCase().includes(term));

  return (
    <Modal open={open} title={`টপিক যুক্ত করুন: ${chapter.name}`} onClose={onClose}>
      <div className="relative mb-3">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="টপিকের নাম বা স্লাগ খুঁজুন..."
          aria-label="টপিক খুঁজুন"
          className={`${inputClass} pl-9`}
        />
      </div>

      {candidates.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          যুক্ত করার মতো কোনো টপিক নেই। এই বিষয়ে লাইব্রেরির সব টপিক আগে থেকেই আছে।
        </p>
      ) : (
        <ul className="space-y-2">
          {candidates.map((topic) => {
            const otherSubjects = Array.from(
              new Set(getTopicPlacementsIn(state, topic.slug).map((p) => p.subject.name)),
            );
            return (
              <li key={topic.slug} className="rounded-lg border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {topic.name} <StatusBadge status={topic.status} />
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">{topic.slug}</p>
                    {otherSubjects.length > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        অন্য {toBanglaNumber(otherSubjects.length)}টি বিষয়ে আছে: {otherSubjects.join(", ")}
                      </p>
                    )}
                    {topic.status !== "published" && (
                      <p className="mt-1 text-xs text-amber-600">
                        {topic.status === "draft" ? "Draft" : "বন্ধ"} টপিক যুক্ত করলেও প্রকাশিত না হওয়া
                        পর্যন্ত শিক্ষার্থী দেখবে না।
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => onPick(topic.slug)}
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
                  >
                    <Plus size={13} /> যুক্ত করুন
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}