// frontend/src/app/admin/notices/page.tsx
import type { Metadata } from "next";
import { NoticesAdmin } from "@/components/admin/notices/NoticesAdmin";

export const metadata: Metadata = {
  title: "ঘোষণা",
};

export default function AdminNoticesPage() {
  return <NoticesAdmin />;
}
