// frontend/src/app/subjects/[subject]/page.tsx
// frontend/src/app/subjects/[subject]/page.tsx
import type { Metadata } from "next";
import { SubjectPageClient } from "@/components/subjects/SubjectPageClient";

type Props = { params: Promise<{ subject: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject: slug } = await params;
  return { title: slug };
}

export default async function SubjectPage({ params }: Props) {
  const { subject: slug } = await params;
  return <SubjectPageClient slug={slug} />;
}