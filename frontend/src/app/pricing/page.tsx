// frontend/src/app/pricing/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { PricingSection } from "@/components/landing/PricingSection";
import { apiFetch } from "@/lib/api/client";

export const metadata: Metadata = {
  title: "প্রাইসিং",
  description: "ExamNest-এর ফ্রি, প্রিমিয়াম ও কর্পোরেট প্ল্যানের দাম ও সুবিধা",
};

export default async function PricingPage() {
  const settings = await apiFetch<{
    showFreePlan: boolean;
    showPremiumPlan: boolean;
    showCorporatePlan: boolean;
  }>("/api/public/settings").catch(() => ({ ok: false } as const));

  return (
    <>
      <PricingSection
        showFreePlan={settings.ok ? settings.data.showFreePlan : true}
        showPremiumPlan={settings.ok ? settings.data.showPremiumPlan : true}
        showCorporatePlan={settings.ok ? settings.data.showCorporatePlan : true}
      />
      <p className="pb-16 text-center text-sm text-muted-foreground">
        প্ল্যান নিয়ে প্রশ্ন আছে?{" "}
        <Link href="/faq" className="text-primary hover:underline">
          সাধারণ জিজ্ঞাসা দেখুন
        </Link>{" "}
        অথবা{" "}
        <Link href="/contact" className="text-primary hover:underline">
          আমাদের জানান
        </Link>
        ।
      </p>
    </>
  );
}
