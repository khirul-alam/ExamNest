// frontend/src/components/admin/mcq/McqAdminList.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Pencil, Plus, RotateCcw, Search, Upload } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import {
  FlashMessage,
  StatusBadge,
  formatDateTime,
  inputClass,
  useFlash,
} from "@/components/admin/shared/ui";
import { liveMcqs, liveTopics } from "@/lib/admin/content-stats";
import { difficultyLabels, difficulties, type Difficulty } from "@/lib/admin/content-store";
import { groupDuplicates } from "@/lib/admin/mcq-utils";
import { optionLabels } from "@/lib/mcq";
import { toBanglaNumber } from "@/lib/pricing";
import type { ContentStatus } from "@/lib/subjects-data";

const PAGE_SIZE = 25;
const ALL = "all";

type StatusFilter = "all" | ContentStatus;
type LinkFilter = "all" | "inExam" | "noExam";
type FlagFilter = "all" | "noTopic" | "duplicate";
type SortKey = "recent" | "text";

const chipClass = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm transition-colors ${
    active ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"
  }`;

export function McqAdminList() {
  const content = useAdminContent();
  const { state } = content;
  const { flash, notify } = useFlash();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [subjectFilter, setSubjectFilter] = useState(ALL);
  const [topicFilter, setTopicFilter] = useState(ALL);
  const [difficultyFilter, setDifficultyFilter] = useState<string>(ALL);
  const [linkFilter, setLinkFilter] = useState<LinkFilter>("all");
  const [flagFilter, setFlagFilter] = useState<FlagFilter>("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkTopic, setBulkTopic] = useState("");

  const mcqs = useMemo(() => liveMcqs(state), [state]);
  const topics = useMemo(() => liveTopics(state), [state]);
  const topicSlugSet = useMemo(() => new Set(topics.map((t) => t.slug)), [topics]);
  const duplicateIds = useMemo(
    () => new Set(groupDuplicates(mcqs).flatMap((group) => group.items.map((m) => m.id))),
    [mcqs],
  );
  const subjectsSorted = useMemo(
    () => [...state.subjects].sort((a, b) => a.order - b.order),
    [state.subjects],
  );

  // ফিল্টার বদলালে তালিকা আবার শুরু থেকে দেখানো হবে
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, status, subjectFilter, topicFilter, difficultyFilter, linkFilter, flagFilter, sort]);

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const term = search.trim().toLowerCase();
  const filtered = mcqs.filter((m) => {
    if (status !== "all" && m.status !== status) return false;
    if (subjectFilter !== ALL && m.primarySubjectSlug !== subjectFilter) return false;
    if (topicFilter !== ALL && !m.topicSlugs.includes(topicFilter)) return false;
    if (difficultyFilter !== ALL && m.difficulty !== difficultyFilter) return false;
    if (linkFilter === "inExam" && m.examLinks.length === 0) return false;
    if (linkFilter === "noExam" && m.examLinks.length > 0) return false;
    if (flagFilter === "noTopic" && m.topicSlugs.some((s) => topicSlugSet.has(s))) return false;
    if (flagFilter === "duplicate" && !duplicateIds.has(m.id)) return false;
    if (term) {
      const haystack = `${m.text} ${m.options.join(" ")} ${m.explanation} ${m.tags.join(" ")} ${m.source} ${m.id}`;
      if (!haystack.toLowerCase().includes(term)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) =>
    sort === "text"
      ? a.text.localeCompare(b.text, "bn")
      : b.updatedAt - a.updatedAt || a.text.localeCompare(b.text, "bn"),
  );
  const shown = sorted.slice(0, visibleCount);

  // ফিল্টারের বাইরে চলে যাওয়া MCQ নির্বাচন থেকে বাদ
  const filteredIds = new Set(filtered.map((m) => m.id));
  const activeSelected = selected.filter((id) => filteredIds.has(id));
  const allShownSelected = shown.length > 0 && shown.every((m) => activeSelected.includes(m.id));

  const counts = {
    all: mcqs.length,
    published: mcqs.filter((m) => m.status === "published").length,
    draft: mcqs.filter((m) => m.status === "draft").length,
    closed: mcqs.filter((m) => m.status === "closed").length,
  };
  const statusOptions: { id: StatusFilter; label: string; count: number }[] = [
    { id: "all", label: "সব", count: counts.all },
    { id: "published", label: "প্রকাশিত", count: counts.published },
    { id: "draft", label: "Draft", count: counts.draft },
    { id: "closed", label: "বন্ধ", count: counts.closed },
  ];

  const hasFilter =
    term !== "" ||
    status !== "all" ||
    subjectFilter !== ALL ||
    topicFilter !== ALL ||
    difficultyFilter !== ALL ||
    linkFilter !== "all" ||
    flagFilter !== "all" ||
    sort !== "recent";

  const resetFilters = () => {
    setSearch("");
    setStatus("all");
    setSubjectFilter(ALL);
    setTopicFilter(ALL);
    setDifficultyFilter(ALL);
    setLinkFilter("all");
    setFlagFilter("all");
    setSort("recent");
  };

  const subjectName = (slug: string) => state.subjects.find((s) => s.slug === slug)?.name ?? slug;

  const toggleSelect = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleAllShown = () => {
    const shownIds = shown.map((m) => m.id);
    setSelected((prev) =>
      allShownSelected
        ? prev.filter((id) => !shownIds.includes(id))
        : Array.from(new Set([...prev, ...shownIds])),
    );
  };

  const runBulkStatus = (next: ContentStatus, okText: string) => {
    const outcome = content.bulkSetMcqStatus(activeSelected, next);
    notify(outcome, okText);
    if (outcome.ok) setSelected([]);
  };

  const runBulkTopic = () => {
    if (!bulkTopic) return;
    const outcome = content.bulkAddTopic(activeSelected, bulkTopic);
    notify(outcome, "টপিক যুক্ত হয়েছে");
    if (outcome.ok) {
      setSelected([]);
      setBulkTopic("");
    }
  };

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">MCQ ভান্ডার</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(mcqs.length)}টি MCQ। একটি প্রশ্ন একবার তৈরি হয়ে একাধিক টপিক ও পরীক্ষায় যুক্ত
            হতে পারে।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/mcq/duplicates"
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            <AlertTriangle size={14} /> ডুপ্লিকেট
            {duplicateIds.size > 0 && (
              <span className="rounded-full bg-amber-100 px-1.5 font-mono text-xs text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                {toBanglaNumber(duplicateIds.size)}
              </span>
            )}
          </Link>
          <span
            aria-disabled="true"
            title="ধাপ ১১(খ)-তে আসছে"
            className="flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground"
          >
            <Upload size={14} /> CSV ইমপোর্ট (শীঘ্রই)
          </span>
          <Link
            href="/admin/mcq/new"
            className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus size={15} /> নতুন MCQ
          </Link>
        </div>
      </div>

      <FlashMessage flash={flash} />

      {/* সার্চ ও ফিল্টার */}
      <div className="mb-4 space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="প্রশ্ন, অপশন, ব্যাখ্যা, ট্যাগ বা আইডিতে খুঁজুন..."
            aria-label="MCQ খুঁজুন"
            className={`${inputClass} pl-9`}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {statusOptions.map((option) => (
            <button
              key={option.id}
              onClick={() => setStatus(option.id)}
              aria-pressed={status === option.id}
              className={chipClass(status === option.id)}
            >
              {option.label} ({toBanglaNumber(option.count)})
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="মূল বিষয়"
            className={inputClass}
          >
            <option value={ALL}>সব বিষয়</option>
            {subjectsSorted.map((subject) => (
              <option key={subject.slug} value={subject.slug}>
                {subject.name}
              </option>
            ))}
          </select>
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            aria-label="টপিক"
            className={inputClass}
          >
            <option value={ALL}>সব টপিক</option>
            {topics.map((topic) => (
              <option key={topic.slug} value={topic.slug}>
                {topic.name}
              </option>
            ))}
          </select>
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            aria-label="কঠিনতা"
            className={inputClass}
          >
            <option value={ALL}>সব কঠিনতা</option>
            {difficulties.map((d: Difficulty) => (
              <option key={d || "none"} value={d}>
                {difficultyLabels[d]}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="সাজান"
            className={inputClass}
          >
            <option value="recent">সাম্প্রতিক বদল আগে</option>
            <option value="text">প্রশ্ন অনুযায়ী</option>
          </select>
          <select
            value={linkFilter}
            onChange={(e) => setLinkFilter(e.target.value as LinkFilter)}
            aria-label="বিগত পরীক্ষা"
            className={inputClass}
          >
            <option value="all">বিগত পরীক্ষায় থাকা-না-থাকা: সব</option>
            <option value="inExam">বিগত পরীক্ষায় আছে</option>
            <option value="noExam">বিগত পরীক্ষায় নেই</option>
          </select>
          <select
            value={flagFilter}
            onChange={(e) => setFlagFilter(e.target.value as FlagFilter)}
            aria-label="সমস্যা"
            className={inputClass}
          >
            <option value="all">সমস্যা: সব</option>
            <option value="noTopic">কোনো টপিকে যুক্ত নয়</option>
            <option value="duplicate">ডুপ্লিকেটের সন্দেহ</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{toBanglaNumber(sorted.length)}টি MCQ পাওয়া গেছে</span>
          {hasFilter && (
            <button onClick={resetFilters} className="flex items-center gap-1 text-primary hover:underline">
              <RotateCcw size={13} /> ফিল্টার মুছুন
            </button>
          )}
        </div>
      </div>

      {/* একসাথে একাধিক MCQ-র কাজ */}
      {activeSelected.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm">
          <strong className="mr-1">{toBanglaNumber(activeSelected.length)}টি নির্বাচিত:</strong>
          <button
            onClick={() => runBulkStatus("published", "প্রকাশ করা হয়েছে")}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            প্রকাশ করুন
          </button>
          <button
            onClick={() => runBulkStatus("draft", "Draft-এ ফেরানো হয়েছে")}
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            Draft করুন
          </button>
          <button
            onClick={() => runBulkStatus("closed", "বন্ধ করা হয়েছে")}
            className="rounded-lg border border-red-300 bg-card px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30"
          >
            বন্ধ করুন
          </button>

          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />

          <select
            value={bulkTopic}
            onChange={(e) => setBulkTopic(e.target.value)}
            aria-label="যে টপিকে যুক্ত করবেন"
            className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs outline-none focus:border-primary"
          >
            <option value="">টপিক বেছে নিন</option>
            {topics.map((topic) => (
              <option key={topic.slug} value={topic.slug}>
                {topic.name}
              </option>
            ))}
          </select>
          <button
            onClick={runBulkTopic}
            disabled={!bulkTopic}
            className="rounded-lg border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            টপিকে যুক্ত করুন
          </button>

          <button
            onClick={() => setSelected([])}
            className="ml-auto text-xs text-muted-foreground hover:underline"
          >
            নির্বাচন মুছুন
          </button>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          কোনো MCQ পাওয়া যায়নি।
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allShownSelected}
                    onChange={toggleAllShown}
                    aria-label="দেখানো সব নির্বাচন"
                    className="accent-[var(--primary)]"
                  />
                </th>
                <th className="px-2 py-3 font-medium">প্রশ্ন</th>
                <th className="px-3 py-3 font-medium">সঠিক উত্তর</th>
                <th className="px-3 py-3 font-medium">মূল বিষয়</th>
                <th className="px-3 py-3 font-medium">টপিক</th>
                <th className="px-3 py-3 text-center font-medium">পরীক্ষা</th>
                <th className="px-3 py-3 font-medium">কঠিনতা</th>
                <th className="px-3 py-3 font-medium">অবস্থা</th>
                <th className="px-3 py-3 font-medium">সর্বশেষ বদল</th>
                <th className="px-4 py-3 text-right font-medium">কাজ</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => {
                const topicNames = m.topicSlugs
                  .map((slug) => topics.find((t) => t.slug === slug)?.name)
                  .filter((name): name is string => Boolean(name));
                return (
                  <tr key={m.id} className="border-b border-border align-top last:border-0">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={activeSelected.includes(m.id)}
                        onChange={() => toggleSelect(m.id)}
                        aria-label="নির্বাচন"
                        className="accent-[var(--primary)]"
                      />
                    </td>
                    <td className="max-w-xs px-2 py-3">
                      <Link href={`/admin/mcq/${m.id}`} className="line-clamp-2 font-medium hover:text-primary">
                        {m.text}
                      </Link>
                      <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="font-mono text-xs text-muted-foreground">{m.id}</span>
                        {duplicateIds.has(m.id) && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                            ডুপ্লিকেট?
                          </span>
                        )}
                        {m.tags.slice(0, 2).map((tag) => (
                          <span key={tag} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                            #{tag}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-emerald-600 dark:text-emerald-400">
                      <span className="line-clamp-2">
                        {optionLabels[m.correctIndex]}. {m.options[m.correctIndex]}
                      </span>
                    </td>
                    <td className="px-3 py-3">{subjectName(m.primarySubjectSlug)}</td>
                    <td className="px-3 py-3">
                      {topicNames.length === 0 ? (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                          টপিক নেই
                        </span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {topicNames.slice(0, 2).map((name) => (
                            <span
                              key={name}
                              className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs"
                            >
                              {name}
                            </span>
                          ))}
                          {topicNames.length > 2 && (
                            <span className="text-xs text-muted-foreground">
                              +{toBanglaNumber(topicNames.length - 2)}
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center font-mono">{toBanglaNumber(m.examLinks.length)}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">
                      {difficultyLabels[m.difficulty]}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={m.status} />
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-muted-foreground">
                      {formatDateTime(m.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/mcq/${m.id}`}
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
      )}

      {sorted.length > visibleCount && (
        <button
          onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
          className="mt-4 w-full rounded-xl border border-border py-3 text-sm font-medium hover:bg-muted"
        >
          আরও দেখান ({toBanglaNumber(sorted.length - visibleCount)}টি বাকি)
        </button>
      )}
    </div>
  );
}