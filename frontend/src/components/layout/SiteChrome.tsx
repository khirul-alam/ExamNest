// frontend/src/components/layout/SiteChrome.tsx
"use client";

import { usePathname } from "next/navigation";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { NoticeBar } from "./NoticeBar";

// সাধারণ সাইটের নোটিশ বার, Navbar ও Footer। Admin-এর পেজ ও Admin লগইনে এগুলো আসে না,
// কারণ Admin-এর নিজস্ব লেআউট আছে।
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const inAdmin = pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/admin-login";
  if (inAdmin) return <>{children}</>;

  return (
    <>
      <NoticeBar />
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}