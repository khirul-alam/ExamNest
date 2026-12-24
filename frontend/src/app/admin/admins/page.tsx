// frontend/src/app/admin/admins/page.tsx
import type { Metadata } from "next";
import { AdminsAdmin } from "@/components/admin/admins/AdminsAdmin";

export const metadata: Metadata = {
  title: "অ্যাডমিন ও অনুমতি",
};

export default function AdminAdminsPage() {
  return <AdminsAdmin />;
}
