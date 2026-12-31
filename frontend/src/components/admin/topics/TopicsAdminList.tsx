// frontend/src/components/admin/topics/TopicsAdminList.tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Loader2, Pencil, Plus, RotateCcw, Search } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import {
  Field,
  FlashMessage,
  StatusBadge,
  formatDateTime,
  inputClass,
  useFlash,
} from "@/components/admin/shared/ui";
import { getTopicUsage, liveTopics } from "@/lib/admin/content-stats";
import { toBanglaNumber } from "@/lib/pricing";
import type { ContentStatus } from "@/lib/subjects-data";

type StatusFilter = "all" | ContentStatus;
type UsageFilter = "all" | "unplaced" | "shared" | "single";
type SortKey = "recent" | "name" | "mcq";

const chipClass = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm transition-colors ${
    active ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"
  }`;

export function TopicsAdminList() {
  const content = useAdminContent();
  const router = useRouter();
  const { flash, notify } = useFlash();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [usageFilter, setUsageFilter] = useState<UsageFilter>("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "" });

  const { state } = content;

  // প্রতিটি টপিকের সাথে তার ব্যবহারের তথ্য একবারই হিসাব (স্টেট বদলালে আবার)
  const rows = useMemo(
    () => liveTopics(state).map((topic) => ({ topic, usage: getTopicUsage(state, topic.slug) })),
    [state],
  );

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const term = search.trim().toLowerCase();
  const filtered = rows.filter(({ topic, usage }) => {
    if (status !== "all" && topic.status !== status) return false;
    if (usageFilter === "unplaced" && usage.places.length > 0) return false;
    if (usageFilter === "shared" && usage.subjectCount < 2) return false;
    if (usageFilter === "single" && usage.subjectCount !== 1) return false;
    if (subjectFilter !== "all" && !usage.places.some((p) => p.subject.slug === subjectFilter)) {
      return false;
    }
    if (term && !`${topic.name} ${topic.slug}`.toLowerCase().includes(term)) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sort === "name") return a.topic.name.localeCompare(b.topic.name, "bn");
    if (sort === "mcq") return b.usage.mcqCount - a.usage.mcqCount;
    return b.topic.updatedAt - a.topic.updatedAt || a.topic.name.localeCompare(b.topic.name, "bn");
  });

  const counts = {
    all: rows.length,
    published: rows.filter((r) => r.topic.status === "published").length,
    draft: rows.filter((r) => r.topic.status === "draft").length,
    closed: rows.filter((r) => r.topic.status === "closed").length,
  };

  const statusOptions: { id: StatusFilter; label: string; count: number }[] = [
    { id: "all", label: "সব", count: counts.all },
    { id: "published", label: "প্রকাশিত", count: counts.published },
    { id: "draft", label: "Draft", count: counts.draft },
    { id: "closed", label: "বন্ধ", count: counts.closed },
  ];

  const hasFilter =
    term !== "" || status !== "all" || usageFilter !== "all" || subjectFilter !== "all" || sort !== "recent";

  const resetFilters = () => {
    setSearch("");
    setStatus("all");
    setUsageFilter("all");
    setSubjectFilter("all");
    setSort("recent");
  };

  const handleNameChange = (name: string) => {
    setForm((f) => ({ ...f, name }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[a-z0-9-]+$/.test(form.slug)) {
      notify({ ok: false, message: "স্লাগ শুধুমাত্র ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন হতে পারে" });
      return;
    }
    const outcome = await content.createTopic(form);
    if (outcome.ok && outcome.slug) {
      router.push(`/admin/topics/${outcome.slug}`);
      return;
    }
    notify(outcome);
  };

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">টপিক লাইব্রেরি</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(rows.length)}টি টপিক। একটি টপিক একবার লিখে একাধিক বিষয়ের অধ্যায়ে যুক্ত করা যায়।
          </p>
        </div>
        <button
          onClick={() => setCreating((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> নতুন টপিক
        </button>
      </div>

      <FlashMessage flash={flash} />

      {creating && (
        <form
          onSubmit={handleCreate}
          className="mb-5 grid gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-2"
        >
          <Field label="টপিকের নাম" htmlFor="topic-name">
            <input
              id="topic-name"
              value={form.name}
              onChange={(e) => handleNameChange(e.target.value)}
              className={inputClass}
              placeholder="যেমন: ভাষা আন্দোলন"
            />
          </Field>
          <Field
            label="স্লাগ (URL-এর জন্য)"
            htmlFor="topic-slug"
            hint="ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন। পরে বদলানো যায় না"
          >
            <input
              id="topic-slug"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              className={`${inputClass} font-mono`}
              placeholder="language-movement"
            />
          </Field>
          <p className="text-xs text-muted-foreground md:col-span-2">
            নতুন টপিক Draft হিসেবে শুরু হয়। বিষয়বস্তু লিখে প্রকাশ করলে এবং কোনো অধ্যায়ে যুক্ত করলে
            তবেই শিক্ষার্থী দেখবে।
          </p>
          <div className="flex items-center gap-2 md:col-span-2">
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

      {/* সার্চ, ফিল্টার ও সাজানো */}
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
            placeholder="টপিকের নাম বা স্লাগ খুঁজুন..."
            aria-label="টপিক খুঁজুন"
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

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={usageFilter}
            onChange={(e) => setUsageFilter(e.target.value as UsageFilter)}
            aria-label="ব্যবহার অনুযায়ী"
            className={inputClass}
          >
            <option value="all">সব ব্যবহার</option>
            <option value="unplaced">কোথাও যুক্ত নয়</option>
            <option value="single">একটি বিষয়ে</option>
            <option value="shared">একাধিক বিষয়ে</option>
          </select>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="বিষয় অনুযায়ী"
            className={inputClass}
          >
            <option value="all">সব বিষয়</option>
            {[...state.subjects]
              .sort((a, b) => a.order - b.order)
              .map((subject) => (
                <option key={subject.slug} value={subject.slug}>
                  {subject.name}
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
            <option value="name">নাম অনুযায়ী</option>
            <option value="mcq">বেশি MCQ আগে</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{toBanglaNumber(sorted.length)}টি টপিক পাওয়া গেছে</span>
          {hasFilter && (
            <button onClick={resetFilters} className="flex items-center gap-1 text-primary hover:underline">
              <RotateCcw size={13} /> ফিল্টার মুছুন
            </button>
          )}
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          কোনো টপিক পাওয়া যায়নি।
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-medium">টপিক</th>
                <th className="px-3 py-3 font-medium">অবস্থা</th>
                <th className="px-3 py-3 font-medium">কোন বিষয়ে</th>
                <th className="px-3 py-3 text-center font-medium">MCQ</th>
                <th className="px-3 py-3 font-medium">সর্বশেষ বদল</th>
                <th className="px-4 py-3 text-right font-medium">কাজ</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(({ topic, usage }) => {
                const subjectNames = Array.from(new Set(usage.places.map((p) => p.subject.name)));
                return (
                  <tr key={topic.slug} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/admin/topics/${topic.slug}`} className="font-medium hover:text-primary">
                        {topic.name}
                      </Link>
                      <span className="block font-mono text-xs text-muted-foreground">{topic.slug}</span>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={topic.status} />
                    </td>
                    <td className="px-3 py-3">
                      {subjectNames.length === 0 ? (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                          কোথাও যুক্ত নয়
                        </span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {subjectNames.slice(0, 3).map((name) => (
                            <span
                              key={name}
                              className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs"
                            >
                              {name}
                            </span>
                          ))}
                          {subjectNames.length > 3 && (
                            <span className="text-xs text-muted-foreground">
                              +{toBanglaNumber(subjectNames.length - 3)}
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center font-mono">{toBanglaNumber(usage.mcqCount)}</td>
                    <td className="px-3 py-3 font-mono text-xs text-muted-foreground">
                      {formatDateTime(topic.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/topics/${topic.slug}`}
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
    </div>
  );
}