"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { getApiSubjectDetail } from "@/lib/api/public-content";
import type { ApiSubjectDetail } from "@/lib/api/public-content";
import { SubjectAvailabilityGate } from "@/components/subjects/SubjectAvailabilityGate";
import { ChapterList } from "@/components/subjects/ChapterList";
import type { Subject } from "@/lib/subjects-data";
import { subscribeToContentChanges } from "@/lib/api/content-events";

export function SubjectPageClient({ slug }: { slug: string }) {
  const [detail, setDetail] = useState<ApiSubjectDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    let cancelled = false;
    getApiSubjectDetail(slug).then((res) => {
      if (cancelled) return;
      if (res.ok) setDetail(res.data);
      else setError(res.message);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    const cleanup = load();
    const unsubscribe = subscribeToContentChanges(() => {
      load();
    });
    return () => {
      cleanup?.();
      unsubscribe();
    };
  }, [load]);

  const subject: Subject | null = detail
    ? {
        slug: detail.subject.slug,
        name: detail.subject.name,
        icon: detail.subject.icon,
        color: detail.subject.color,
        chapters: detail.chapters.map((c) => ({
          slug: c.slug,
          name: c.name,
          topics: c.topics.map((t) => ({
            slug: t.slug,
            name: t.name,
            questionCount: t.questionCount,
          })),
        })),
      }
    : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <nav className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/subjects" className="text-primary hover:underline">বিষয়সমূহ</Link>
        <ChevronRight size={14} />
        <span className="text-foreground">{subject?.name ?? slug}</span>
      </nav>

      {subject && (
        <div className="mb-6 flex items-center gap-3">
          <span className="text-4xl">{subject.icon}</span>
          <h1 className="font-display text-xl font-bold">{subject.name}</h1>
        </div>
      )}

      <SubjectAvailabilityGate slug={slug}>
        {!detail && !error && (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            লোড হচ্ছে…
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            {error}
          </div>
        )}
        {subject && subject.chapters.length > 0 && <ChapterList subject={subject} />}
        {subject && subject.chapters.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            এই বিষয়ের অধ্যায় ও টপিক শীঘ্রই যুক্ত করা হবে।
          </div>
        )}
      </SubjectAvailabilityGate>
    </div>
  );
}