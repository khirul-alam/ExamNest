// frontend/src/app/admin/[...slug]/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Hammer } from "lucide-react";
import { findAdminNavItem } from "@/lib/admin/nav";
import { toBanglaNumber } from "@/lib/pricing";

type Props = { params: Promise<{ slug: string[] }> };

// মেনুতে নেই এমন ঠিকানা 404, আছে কিন্তু এখনও তৈরি হয়নি এমনটি ভবিষ্যৎ সুবিধার তালিকা দেখায়
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = findAdminNavItem(`/admin/${slug.join("/")}`);
  return { title: item?.label ?? "অ্যাডমিন" };
}

export default async function AdminPlaceholderPage({ params }: Props) {
  const { slug } = await params;
  const item = findAdminNavItem(`/admin/${slug.join("/")}`);
  if (!item) notFound();

  const Icon = item.icon;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-xl border border-border bg-card p-8 text-center">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon size={26} />
        </span>
        <h1 className="mb-1 font-display text-2xl font-bold">{item.label}</h1>
        <p className="mb-4 text-sm text-muted-foreground">{item.description}</p>

        {item.step !== null && (
          <p className="mx-auto mb-6 inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs">
            <Hammer size={12} /> ধাপ {toBanglaNumber(item.step)}-এ তৈরি হবে
          </p>
        )}

        {item.features.length > 0 && (
          <div className="mb-6 rounded-lg bg-muted p-4 text-left">
            <p className="mb-2 text-sm font-semibold">এখানে যা থাকবে</p>
            <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
              {item.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </div>
        )}

        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={14} /> ড্যাশবোর্ডে ফিরে যান
        </Link>
      </div>
    </div>
  );
}