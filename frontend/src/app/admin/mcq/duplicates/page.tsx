// frontend/src/app/admin/mcq/duplicates/page.tsx
import type { Metadata } from "next";
import { McqDuplicates } from "@/components/admin/mcq/McqDuplicates";

export const metadata: Metadata = { title: "ডুপ্লিকেট MCQ" };

export default function AdminMcqDuplicatesPage() {
  return <McqDuplicates />;
}