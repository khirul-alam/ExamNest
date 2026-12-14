// frontend/src/app/current-affairs/[id]/page.tsx
"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronRight, Loader2 } from "lucide-react";
import { getApiCurrentAffairsBySlug, apiCurrentAffairsToItem } from "@/lib/api/public-data";
import {
  categoryColors,
  getCurrentAffairsItem,
  type CurrentAffairsItem,
} from "@/lib/current-affairs-data";
import { formatBanglaDate } from "@/lib/format";

type Props = { params: Promise<{ id: string }> };

export default function CurrentAffairsDetailPage({ params }: Props) {
  const { id } = use(params);
  const [item, setItem] = useState<CurrentAffairsItem | null>(() => getCurrentAffairsItem(id) ?? null);
  const [loading, setLoading] = useState(!getCurrentAffairsItem(id));

  useEffect(() => {
    let active = true;
    getApiCurrentAffairsBySlug(id).then((res) => {
      if (!active) return;
      if (res.ok && res.data.item) {
        setItem(apiCurrentAffairsToItem(res.data.item));
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  if (!item) notFound();

  const color = categoryColors[item.category as keyof typeof categoryColors] ?? "#2563eb";

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <nav className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link href="/current-affairs" className="text-primary hover:underline">
          কারেন্ট অ্যাফেয়ার্স
        </Link>
        <ChevronRight size={14} />
        <span className="line-clamp-1 text-foreground">{item.title}</span>
      </nav>

      <article className="rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span
            className="rounded px-2 py-0.5 text-xs font-medium"
            style={{ backgroundColor: `${color}1a`, color }}
          >
            {item.category}
          </span>
          {item.important && (
            <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600 dark:bg-red-950/40">
              🔥 পরীক্ষার জন্য গুরুত্বপূর্ণ
            </span>
          )}
          <time dateTime={item.date} className="ml-auto font-mono text-xs text-muted-foreground">
            প্রকাশ: {formatBanglaDate(item.date)}
          </time>
        </div>

        <h1 className="mb-3 font-display text-2xl font-bold leading-snug">{item.title}</h1>
        <p className="mb-5 rounded-lg bg-muted px-4 py-3 text-sm font-medium leading-relaxed">
          {item.summary}
        </p>

        <div className="space-y-4">
          {item.detail.split("\n\n").map((paragraph) => (
            <p key={paragraph} className="text-sm leading-relaxed text-muted-foreground">
              {paragraph}
            </p>
          ))}
        </div>

        <p className="mt-6 border-t border-border pt-3 text-xs text-muted-foreground">
          সূত্র: {item.source}
        </p>
      </article>

      <Link
        href="/current-affairs"
        className="mt-8 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
      >
        <ArrowLeft size={14} /> সব খবরে ফিরে যান
      </Link>
    </div>
  );
}
