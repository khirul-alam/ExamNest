// backend/src/modules/leaderboard/leaderboard.routes.ts
import { Router } from "express";
import { z } from "zod";
import { requireSession } from "../../middleware/require-session.js";
import * as leaderboard from "./leaderboard.service.js";

// পাবলিক লিডারবোর্ড: /api/leaderboard
export const leaderboardRouter = Router();

const tabSchema = z.enum(["daily", "weekly", "monthly", "overall"]);

leaderboardRouter.get("/", async (req, res) => {
  const parsed = tabSchema.safeParse(
    typeof req.query.tab === "string" ? req.query.tab : "overall",
  );
  const tab = parsed.success ? parsed.data : "overall";
  const limitRaw = typeof req.query.limit === "string" ? parseInt(req.query.limit, 10) : 10;
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 50) : 10;
  const entries = await leaderboard.getLeaderboard(tab, limit);
  res.json({ tab, entries });
});

// নিজের র‍্যাঙ্ক: কেবল লগদ-ইন ব্যবহারকারী (userId সেশন থেকে)
leaderboardRouter.get("/my-rank", requireSession, async (req, res) => {
  const parsed = tabSchema.safeParse(
    typeof req.query.tab === "string" ? req.query.tab : "overall",
  );
  const tab = parsed.success ? parsed.data : "overall";
  res.json(await leaderboard.getMyRank(req.sessionUser!.id, tab));
});
