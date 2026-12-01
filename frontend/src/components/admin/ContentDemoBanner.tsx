// frontend/src/components/admin/ContentDemoBanner.tsx
"use client";

import { useEffect, useState } from "react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";

// Admin-এর পরিবর্তন যে এখনও শিক্ষার্থীর সাইটে যায় না, সেটি জানানো এবং ডেমো ডাটায় ফেরার বোতাম
export function ContentDemoBanner() {
  const { resetDemo } = useAdminContent();
  const [confirm, setConfirm] = useState(false);

  // নিশ্চিত করার সুযোগ ৪ সেকেন্ড পর নিজে বাতিল হয়
  useEffect(() => {
    if (!confirm) return;
    const timer = setTimeout(() => setConfirm(false), 4000);
    return () => clearTimeout(timer);
  }, [confirm]);

  const handleReset = () => {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    resetDemo();
    setConfirm(false);
  };

  return (
    <div className="mx-auto mb-4 flex max-w-7xl flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs">
      <span>
        ডেমো: এখানকার পরিবর্তন শুধু এই ব্রাউজারে জমা থাকে, শিক্ষার্থীর সাইটে এখনও প্রভাব ফেলে না।
        ব্যাকএন্ড যুক্ত হলে সত্যিই প্রকাশ হবে।
      </span>
      <button
        onClick={handleReset}
        className="rounded-md border border-border bg-card px-3 py-1 font-medium hover:bg-muted"
      >
        {confirm ? "নিশ্চিত? আবার চাপুন" : "ডেমো ডাটায় ফিরুন"}
      </button>
    </div>
  );
}