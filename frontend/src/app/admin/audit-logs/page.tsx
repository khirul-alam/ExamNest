// frontend/src/app/admin/audit-logs/page.tsx
import type { Metadata } from "next";
import { AuditLogAdmin } from "@/components/admin/audit-log/AuditLogAdmin";

export const metadata: Metadata = {
  title: "Audit Log",
};

export default function AdminAuditLogsPage() {
  return <AuditLogAdmin />;
}
