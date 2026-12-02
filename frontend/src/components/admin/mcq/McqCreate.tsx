// frontend/src/components/admin/mcq/McqCreate.tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { McqForm } from "./McqForm";

export function McqCreate({ initialTopicSlug }: { initialTopicSlug?: string }) {
  const content = useAdminContent();
  const router = useRouter();

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link
          href="/admin/mcq"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={14} /> সব MCQ
        </Link>
        <h1 className="font-display text-2xl font-bold">নতুন MCQ</h1>
        <p className="text-sm text-muted-foreground">
          একবার তৈরি করলেই এটি যেকোনো টপিক বা বিগত পরীক্ষায় যুক্ত করা যায়, আবার লিখতে হয় না।
        </p>
      </div>

      <McqForm
        mode="create"
        initialTopicSlug={initialTopicSlug}
        submitLabel="MCQ তৈরি করুন"
        onSubmit={content.createMcq}
        onSuccess={(outcome) => {
          if (outcome.ok && outcome.slug) router.push(`/admin/mcq/${outcome.slug}`);
        }}
      />
    </div>
  );
}