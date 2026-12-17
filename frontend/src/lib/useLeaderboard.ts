// frontend/src/lib/useLeaderboard.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";

export type LeaderboardTab = "daily" | "weekly" | "monthly" | "overall";

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  score: number;
  accuracy: number | null;
  streak: number;
};

export type LeaderboardResponse = {
  tab: LeaderboardTab;
  entries: LeaderboardEntry[];
};

export type MyPosition = {
  rank: number | null; // উইন্ডোতে attempt না থাকলে null
  score: number;
  pointsToNext: number; // আগের র‍্যাঙ্কে (rank-1) যাওয়ার জন্য আরও কত পয়েন্ট দরকার
  totalUsers: number;
};

export const LEADERBOARD_TABS: { id: LeaderboardTab; label: string }[] = [
  { id: "daily", label: "দৈনিক" },
  { id: "weekly", label: "সাপ্তাহিক" },
  { id: "monthly", label: "মাসিক" },
  { id: "overall", label: "সর্বোচ্চ" },
];

export function useLeaderboard() {
  const [tab, setTab] = useState<LeaderboardTab>("overall");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myPosition, setMyPosition] = useState<MyPosition | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async (currentTab: LeaderboardTab) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<LeaderboardResponse>(`/leaderboard?tab=${currentTab}&limit=10`);
      if (res.ok) {
        setEntries(res.data.entries);
        setTab(currentTab);
      } else {
        setError(res.message || "লিডারবোর্ড লোড করতে ব্যর্থ");
      }
    } catch {
      setError("নেটওয়ার্ক ত্রুটি");
    } finally {
      setLoading(false);
    }
  }, []);

  // আমার পজিশন: backend /leaderboard/my-rank থেকে আসে (লগদ-ইন ব্যবহারকারী)
  const loadMyPosition = useCallback(async (currentTab: LeaderboardTab) => {
    try {
      const res = await apiFetch<MyPosition>(`/leaderboard/my-rank?tab=${currentTab}`);
      if (res.ok && res.data) {
        setMyPosition(res.data);
      }
      // guest বা ব্যর্থ হলে myPosition null থেকে যায় — UI-তে "আপনার অবস্থান" লুকিয়ে থাকবে
    } catch {
      // নেটওয়ার্ক সমস্যা — কোনো এরর দেখানো হবে না
    }
  }, []);

  useEffect(() => {
    loadLeaderboard(tab);
    loadMyPosition(tab);
  }, [tab, loadLeaderboard, loadMyPosition]);

  const changeTab = useCallback(
    (newTab: LeaderboardTab) => {
      loadLeaderboard(newTab);
      loadMyPosition(newTab);
    },
    [loadLeaderboard, loadMyPosition],
  );

  return {
    tab,
    entries,
    myPosition,
    loading,
    error,
    changeTab,
    refresh: () => loadLeaderboard(tab),
  };
}
