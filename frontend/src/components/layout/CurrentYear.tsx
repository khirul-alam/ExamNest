// frontend/src/components/layout/CurrentYear.tsx
"use client";

import { useEffect, useState } from "react";

// বর্তমান বছর ব্রাউজারে পেজ লোডের পর বসানো হয়।
// রেন্ডারের সময় new Date() চালালে Next.js প্রি-রেন্ডারের সময়ই বছর ঠিক করে ফেলে।
export function CurrentYear() {
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  // বছর বসার আগে জায়গা ধরে রাখা হয়, যাতে লেখা নড়ে না
  return <span className="inline-block min-w-[2.5ch]">{year ?? ""}</span>;
}