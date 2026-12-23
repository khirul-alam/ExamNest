// frontend/src/app/admin/users/page.tsx
import type { Metadata } from "next";
import { UsersAdmin } from "@/components/admin/users/UsersAdmin";

export const metadata: Metadata = { title: "ব্যবহারকারী" };

export default function AdminUsersPage() {
  return <UsersAdmin />;
}
