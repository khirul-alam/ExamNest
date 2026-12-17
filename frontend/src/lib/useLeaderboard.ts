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
  rank: number;
  pointsToNext: number;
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

  // আমার পজিশন লোড করা (আসলে এটি attempt থেকে আসে)
  const loadMyPosition = useCallback(async (currentTab: LeaderboardTab) => {
    // আমার পজিশন সরাসরি API থেকে আসে না, সেটা backend-এ একটা আলাদা route দরকার
    // এখন পর্যন্ত ডেমো ডাটা ব্যবহার করব
    const demoPositions: Record<LeaderboardTab, MyPosition> = {
      daily: { rank: 57, pointsToNext: 12 },
      weekly: { rank: 42, pointsToNext: 4 },
      monthly: { rank: 38, pointsToNext: 30 },
      overall: { rank: 120, pointsToNext: 85 },
    };
    setMyPosition(demoPositions[currentTab]);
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