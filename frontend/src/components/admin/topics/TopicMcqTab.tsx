// frontend/src/components/admin/topics/TopicMcqTab.tsx
"use client";

import Link from "next/link";
import { Info, Plus } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { StatusBadge } from "@/components/admin/shared/ui";
import { liveMcqs } from "@/lib/admin/content-stats";
import { optionLabels } from "@/lib/mcq";
import { toBanglaNumber } from "@/lib/pricing";

// এই টপিকে যুক্ত MCQ-র তালিকা। সম্পাদনা ও নতুন MCQ বানানো MCQ ভান্ডারে হয়।
export function TopicMcqTab({ topicSlug }: { topicSlug: string }) {
  const { state } = useAdminContent();
  const questions = liveMcqs(state).filter((m) => m.topicSlugs.includes(topicSlug));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="flex flex-1 items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-xs text-muted-foreground">
          <Info size={14} className="mt-0.5 shrink-0" />
          <span>
            MCQ একটি কেন্দ্রীয় ভান্ডারে থাকে এবং একাধিক জায়গায় ব্যবহৃত হয়। টপিক বন্ধ করার সময় টিক দিলে
            শুধু সেই MCQ বন্ধ হয় যা শুধু এই টপিকে যুক্ত এবং কোনো বিগত পরীক্ষায় নেই।
          </span>
        </p>
        <Link
          href={`/admin/mcq/new?topic=${encodeURIComponent(topicSlug)}`}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={14} /> এই টপিকে নতুন MCQ
        </Link>
      </div>

      {questions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          এই টপিকে এখনও কোনো MCQ যুক্ত নেই।
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-medium">প্রশ্ন</th>
                <th className="px-3 py-3 font-medium">সঠিক উত্তর</th>
                <th className="px-3 py-3 font-medium">অবস্থা</th>
                <th className="px-3 py-3 text-center font-medium">বিগত পরীক্ষায়</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((question) => (
                <tr key={question.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/mcq/${question.id}`}
                      className="line-clamp-2 font-medium hover:text-primary"
                    >
                      {question.text}
                    </Link>
                    <span className="font-mono text-xs text-muted-foreground">{question.id}</span>
                  </td>
                  <td className="px-3 py-3 text-emerald-600 dark:text-emerald-400">
                    {optionLabels[question.correctIndex]}. {question.options[question.correctIndex]}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={question.status} />
                  </td>
                  <td className="px-3 py-3 text-center font-mono">
                    {toBanglaNumber(question.examLinks.length)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}