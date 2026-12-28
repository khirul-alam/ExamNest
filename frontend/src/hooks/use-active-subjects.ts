// frontend/src/hooks/use-active-subjects.ts
// এডমিন প্যানেলের "সক্রিয়" টগল ইউজার সাইডে কার্যকর করতে পাবলিক API থেকে
// সক্রিয় বিষয়ের স্লাগ আনা হয়। API না পেলে (নির্ভরযোগ্যতা/অফলাইন) সব
// স্ট্যাটিক বিষয় সক্রিয় ধরা হবে — অ্যাপটি ভেঙে যাবে না।
import { useEffect, useState } from "react";
import { getApiSubjects } from "@/lib/api/public-content";

export function useActiveSubjects() {
  const [activeSlugs, setActiveSlugs] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getApiSubjects().then((res) => {
      if (!cancelled && res.ok) setActiveSlugs(res.data.subjects.map((s) => s.slug));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { activeSlugs, isReady: activeSlugs !== null };
}
