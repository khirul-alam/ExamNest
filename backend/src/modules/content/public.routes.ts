// backend/src/modules/content/public.routes.ts
import { Router } from "express";
import * as subjects from "./subject.service.js";
import * as chapters from "./chapter.service.js";
import * as topics from "./topic.service.js";
import * as mcqs from "./mcq.service.js";

export const publicContentRouter = Router();

// পাবলিকলি সব সাবজেক্ট দেখা যাবে
publicContentRouter.get("/subjects", async (_req, res) => {
  res.json({ subjects: await subjects.listSubjects() });
});

// পাবলিকলি সব চ্যাপ্টার দেখা যাবে
publicContentRouter.get("/chapters", async (req, res) => {
  const subjectSlug = typeof req.query.subjectSlug === "string" ? req.query.subjectSlug : undefined;
  res.json({ chapters: await chapters.listChapters(subjectSlug) });
});

// পাবলিকলি টপিক ডিটেইল দেখা যাবে
publicContentRouter.get("/topics/:slug", async (req, res) => {
  res.json(await topics.getTopicDetail(req.params.slug));
});

// পাবলিকলি টপিক ভিত্তিক প্রশ্ন ফেচ করা (এক্সাম সিস্টেমের জন্য)
publicContentRouter.get("/topics/:slug/mcqs", async (req, res) => {
  const result = await mcqs.listMcqs({ topicSlug: req.params.slug, page: 1, limit: 500 });
  res.json({ mcqs: result.items });
});