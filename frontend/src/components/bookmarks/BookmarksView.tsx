// frontend/src/components/bookmarks/BookmarksView.tsx
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bookmark, CheckCircle2, Loader2, Lock, Play, Trash2 } from "lucide-react";
import { useStartSession } from "@/components/model-test/useStartSession";
import { PyqQuestionCard } from "@/components/previous-questions/PyqQuestionCard";
import { useQuestionProgress } from "@/components/previous-questions/useQuestionProgress";
import { ReportErrorModal } from "@/components/subjects/ReportErrorModal";
import { estimateDurationMin, getQuestionHistory } from "@/lib/analytics";
import { sessionFromQuestionIds } from "@/lib/custom-test";
import { getQuestionById } from "@/lib/exam-data";
import { getQuestionSources } from "@/lib/previous-questions-data";
import { toBanglaNumber } from "@/lib/pricing";
import { useSubjectsData } from "@/lib/api/subjects-store";
import {
  type Chapter,
  type Subject,
  type Topic,
} from "@/lib/subjects-data";
import { useAttempts } from "@/lib/useAttempts";
import { useBookmarks } from "@/lib/useBookmarks";

type Tab = "topics" | "questions";

type Props = {
  initialTab?: Tab;
};

// সংরক্ষিত টপিক: পড়া যায়, অথবা এখন পাওয়া যাচ্ছে না (বন্ধ, Draft, লুকানো বা মুছে ফেলা)
type SavedTopic =
  | { kind: "available"; slug: string; subject: Subject; chapter: Chapter; topic: Topic }
  | { kind: "unavailable"; slug: string; name: string; context: string; reason: "closed" | "other" };

// সংরক্ষিত প্রশ্ন নিয়ে পরীক্ষায় একবারে সর্বোচ্চ এতগুলো প্রশ্ন
const SAVED_PRACTICE_MAX = 30;
const ALL = "all";

