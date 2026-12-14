// frontend/src/app/admin/jobs/page.tsx
import type { Metadata } from "next";
import { JobsAdmin } from "@/components/admin/jobs/JobsAdmin";

export const metadata: Metadata = { title: "চাকরির বিজ্ঞপ্তি" };

export default function AdminJobsPage() {
  return <JobsAdmin />;
}
