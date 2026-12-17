// frontend/src/app/admin/model-tests/page.tsx
import type { Metadata } from "next";
import { ModelTestsAdmin } from "@/components/admin/model-tests/ModelTestsAdmin";

export const metadata: Metadata = { title: "মডেল টেস্ট" };

export default function AdminModelTestsPage() {
  return <ModelTestsAdmin />;
}
