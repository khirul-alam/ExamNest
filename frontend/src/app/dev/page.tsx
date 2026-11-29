// frontend/src/app/dev/admin-login/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPreviewLogin } from "@/components/dev/AdminPreviewLogin";

export const metadata: Metadata = {
  title: "Admin প্রিভিউ প্রবেশ",
  robots: { index: false, follow: false },
};

export default function AdminPreviewLoginPage() {
  // লাইভ সাইটে এই পেজ নেই (শুধু ডেভেলপমেন্টে খোলে)
  if (process.env.NODE_ENV !== "development") notFound();

  return <AdminPreviewLogin />;
}