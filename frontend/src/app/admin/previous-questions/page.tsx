// frontend/src/app/admin/previous-questions/page.tsx
import type { Metadata } from "next";
import { PreviousQuestionsAdmin } from "@/components/admin/previous-questions/PreviousQuestionsAdmin";

export const metadata: Metadata = { title: "বিগত প্রশ্ন" };

export default function AdminPreviousQuestionsPage() {
  return <PreviousQuestionsAdmin />;
}
