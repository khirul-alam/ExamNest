// frontend/src/app/notifications/page.tsx
import type { Metadata } from "next";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { NotificationsView } from "@/components/notifications/NotificationsView";

export const metadata: Metadata = { title: "নোটিফিকেশন" };

export default function NotificationsPage() {
  return (
    <RequireLogin title="নোটিফিকেশন দেখতে লগইন করুন">
      <NotificationsView />
    </RequireLogin>
  );
}