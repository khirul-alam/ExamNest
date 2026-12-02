// frontend/src/app/admin/mcq/[id]/page.tsx
import type { Metadata } from "next";
import { McqEditor } from "@/components/admin/mcq/McqEditor";

export const metadata: Metadata = { title: "MCQ সম্পাদনা" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminMcqEditPage({ params }: Props) {
  const { id } = await params;
  return <McqEditor id={id} />;
}