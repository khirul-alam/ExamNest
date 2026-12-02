// frontend/src/app/admin/mcq/new/page.tsx
import type { Metadata } from "next";
import { McqCreate } from "@/components/admin/mcq/McqCreate";

export const metadata: Metadata = { title: "নতুন MCQ" };

type Props = {
  // /admin/mcq/new?topic=স্লাগ হলে সেই টপিক আগে থেকে বাছা থাকে
  searchParams: Promise<{ topic?: string }>;
};

export default async function AdminMcqNewPage({ searchParams }: Props) {
  const { topic } = await searchParams;
  return <McqCreate initialTopicSlug={topic} />;
}