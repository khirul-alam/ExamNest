// frontend/src/app/checkout/page.tsx
"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Crown, Loader2, ShoppingCart } from "lucide-react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { apiFetch } from "@/lib/api/client";
import { formatTaka, premiumPlans } from "@/lib/pricing";

type Order = {
  providerOrderId: string;
  planId: string;
  amount: number;
  status: string;
};

const VALID_PLAN_IDS = ["1m", "3m", "6m", "12m"];

function labelForPlanId(planId: string): string {
  return premiumPlans.find((p) => p.id === planId)?.label ?? planId;
}

// লগইন করা ইউজারের জন্য সরাসরি পেমেন্ট পেজ (নতুন অ্যাকাউন্ট ছাড়াই)
function CheckoutBody() {
  const searchParams = useSearchParams();
  const rawPlan = searchParams.get("plan") ?? "";
  const planId = rawPlan.startsWith("premium-")
    ? rawPlan.slice("premium-".length)
    : rawPlan;
  const valid = VALID_PLAN_IDS.includes(planId);

  const [order, setOrder] = useState<Order | null>(null);
  const [liveLabel, setLiveLabel] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!valid) return;
    setCreating(true);
    apiFetch<Order>("/api/payments/orders", { method: "POST", body: { planId } })
      .then((res) => {
        if (res.ok) setOrder(res.data);
        else setError(res.message);
      })
      .finally(() => setCreating(false));

    // live দাম/লেবেল DB থেকে (admin Settings-এ বদলালে সেটা দেখায়)
    apiFetch<{ items: { id: string; label: string }[] }>("/api/public/plans")
      .then((res) => {
        if (res.ok) {
          const p = res.data.items.find((i) => i.id === planId);
          if (p) setLiveLabel(p.label);
        }
      })
      .catch(() => {});
  }, [planId, valid]);

  const pay = async () => {
    if (!order) return;
    setConfirming(true);
    setError(null);
    const res = await apiFetch<Order>(
      `/api/payments/orders/${order.providerOrderId}/confirm-mock`,
      { method: "POST" },
    );
    if (res.ok) setOrder(res.data);
    else setError(res.message);
    setConfirming(false);
  };

  const planLabel = liveLabel ?? labelForPlanId(planId);
  const paid = order?.status === "paid";

  if (!valid) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <ShoppingCart size={32} className="mx-auto mb-3 text-primary" />
        <h1 className="font-display text-xl font-bold">পেমেন্ট পেজ</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          কোনো প্ল্যান নির্বাচিত হয়নি। প্রিসিং পেজ থেকে একটি প্রিমিয়াম প্ল্যান বেছে নিন।
        </p>
        <Link
          href="/#pricing"
          className="mt-6 inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          প্ল্যান বেছে নিন
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
      <div className="mb-5 flex items-center gap-2">
        <Crown size={20} className="text-accent" />
        <h1 className="font-display text-xl font-bold">প্রিমিয়াম পেমেন্ট</h1>
      </div>

      <div className="rounded-xl bg-muted p-5">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">নির্বাচিত প্ল্যান</span>
          <span className="font-display text-lg font-bold">
            প্রিমিয়াম {planLabel}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">মোট প্রদেয়</span>
          <span className="font-display text-2xl font-bold text-primary">
            {order ? formatTaka(order.amount) : "…"}
          </span>
        </div>
        {order && (
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>অর্ডার আইডি</span>
            <span className="font-mono">{order.providerOrderId}</span>
          </div>
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:border-red-800 dark:bg-red-950/40 dark:text-red-400">
          {error}
        </p>
      )}

      {paid ? (
        <div className="mt-6 text-center">
          <CheckCircle2 size={40} className="mx-auto mb-3 text-emerald-500" />
          <h2 className="font-display text-lg font-bold text-emerald-600 dark:text-emerald-400">
            পেমেন্ট সফল — প্রিমিয়াম চালু হয়েছে!
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            আপনার প্রিমিয়াম সুবিধা এখন সক্রিয়।
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              ড্যাশবোর্ডে যান
            </Link>
            <Link
              href="/#pricing"
              className="rounded-lg border border-border px-6 py-2.5 text-sm font-medium hover:opacity-90"
            >
              ফিরে যান
            </Link>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={pay}
          disabled={!order || confirming || creating}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {(creating || confirming) && <Loader2 size={16} className="animate-spin" />}
          {confirming ? "পেমেন্ট হচ্ছে…" : "এখনই পেমেন্ট করুন"}
        </button>
      )}

      <p className="mt-4 text-center text-xs text-muted-foreground">
        ডেভেলপমেন্ট মোড: পেমেন্ট মকভাবে কনফার্ম হয়; আসল গেটওয়ে (bKash/SSLCommerz) সংযোগের পর এই স্টেপটি বদলে যাবে।
      </p>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <RequireLogin title="পেমেন্ট করতে লগইন করুন">
        <Suspense
          fallback={
            <div className="flex justify-center py-24">
              <Loader2 className="animate-spin text-primary" />
            </div>
          }
        >
          <CheckoutBody />
        </Suspense>
      </RequireLogin>
    </div>
  );
}
