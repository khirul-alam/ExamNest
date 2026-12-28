// frontend/src/app/(auth)/register/page.tsx
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { apiFetch } from "@/lib/api/client";
import { formatTaka, premiumPlans } from "@/lib/pricing";

export const metadata: Metadata = { title: "রেজিস্ট্রেশন" };

type Props = {
  searchParams: Promise<{ plan?: string }>;
};

export default async function RegisterPage({ searchParams }: Props) {
  const { plan } = await searchParams;

  // ?plan=premium-3m এভাবে এলে নির্বাচিত প্ল্যান দেখানো হয়
  // প্ল্যানের live দাম DB থেকে; না পেলে static fallback
  const planId = plan?.startsWith("premium-") ? plan.slice("premium-".length) : null;
  const staticPlan = premiumPlans.find((p) => `premium-${p.id}` === plan);

  let livePrice: number | null = null;
  let liveLabel: string | null = null;
  if (planId) {
    const res = await apiFetch<{ items: { id: string; label: string; price: number }[] }>(
      "/api/public/plans",
    ).catch(() => ({ ok: false } as const));
    if (res.ok) {
      const p = res.data.items.find((item) => item.id === planId);
      if (p) {
        livePrice = p.price;
        liveLabel = p.label;
      }
    }
  }
  const selectedPrice = livePrice ?? staticPlan?.price ?? null;
  const selectedLabel = liveLabel ?? staticPlan?.label ?? null;

  return (
    <AuthCard
      title="নতুন অ্যাকাউন্ট তৈরি করুন"
      subtitle="৭ দিনের ফ্রি অ্যাকাউন্ট দিয়ে শুরু করুন"
    >
      {selectedPrice != null && selectedLabel != null && (
        <div className="mb-5 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-center text-sm">
          নির্বাচিত প্ল্যান: <strong>প্রিমিয়াম {selectedLabel}</strong> (
          {formatTaka(selectedPrice)})
          <div className="mt-0.5 text-xs text-muted-foreground">
            অ্যাকাউন্ট খোলার পর পেমেন্ট সম্পন্ন করতে হবে
          </div>
        </div>
      )}
      <RegisterForm />
    </AuthCard>
  );
}