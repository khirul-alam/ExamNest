// frontend/src/app/admin/mcq/import/page.tsx
import type { Metadata } from "next";
import { McqImport } from "@/components/admin/mcq/McqImport";

export const metadata: Metadata = { title: "CSV ইমপোর্ট" };

export default function AdminMcqImportPage() {
  return <McqImport />;
}