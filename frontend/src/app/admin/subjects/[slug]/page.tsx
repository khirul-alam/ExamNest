// frontend/src/app/admin/subjects/[slug]/page.tsx
import type { Metadata } from "next";
import { SubjectEditor } from "@/components/admin/subjects/SubjectEditor";

export const metadata: Metadata = { title: "বিষয় সম্পাদনা" };

type Props = { params: Promise<{ slug: string }> };

export default async function AdminSubjectEditPage({ params }: Props) {
  const { slug } = await params;
  return <SubjectEditor slug={slug} />;
}