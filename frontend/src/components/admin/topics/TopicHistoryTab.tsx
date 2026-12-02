// frontend/src/components/admin/topics/TopicHistoryTab.tsx
"use client";

import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { formatDateTime } from "@/components/admin/shared/ui";

// এই টপিকের সব পরিবর্তনের ইতিহাস (নতুন আগে)
export function TopicHistoryTab({ topicSlug }: { topicSlug: string }) {
  const { state } = useAdminContent();
  const entries = state.history.filter((h) => h.kind === "topic" && h.target === topicSlug);

  if (entries.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        এই টপিকে এখনও কোনো পরিবর্তন করা হয়নি।
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {entries.map((entry) => (
        <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
          <span>{entry.text}</span>
          <span className="font-mono text-xs text-muted-foreground">{formatDateTime(entry.at)}</span>
        </li>
      ))}
    </ul>
  );
}