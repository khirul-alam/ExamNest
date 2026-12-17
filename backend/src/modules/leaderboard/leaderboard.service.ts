// backend/src/modules/leaderboard/leaderboard.service.ts
import mongoose from "mongoose";
import { getNativeDb } from "../../db/connect.js";
import { UserExamAttempt } from "../attempt/attempt.model.js";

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

const WINDOW_DAYS: Record<LeaderboardTab, number | null> = {
  daily: 1,
  weekly: 7,
  monthly: 30,
  overall: null,
};

function windowStart(tab: LeaderboardTab): Date | null {
  const days = WINDOW_DAYS[tab];
  if (days === null) return null;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return start;
}

// একজন ব্যবহারকারীর streak: পরপর কত দিন কতকিছু attempt হয়েছে (আজ থেকে গুনা)
function computeStreak(dates: Set<string>): number {
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  const key = (d: Date) => d.toISOString().slice(0, 10);
  // আজ না থাকলে গতকাল থেকে গুণা শুরু (আজ এখনো attempt না হলেও streak টিকে আছে)
  if (!dates.has(key(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (dates.has(key(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export type MyRank = {
  rank: number | null; // উইন্ডোতে কোনো attempt না থাকলে null
  score: number;
  pointsToNext: number; // আগের র‍্যাঙ্কে (rank-1) যাওয়ার জন্য আরও কত পয়েন্ট দরকার
  totalUsers: number;
};

// নিজের র‍্যাঙ্ক: একই উইন্ডোর সব ব্যবহারকারীকে স্কোরে ক্রমানুযায়ী সাজিয়ে নিজের অবস্থান
export async function getMyRank(userId: string, tab: LeaderboardTab): Promise<MyRank> {
  const start = windowStart(tab);
  const filter = start ? { finishedAt: { $gte: start } } : {};

  const agg = await UserExamAttempt.aggregate([
    { $match: filter },
    {
      $group: {
        _id: "$userId",
        score: { $sum: "$score" },
      },
    },
    { $sort: { score: -1 } },
  ]);

  const totalUsers = agg.length;
  const index = agg.findIndex((row) => String(row._id) === userId);

  if (index === -1) {
    return { rank: null, score: 0, pointsToNext: 0, totalUsers };
  }

  const myScore = Math.round(agg[index].score ?? 0);
  // rank-1-এ উঠতে যথেষ্ট এক পয়েন্ট বাড়তে হবে; শীর্ষে থাকলে ০
  const aheadScore = index === 0 ? 0 : Math.round(agg[index - 1].score ?? 0);
  const pointsToNext = index === 0 ? 0 : Math.max(0, aheadScore - myScore + 1);

  return { rank: index + 1, score: myScore, pointsToNext, totalUsers };
}

export async function getLeaderboard(tab: LeaderboardTab, limit = 10): Promise<LeaderboardEntry[]> {
  const start = windowStart(tab);
  const filter = start ? { finishedAt: { $gte: start } } : {};

  // প্রতি ব্যবহারকারীর স্কোর, সঠিক/ভুল এবং কত দিন active
  const agg = await UserExamAttempt.aggregate([
    { $match: filter },
    {
      $group: {
        _id: "$userId",
        score: { $sum: "$score" },
        correct: { $sum: "$correct" },
        answered: { $sum: { $add: ["$correct", "$wrong"] } },
        activeDays: {
          $addToSet: { $dateToString: { format: "%Y-%m-%d", date: "$finishedAt" } },
        },
      },
    },
    { $sort: { score: -1 } },
    { $limit: limit },
  ]);

  if (agg.length === 0) return [];

  // নাম আনার জন্য Better Auth-এর user কালেকশন
  const userIds = agg.map((a) => a._id);
  const { db } = getNativeDb();
  const users: Array<{ _id: mongoose.Types.ObjectId; name?: string }> = await db
    .collection("user")
    .find(
      { _id: { $in: userIds.map((id) => new mongoose.Types.ObjectId(String(id))) } },
      { projection: { _id: 1, name: 1 } },
    )
    .toArray();
  const nameById = new Map(users.map((u) => [String(u._id), u.name ?? "ব্যবহারকারী"]));

  return agg.map((row, index) => {
    const answered = row.answered ?? 0;
    return {
      rank: index + 1,
      userId: String(row._id),
      name: nameById.get(String(row._id)) ?? "ব্যবহারকারী",
      avatar: (nameById.get(String(row._id)) ?? "ব").charAt(0).toUpperCase(),
      score: Math.round(row.score ?? 0),
      accuracy: answered ? Math.round(((row.correct ?? 0) / answered) * 100) : null,
      streak: computeStreak(new Set(row.activeDays ?? [])),
    };
  });
}
