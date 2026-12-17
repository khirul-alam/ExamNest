// frontend/src/lib/usePremiumStatus.ts
"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";

// ব্যাকএন্ডের /premium/status থেকে আসা shape
export type PremiumStatusView = {
  isPremium: boolean;
  isTrial: boolean;
  daysLeft: number;
  trialEndsAt: string | null;
  paidUntil: string | null;
};

export type UsePremiumStatus = {
  premium: PremiumStatusView | null; // null = লোড হচ্ছে
  loaded: boolean; // true = রিকোয়েস্ট শেষ (সফল বা ব্যর্থ)
};

export function usePremiumStatus(): UsePremiumStatus {
  const [premium, setPremium] = useState<PremiumStatusView | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const res = await apiFetch<PremiumStatusView>("/premium/status");
      if (cancelled) return;
      if (res.ok && res.data) setPremium(res.data);
      setLoaded(true);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { premium, loaded };
}
