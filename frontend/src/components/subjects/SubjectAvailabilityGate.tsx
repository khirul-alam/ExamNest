// frontend/src/components/subjects/SubjectAvailabilityGate.tsx
"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useActiveSubjects } from "@/hooks/use-active-subjects";

// এডমিন প্যানেল থেকে বিষয়টি নিষ্ক্রিয় করলেই স্ট্যাটিক পেজটি লুকিয়ে যায়
export function SubjectAvailabilityGate({ slug, children }: { slug: string; children: ReactNode }) {
  const { activeSlugs } = useActiveSubjects();

  if (activeSlugs && !activeSlugs.includes(slug)) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
        <p className="mb-3 text-sm text-muted-foreground">
          এই বিষয়টি সাময়িকভাবে বন্ধ আছে।
        </p>
        <Link href="/subjects" className="text-sm font-medium text-primary hover:underline">
          সব সক্রিয় বিষয় দেখুন
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
