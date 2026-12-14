// frontend/src/app/admin/current-affairs/page.tsx
import type { Metadata } from "next";
import { CurrentAffairsAdmin } from "@/components/admin/current-affairs/CurrentAffairsAdmin";

export const metadata: Metadata = { title: "কারেন্ট অ্যাফেয়ার্স" };

export default function AdminCurrentAffairsPage() {
  return <CurrentAffairsAdmin />;
}
