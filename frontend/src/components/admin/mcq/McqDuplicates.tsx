// frontend/src/components/admin/mcq/McqDuplicates.tsx
"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, Pencil } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { StatusBadge } from "@/components/admin/shared/ui";
import { liveMcqs } from "@/lib/admin/content-stats";
import { groupDuplicates } from "@/lib/admin/mcq-utils";
import { optionLabels } from "@/lib/mcq";
import { toBanglaNumber } from "@/lib/pricing";

export function McqDuplicates() {
  const content = useAdminContent();
  const { state } = content;

  const groups = useMemo(() => groupDuplicates(liveMcqs(state)), [state]);

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const subjectName = (slug: string) => state.subjects.find((s) => s.slug === slug)?.name ?? slug;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link
          href="/admin/mcq"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={14} /> সব MCQ
        </Link>
        <h1 className="font-display text-2xl font-bold">ডুপ্লিকেট শনাক্তকরণ</h1>
        <p className="text-sm text-muted-foreground">
          প্রশ্নের লেখা মিলিয়ে দেখা হয় (বাংলা-ইংরেজি সংখ্যা, ফাঁকা জায়গা ও যতিচিহ্ন উপেক্ষা করে)।
          একই প্রশ্ন বারবার সংরক্ষণ না করে একটিকে একাধিক টপিক ও পরীক্ষায় যুক্ত করুন।
        </p>
      </div>

      {groups.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-border bg-card p-8 text-sm text-emerald-600">
          <CheckCircle2 size={18} /> কোনো ডুপ্লিকেটের সন্দেহ পাওয়া যায়নি।
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(groups.length)}টি গুচ্ছে সন্দেহ আছে। যেগুলোতে সঠিক উত্তর ভিন্ন, সেগুলো আগে
            যাচাই করুন, কারণ একটিতে ভুল থাকতে পারে।
          </p>

          <div className="space-y-4">
            {groups.map((group, index) => (
              <section
                key={group.key}
                className={`rounded-xl border bg-card ${
                  group.conflict ? "border-red-300 dark:border-red-900" : "border-border"
                }`}
              >
                <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
                  <span className="font-mono text-xs text-muted-foreground">
                    গুচ্ছ {toBanglaNumber(index + 1)}
                  </span>
                  <span className="text-sm font-medium">{toBanglaNumber(group.items.length)}টি MCQ</span>
                  {group.sameOptions ? (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">অপশনও হুবহু এক</span>
                  ) : (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                      লেখা এক, অপশন ভিন্ন
                    </span>
                  )}
                  {group.conflict && (
                    <span className="flex items-center gap-1 rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                      <AlertTriangle size={11} /> সঠিক উত্তর ভিন্ন
                    </span>
                  )}
                </header>

                <ul className="divide-y divide-border">
                  {group.items.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="mb-1 flex flex-wrap items-center gap-2 text-sm font-medium">
                          {m.text} <StatusBadge status={m.status} />
                        </p>
                        <p className="mb-1 text-xs text-muted-foreground">
                          {m.options
                            .map(
                              (option, i) =>
                                `${optionLabels[i]}. ${option}${i === m.correctIndex ? " ✔" : ""}`,
                            )
                            .join("  ·  ")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{m.id}</span> · {subjectName(m.primarySubjectSlug)} ·
                          টপিক {toBanglaNumber(m.topicSlugs.length)}টি · বিগত পরীক্ষা{" "}
                          {toBanglaNumber(m.examLinks.length)}টি
                        </p>
                      </div>
                      <Link
                        href={`/admin/mcq/${m.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                      >
                        <Pencil size={12} /> সম্পাদনা
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            একটিকে রেখে বাকিগুলো বন্ধ বা মুছে দিন (বিগত পরীক্ষায় যুক্ত MCQ মোছা যায় না, বন্ধ করুন)।
            একাধিক MCQ-কে একটিতে মিলিয়ে ফেলার সুবিধা পরের পর্যায়ে আসবে।
          </p>
        </>
      )}
    </div>
  );
}