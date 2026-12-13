// backend/src/modules/revision/revision.routes.ts
import { Router } from "express";
import { requireSession } from "../../middleware/require-session.js";
import { recordMcqAnswers, getDueRevisionMcqs, getAiRecommendations } from "./revision.service.js";

export const revisionRouter = Router();

// লগইন করা ব্যবহারকারী না হলে 401 (req.sessionUser সেট করবে)
revisionRouter.use(requireSession);

// পরীক্ষার বা প্র্যাকটিসের উত্তর সংরক্ষণ
revisionRouter.post("/record-answers", async (req, res) => {
  const userId = req.sessionUser!.id;
  const { answers } = req.body;
  if (!Array.isArray(answers)) {
    res.status(400).json({ error: { code: "INVALID_INPUT", message: "answers অ্যারে প্রদান করুন" } });
    return;
  }
  const result = await recordMcqAnswers(userId, answers);
  res.status(201).json(result);
});

// স্পেসড রিপিটিশন রিভিশনের জন্য ডিউ MCQ ফেচ
revisionRouter.get("/due", async (req, res) => {
  const userId = req.sessionUser!.id;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
  const result = await getDueRevisionMcqs(userId, limit);
  res.json(result);
});

// AI রেকমেন্ডেশন এবং দুর্বলতা এনালাইসিস
revisionRouter.get("/ai-recommendations", async (req, res) => {
  const userId = req.sessionUser!.id;
  const recommendations = await getAiRecommendations(userId);
  res.json(recommendations);
});
