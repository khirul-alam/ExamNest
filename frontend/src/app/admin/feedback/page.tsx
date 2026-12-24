import type { Metadata } from "next";
import { ReportsFeedbackAdmin } from "@/components/admin/feedback/ReportsFeedbackAdmin";

export const metadata: Metadata = { title: "রিপোর্ট ও মতামত" };

export default function AdminFeedbackPage() {
  return <ReportsFeedbackAdmin />;
}
