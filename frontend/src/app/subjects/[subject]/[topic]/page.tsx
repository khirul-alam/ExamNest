// frontend/src/app/subjects/[subject]/[topic]/page.tsx
import type { Metadata } from "next";
import { TopicPageClient } from "@/components/subjects/TopicPageClient";

type Props = { params: Promise<{ subject: string; topic: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic } = await params;
  return { title: topic };
}

export default async function TopicPage({ params }: Props) {
  const { subject, topic } = await params;
  return <TopicPageClient subjectSlug={subject} topicSlug={topic} />;
}