// frontend/src/app/admin/mcq/page.tsx
import type { Metadata } from "next";
import { McqAdminList } from "@/components/admin/mcq/McqAdminList";

export const metadata: Metadata = { title: "MCQ ভান্ডার" };

export default function AdminMcqPage() {
  return <McqAdminList />;
}