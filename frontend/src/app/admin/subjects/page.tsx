// frontend/src/app/admin/subjects/page.tsx
import type { Metadata } from "next";
import { SubjectsAdminList } from "@/components/admin/subjects/SubjectsAdminList";

export const metadata: Metadata = { title: "বিষয় ও অধ্যায়" };

export default function AdminSubjectsPage() {
  return <SubjectsAdminList />;
}