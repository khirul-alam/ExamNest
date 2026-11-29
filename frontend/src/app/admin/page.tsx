// frontend/src/app/admin/page.tsx
import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/dashboard/AdminDashboard";

export const metadata: Metadata = { title: "ড্যাশবোর্ড" };

export default function AdminDashboardPage() {
  return <AdminDashboard />;
}