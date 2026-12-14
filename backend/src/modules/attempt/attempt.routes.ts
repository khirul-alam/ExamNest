// backend/src/modules/attempt/attempt.routes.ts
import { Router } from "express";
import { requireSession } from "../../middleware/require-session.js";
import * as schemas from "./attempt.schemas.js";
import * as attempts from "./attempt.service.js";

// এই রাউটার /api/attempts-এ বসবে; প্রতিটি অনুরোধে আসল সেশন বাধ্যতামূলক
export const attemptRouter = Router();

attemptRouter.use(requireSession);

// শেষ করা পরীক্ষার ফলাফল জমা (userId সেশন থেকে, body-তে নয়)
attemptRouter.post("/", async (req, res) => {
  const body = schemas.submitAttemptBody.parse(req.body);
  const attempt = await attempts.saveAttempt(req.sessionUser!.id, {
    title: body.title,
    mode: body.mode,
    subjectSlug: body.subjectSlug,
    topicSlug: body.topicSlug,
    total: body.total,
    correct: body.correct,
    wrong: body.wrong,
    skipped: body.skipped,
    score: body.score,
    percent: body.percent,
    passed: body.passed,
    durationSec: body.durationSec,
    reason: body.reason,
    violations: body.violations,
    startedAt: new Date(body.startedAt),
    finishedAt: new Date(body.finishedAt),
    questions: body.questions,
  });
  res.status(201).json({ attempt });
});

// সাম্প্রিক পরীক্ষার তালিকা
attemptRouter.get("/", async (req, res) => {
  const query = schemas.listAttemptsQuery.parse(req.query);
  res.json({ attempts: await attempts.listAttempts(req.sessionUser!.id, query.limit) });
});

// সামগ্রিক পরিসংখ্যান
attemptRouter.get("/stats", async (req, res) => {
  res.json(await attempts.getAttemptStats(req.sessionUser!.id));
});
