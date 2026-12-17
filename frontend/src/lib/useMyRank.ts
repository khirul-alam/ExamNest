// frontend/src/lib/useMyRank.ts
"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";

// লিডারবোর্ডের নিজের র‍্যাঙ্ক (সর্বোচ্চ ট্যাব)
export type MyRank = {
  rank: number | null; // উইন্ডোতে কোনো attempt না থাকলে null
  score: number;
  totalUsers: number;
};

export function useMyRank() {
  const [myRank, setMyRank] = useState<MyRank | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const res = await apiFetch<MyRank>(`/leaderboard/my-rank?tab=overall`);
      if (cancelled) return;
      if (res.ok && res.data) setMyRank(res.data);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { myRank };
}
