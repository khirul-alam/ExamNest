// frontend/src/components/layout/SiteChrome.tsx
"use client";

import { usePathname } from "next/navigation";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { NoticeBar } from "./NoticeBar";
import { useAuthPreview } from "@/components/providers/AuthPreviewProvider";

// সাধারণ সাইটের নোটিশ বার, Navbar ও Footer। Admin-এ থাকলে (বা যাচাই চলার সময়) এগুলো আসে না,
// কারণ Admin-এর নিজস্ব লেআউট আছে। অ্যাডমিন না হলে সাধারণ সাইটের সাজেই 404 দেখায়।
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAdmin, isReady } = useAuthPreview();

  const inAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  if (inAdmin && (!isReady || isAdmin)) return <>{children}</>;

  return (
    <>
      <NoticeBar />
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}