export function BookmarksView({ initialTab = "topics" }: Props) {
  const questionProgress = useQuestionProgress();
  const { attempts } = useAttempts();
  const startSession = useStartSession();
  const {
    bookmarkedQuestionIds,
    bookmarkedTopicSlugs,
    ready,
    toggleQuestion,
    toggleTopic,
    isQuestionBookmarked,
    isTopicBookmarked,
    refresh
  } = useBookmarks();

  const { allSubjects, getSubject, getTopicRecord, getTopicPlacements, isReady } = useSubjectsData();

  const [tab, setTab] = useState<Tab>(initialTab);
  const [subjectFilter, setSubjectFilter] = useState(ALL);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [topicsLoading, setTopicsLoading] = useState(true);
  const [resolvedTopics, setResolvedTopics] = useState<Record<string, SavedTopic>>({});

  // লাইভ ডাটা পৌঁছে এলে প্রতিটি সংরক্ষিত টপিক এখন পড়া যাচ্ছে কিনা যাচাই করা হয়
  useEffect(() => {
    if (!isReady) return;
    let cancelled = false;

    if (bookmarkedTopicSlugs.length === 0) {
      setResolvedTopics({});
      setTopicsLoading(false);
      return;
    }

    setTopicsLoading(true);
    void (async () => {
      const resolve = async (slug: string): Promise<SavedTopic> => {
        const refs = allSubjects.flatMap((subject) =>
          subject.chapters.flatMap((chapter) =>
            chapter.topics.filter((t) => t.slug === slug).map((topic) => ({ subject, chapter, topic })),
          ),
        );

        if (refs.length > 0) {
          // একাধিক বিষয়ে থাকলে মূল সংযোগের অধ্যায়, নইলে প্রথমটি
          const placements = await getTopicPlacements(slug);
          const primaryChapter = placements.find((p) => p.primary)?.chapterSlug;
          const ref = refs.find((r) => r.chapter.slug === primaryChapter) ?? refs[0];
          return { kind: "available", slug, ...ref };
        }

        const [record, places] = await Promise.all([getTopicRecord(slug), getTopicPlacements(slug)]);
        const place = places[0];
        const entry = allSubjects
          .flatMap((subject) => subject.chapters.map((chapter) => ({ subject, chapter })))
          .find((c) => c.chapter.slug === place?.chapterSlug);
        return {
          kind: "unavailable",
          slug,
          name: record?.name ?? "মুছে ফেলা টপিক",
          context: entry ? `${entry.subject.name} · ${entry.chapter.name}` : "",
          reason: record?.status === "closed" ? "closed" : "other",
        };
      };

      const results = await Promise.all(bookmarkedTopicSlugs.map(resolve));
      if (cancelled) return;
      setResolvedTopics(Object.fromEntries(results.map((item) => [item.slug, item])));
      setTopicsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [isReady, bookmarkedTopicSlugs, allSubjects, getTopicRecord, getTopicPlacements]);

  // সংরক্ষিত টপিক: সবচেয়ে নতুন সংরক্ষণ আগে, বন্ধ বা লুকানো টপিকসহ
  const savedTopics = useMemo(
    () =>
      [...bookmarkedTopicSlugs]
        .reverse()
        .map((slug) => resolvedTopics[slug])
        .filter((item): item is SavedTopic => item !== undefined),
    [bookmarkedTopicSlugs, resolvedTopics]
  );
  const unavailableCount = savedTopics.filter((t) => t.kind === "unavailable").length;

  // সংরক্ষিত প্রশ্ন: সবচেয়ে নতুন সংরক্ষণ আগে
  const savedQuestionIds = useMemo(
    () => [...bookmarkedQuestionIds].reverse(),
    [bookmarkedQuestionIds],
  );

  // যেসব বিষয়ের প্রশ্ন সংরক্ষিত আছে, শুধু সেগুলোই ফিল্টারে আসে
  const subjectOptions = useMemo(() => {
    const slugs = new Set<string>();
    for (const id of savedQuestionIds) {
      const question = getQuestionById(id);
      if (question) slugs.add(question.subjectSlug);
    }
    return allSubjects.filter((subject) => slugs.has(subject.slug));
  }, [savedQuestionIds, allSubjects]);

  // বাছা বিষয়ের প্রশ্ন সব বুকমার্ক মুছে গেলে ফিল্টার নিজে "সব"-তে ফেরে
  const effectiveFilter = subjectOptions.some((s) => s.slug === subjectFilter)
    ? subjectFilter
    : ALL;

  const visibleQuestionIds = savedQuestionIds.filter((id) => {
    if (effectiveFilter === ALL) return true;
    return getQuestionById(id)?.subjectSlug === effectiveFilter;
  });

  const wrongSet = useMemo(() => getQuestionHistory(attempts).wrong, [attempts]);

  // সংরক্ষিত প্রশ্ন নিয়ে অনুশীলন শুরু (সাধারণ মোডে, ফুলস্ক্রিন ছাড়া)
  const handlePractice = () => {
    const ids = visibleQuestionIds.slice(0, SAVED_PRACTICE_MAX);
    const session = sessionFromQuestionIds({
      title: "সংরক্ষিত প্রশ্ন অনুশীলন",
      mode: "practice",
      durationMin: estimateDurationMin(ids.length),
      questionIds: ids,
    });
    if (session) startSession(session);
  };

  // টপিক বুকমার্ক টগল - ব্যাকএন্ড API কল
  const handleToggleTopic = useCallback(async (slug: string) => {
    await toggleTopic(slug);
  }, [toggleTopic]);

  // প্রশ্ন বুকমার্ক টগল - ব্যাকএন্ড API কল
  const handleToggleQuestion = useCallback(async (id: string) => {
    await toggleQuestion(id);
  }, [toggleQuestion]);

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "topics", label: "টপিক", count: savedTopics.length },
    { id: "questions", label: "প্রশ্ন", count: savedQuestionIds.length },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-6 flex items-center gap-3">
        <Bookmark size={22} className="text-amber-600" />
        <div>
          <h1 className="font-display text-2xl font-bold">বুকমার্ক</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(savedTopics.length)}টি টপিক
            {unavailableCount > 0 && ` (এর মধ্যে ${toBanglaNumber(unavailableCount)}টি এখন পড়া যাচ্ছে না)`}
            {" · "}
            {toBanglaNumber(savedQuestionIds.length)}টি প্রশ্ন সংরক্ষিত
          </p>
        </div>
      </div>

      <div className="mb-6 flex gap-1 rounded-xl border border-border bg-muted p-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
              tab === item.id ? "bg-card text-primary shadow" : "text-muted-foreground"
            }`}
          >
            {item.label} ({toBanglaNumber(item.count)})
          </button>
        ))}
      </div>

      {/* সংরক্ষিত টপিক */}
      {tab === "topics" &&
        (!isReady || (topicsLoading && bookmarkedTopicSlugs.length > 0) ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-primary" />
          </div>
        ) : savedTopics.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <p className="mb-3 text-sm text-muted-foreground">
              এখনও কোনো টপিক বুকমার্ক করা হয়নি।
            </p>
            <Link
              href="/subjects"
              className="inline-block rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
            >
              বিষয়সমূহ দেখুন
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {savedTopics.map((item) =>
              item.kind === "available" ? (
                <li
                  key={item.slug}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-2xl"
                    style={{ backgroundColor: `${item.subject.color}1a` }}
                  >
                    {item.subject.icon}
                  </span>
                  <Link
                    href={`/subjects/${item.subject.slug}/${item.topic.slug}`}
                    className="min-w-0 flex-1"
                  >
                    <p className="flex items-center gap-2 font-semibold hover:text-primary">
                      <span className="truncate">{item.topic.name}</span>
                      {isTopicBookmarked(item.slug) && (
                        <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.subject.name} · {item.chapter.name}
                    </p>
                  </Link>
                  <button
                    onClick={() => handleToggleTopic(item.slug)}
                    aria-label={`${item.topic.name} বুকমার্ক থেকে সরান`}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ) : (
                // বন্ধ বা অনুপলব্ধ টপিক: ধূসর, লিংক নেই, তবে বুকমার্ক সরানো যায়
                <li
                  key={item.slug}
                  className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/50 p-4"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Lock size={18} />
                  </span>
                  <div className="min-w-0 flex-1 opacity-70">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      <span className="truncate">{item.name}</span>
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                        {item.reason === "closed" ? "বন্ধ আছে" : "এখন পাওয়া যাচ্ছে না"}
                      </span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.context && `${item.context} · `}
                      {item.reason === "closed"
                        ? "আবার চালু হলে এখানে পড়তে পারবেন"
                        : "পাওয়া গেলে এখানে পড়তে পারবেন"}
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleTopic(item.slug)}
                    aria-label={`${item.name} বুকমার্ক থেকে সরান`}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ),
            )}
          </ul>
        ))}

      {/* সংরক্ষিত প্রশ্ন */}
      {tab === "questions" &&
        (!ready ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-primary" />
          </div>
        ) : savedQuestionIds.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <p className="mb-1 text-sm text-muted-foreground">এখনও কোনো প্রশ্ন সংরক্ষণ করা হয়নি।</p>
            <p className="mb-4 text-xs text-muted-foreground">
              বিগত বছরের প্রশ্ন পেজে প্রশ্নের কার্ডের বুকমার্ক আইকন চেপে প্রশ্ন সংরক্ষণ করুন।
            </p>
            <Link
              href="/previous-questions"
              className="inline-block rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
            >
              বিগত বছরের প্রশ্ন দেখুন
            </Link>
          </div>
        ) : (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              {subjectOptions.length > 1 && (
                <select
                  value={effectiveFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  aria-label="বিষয়"
                  className="rounded-lg border border-border bg-muted px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value={ALL}>সব বিষয়</option>
                  {subjectOptions.map((subject) => (
                    <option key={subject.slug} value={subject.slug}>
                      {getSubject(subject.slug)?.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                onClick={handlePractice}
                disabled={visibleQuestionIds.length === 0}
                className="ml-auto flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play size={14} /> সংরক্ষিত প্রশ্ন নিয়ে পরীক্ষা দিন
              </button>
            </div>

            <p className="mb-3 text-xs text-muted-foreground">
              {toBanglaNumber(visibleQuestionIds.length)}টি প্রশ্ন
              {visibleQuestionIds.length > SAVED_PRACTICE_MAX &&
                ` · পরীক্ষায় সবচেয়ে নতুন ${toBanglaNumber(SAVED_PRACTICE_MAX)}টি আসবে`}
            </p>

            <div className="space-y-4">
              {visibleQuestionIds.map((id, index) => {
                const question = getQuestionById(id);
                if (!question) return null;
                return (
                  <PyqQuestionCard
                    key={id}
                    question={question}
                    label={`#${toBanglaNumber(index + 1)}`}
                    sources={getQuestionSources(id)}
                    isRead={questionProgress.isRead(id)}
                    isBookmarked={isQuestionBookmarked(id)}
                    isWrong={wrongSet.has(id)}
                    canAct
                    onToggleRead={() => questionProgress.toggleRead(id)}
                    onToggleBookmark={() => handleToggleQuestion(id)}
                    onReport={setReportTarget}
                    onNeedLogin={() => undefined}
                  />
                );
              })}
            </div>
          </div>
        ))}

      <ReportErrorModal
        open={reportTarget !== null}
        targetLabel={reportTarget ?? ""}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}
