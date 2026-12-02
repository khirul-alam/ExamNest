// frontend/src/components/admin/topics/TopicUsagePanel.tsx
import { Link2 } from "lucide-react";
import type { TopicUsage } from "@/lib/admin/content-stats";
import { toBanglaNumber } from "@/lib/pricing";

type Props = {
  usage: TopicUsage;
  // সংক্ষিপ্ত রূপ (বন্ধ করা ও মোছার জানালার জন্য)
  compact?: boolean;
};

// "ব্যবহৃত হচ্ছে" প্যানেল: টপিকটি কোথায় কোথায় কাজে লাগছে
export function TopicUsagePanel({ usage, compact = false }: Props) {
  const stats = [
    { label: "বিষয়ে", value: usage.subjectCount },
    { label: "অধ্যায়ে যুক্ত", value: usage.places.length },
    { label: "MCQ", value: usage.mcqCount },
    { label: "বিগত পরীক্ষায়", value: usage.examCount },
  ];
  const subjectNames = Array.from(new Set(usage.places.map((p) => p.subject.name)));

  return (
    <div className="rounded-xl border border-border bg-muted/50 p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Link2 size={15} className="text-primary" /> ব্যবহৃত হচ্ছে
      </h3>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((item) => (
          <div key={item.label} className="flex flex-col-reverse rounded-lg bg-card px-2 py-2.5 text-center">
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd className="font-mono text-lg font-bold">{toBanglaNumber(item.value)}</dd>
          </div>
        ))}
      </dl>

      {subjectNames.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {subjectNames.map((name) => (
            <span key={name} className="rounded-full border border-border bg-card px-2 py-0.5 text-xs">
              {name}
            </span>
          ))}
        </div>
      )}

      {!compact && (
        <p className="mt-3 text-xs text-muted-foreground">
          শিক্ষার্থীর অগ্রগতি, বুকমার্ক ও নোটের সংখ্যা ব্যাকএন্ড যুক্ত হলে এখানে আসবে।
        </p>
      )}
      {compact && (
        <p className="mt-3 text-xs text-muted-foreground">
          শিক্ষার্থীর অগ্রগতি, বুকমার্ক ও নোটের সংখ্যা ব্যাকএন্ড যুক্ত হলে দেখানো হবে।
        </p>
      )}
    </div>
  );
}