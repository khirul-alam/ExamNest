// frontend/src/app/admin/topics/page.tsx
import type { Metadata } from "next";
import { TopicsAdminList } from "@/components/admin/topics/TopicsAdminList";

export const metadata: Metadata = { title: "টপিক লাইব্রেরি" };

export default function AdminTopicsPage() {
  return <TopicsAdminList />;
}