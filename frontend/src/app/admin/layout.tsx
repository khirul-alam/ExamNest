// frontend/src/app/admin/layout.tsx
import type { Metadata } from "next";
import { AdminContentProvider } from "@/components/admin/AdminContentProvider";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { ContentDemoBanner } from "@/components/admin/ContentDemoBanner";

// Admin পেজ সার্চ ইঞ্জিনে আসবে না
export const metadata: Metadata = {
  title: { default: "ExamNest Admin", template: "%s | ExamNest Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <AdminGate>
      <AdminContentProvider>
        <AdminShell>
          <ContentDemoBanner />
          {children}
        </AdminShell>
      </AdminContentProvider>
    </AdminGate>
  );
}