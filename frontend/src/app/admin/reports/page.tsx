// frontend/src/app/admin/reports/page.tsx
import type { Metadata } from "next";
import { ReportsAdmin } from "@/components/admin/reports/ReportsAdmin";

export const metadata: Metadata = {
  title: "রিপোর্ট",
};

export default function AdminReportsPage() {
  return <ReportsAdmin />;
}
