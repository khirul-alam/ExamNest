// frontend/src/app/admin-login/page.tsx
import type { Metadata } from "next";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { AuthCard } from "@/components/auth/AuthCard";

// অ্যাডমিন লগইন সার্চ ইঞ্জিনে আসবে না এবং সাধারণ সাইটের কোথাও লিংক নেই
export const metadata: Metadata = {
  title: "Admin লগইন",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen flex-1 items-center bg-gradient-to-br from-emerald-50 via-teal-50 to-blue-50 px-4 py-12 dark:from-[#0c1520] dark:via-[#0f2218] dark:to-[#0c1520]">
      <AuthCard title="Admin লগইন" subtitle="শুধু অনুমোদিত অ্যাডমিনদের জন্য">
        <AdminLoginForm />
      </AuthCard>
    </div>
  );
}