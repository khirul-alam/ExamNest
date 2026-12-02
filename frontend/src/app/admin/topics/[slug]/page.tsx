// frontend/src/app/admin/topics/[slug]/page.tsx
import type { Metadata } from "next";
import { TopicEditor } from "@/components/admin/topics/TopicEditor";

export const metadata: Metadata = { title: "টপিক সম্পাদনা" };

type Props = { params: Promise<{ slug: string }> };

export default async function AdminTopicEditPage({ params }: Props) {
  const { slug } = await params;
  return <TopicEditor slug={slug} />;
}