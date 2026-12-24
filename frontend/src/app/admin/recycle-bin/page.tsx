// frontend/src/app/admin/recycle-bin/page.tsx
import type { Metadata } from "next";
import { RecycleBinAdmin } from "@/components/admin/recycle-bin/RecycleBinAdmin";

export const metadata: Metadata = {
  title: "Recycle Bin",
};

export default function AdminRecycleBinPage() {
  return <RecycleBinAdmin />;
}
