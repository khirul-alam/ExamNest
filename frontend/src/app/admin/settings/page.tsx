// frontend/src/app/admin/settings/page.tsx
import { SettingsAdmin } from "@/components/admin/settings/SettingsAdmin";

export const metadata = {
  title: "সেটিংস | অ্যাডমিন প্যানেল",
  description: "প্ল্যাটফর্মের সাধারণ তথ্য ও নিয়মের সেটিংস।",
};

export default function Page() {
  return <SettingsAdmin />;
}
