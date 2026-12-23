import type { Metadata } from "next";
import { CorporateAdmin } from "@/components/admin/corporate/CorporateAdmin";

export const metadata: Metadata = { title: "কর্পোরেট" };

export default function AdminCorporatePage() {
  return <CorporateAdmin />;
}
