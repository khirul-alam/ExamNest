import type { Metadata } from "next";
import { PaymentsAdmin } from "@/components/admin/payments/PaymentsAdmin";

export const metadata: Metadata = { title: "পেমেন্ট" };

export default function AdminPaymentsPage() {
  return <PaymentsAdmin />;
}
