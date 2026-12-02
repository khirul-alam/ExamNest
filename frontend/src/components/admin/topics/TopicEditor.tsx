// frontend/src/components/admin/topics/TopicEditor.tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { StatusBadge } from "@/components/admin/shared/ui";
import { getTopicUsage, isPlacementVisible } from "@/lib/admin/content-stats";
import { toBanglaNumber } from "@/lib/pricing";
import { TopicContentForm } from "./TopicContentForm";
import { TopicHistoryTab } from "./TopicHistoryTab";
import { TopicMcqTab } from "./TopicMcqTab";
import { TopicStatusActions } from "./TopicStatusActions";
import { TopicUsageTab } from "./TopicUsageTab";

type Tab = "content" | "usage" | "mcq" | "history";

export function TopicEditor({ slug }: { slug: string }) {
  const content = useAdminContent();
  const [tab, setTab] = useState<Tab>("content");

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const { state } = content;
  const topic = state.topics.find((t) => t.slug === slug && !t.deletedAt);

  if (!topic) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-8 text-center">
        <h1 className="mb-2 font-display text-xl font-bold">টপিক পাওয়া যায়নি</h1>
        <p className="mb-4 text-sm text-muted-foreground">টপিকটি মুছে ফেলা হয়েছে বা ঠিকানাটি ভুল।</p>
        <Link href="/admin/topics" className="text-sm text-primary hover:underline">
          টপিক লাইব্রেরিতে ফিরে যান
        </Link>
      </div>
    );
  }

  const usage = getTopicUsage(state, topic.slug);
  const historyCount = state.history.filter((h) => h.kind === "topic" && h.target === topic.slug).length;

  // শিক্ষার্থী এখন কয়টি বিষয়ে এই টপিক দেখছে
  const visibleSubjects = new Set(
    usage.places.filter((p) => isPlacementVisible(state, p.placement)).map((p) => p.subject.slug),
  ).size;

  let learnerNote = "Draft: শিক্ষার্থী এই টপিক দেখে না।";
  if (topic.status === "closed") {
    learnerNote = "বন্ধ: শিক্ষার্থী এই টপিক দেখে না (সরাসরি লিংকে \"এই টপিক এখন বন্ধ\" পেজ আসে)।";
  } else if (topic.status === "published") {
    learnerNote =
      visibleSubjects > 0
        ? `শিক্ষার্থী এখন ${toBanglaNumber(visibleSubjects)}টি বিষয়ে এই টপিক দেখছে।`
        : "প্রকাশিত, কিন্তু কোনো বিষয়ে দৃশ্যমান নয়। অধ্যায়ে যুক্ত করুন বা লুকানো/বন্ধ অবস্থা দেখুন।";
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "content", label: "বিষয়বস্তু" },
    { id: "usage", label: "ব্যবহার ও সংযোগ", count: usage.places.length },
    { id: "mcq", label: "MCQ", count: usage.mcqCount },
    { id: "history", label: "ইতিহাস", count: historyCount },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link
          href="/admin/topics"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={14} /> সব টপিক
        </Link>
        <h1 className="flex flex-wrap items-center gap-3 font-display text-2xl font-bold">
          {topic.name} <StatusBadge status={topic.status} />
        </h1>
        <p className="font-mono text-xs text-muted-foreground">{topic.slug}</p>
        <p className="mt-1 text-sm text-muted-foreground">{learnerNote}</p>
      </div>

      {topic.status === "closed" && topic.closedReason && (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm dark:border-red-900 dark:bg-red-950/30">
          <strong>বন্ধ করার কারণ:</strong> {topic.closedReason}
        </p>
      )}

      <TopicStatusActions topic={topic} usage={usage} />

      <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted p-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === item.id ? "bg-card text-primary shadow" : "text-muted-foreground"
            }`}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="ml-1 font-mono text-xs">({toBanglaNumber(item.count)})</span>
            )}
          </button>
        ))}
      </div>

      {tab === "content" && (
        <TopicContentForm key={topic.slug} topic={topic} subjectCount={usage.subjectCount} />
      )}
      {tab === "usage" && <TopicUsageTab topic={topic} usage={usage} />}
      {tab === "mcq" && <TopicMcqTab topicSlug={topic.slug} />}
      {tab === "history" && <TopicHistoryTab topicSlug={topic.slug} />}
    </div>
  );
}