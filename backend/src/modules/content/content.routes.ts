// backend/src/modules/content/content.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import * as chapters from "./chapter.service.js";
import type { Ctx } from "./content.ctx.js";
import * as schemas from "./content.schemas.js";
import * as placements from "./placement.service.js";
import * as subjects from "./subject.service.js";
import * as topics from "./topic.service.js";

// এই রাউটার /api/admin-এর ভেতরে বসে; অ্যাডমিন যাচাই বাইরে (admin.routes.ts) করা আছে।
// Express 5-এ async ফাংশনের ত্রুটি নিজে থেকেই ত্রুটি-হ্যান্ডলারে যায়।
export const contentRouter = Router();

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

// প্যারামিটার সবসময় একটি স্ট্রিং
const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// ---- বিষয় ----
contentRouter.get("/subjects", async (_req, res) => {
  res.json({ subjects: await subjects.listSubjects() });
});

contentRouter.post("/subjects", async (req, res) => {
  const body = schemas.createSubjectBody.parse(req.body);
  res.status(201).json({ subject: await subjects.createSubject(ctxOf(req), body) });
});

contentRouter.patch("/subjects/:slug", async (req, res) => {
  const body = schemas.updateSubjectBody.parse(req.body);
  res.json({ subject: await subjects.updateSubject(ctxOf(req), param(req, "slug"), body) });
});

contentRouter.post("/subjects/:slug/move", async (req, res) => {
  const { dir } = schemas.moveBody.parse(req.body);
  res.json({ subjects: await subjects.moveSubject(ctxOf(req), param(req, "slug"), dir) });
});

contentRouter.delete("/subjects/:slug", async (req, res) => {
  await subjects.deleteSubject(ctxOf(req), param(req, "slug"));
  res.status(204).end();
});

// ---- অধ্যায় ----
contentRouter.get("/chapters", async (req, res) => {
  const subjectSlug = typeof req.query.subjectSlug === "string" ? req.query.subjectSlug : undefined;
  res.json({ chapters: await chapters.listChapters(subjectSlug) });
});

contentRouter.post("/subjects/:slug/chapters", async (req, res) => {
  const body = schemas.createChapterBody.parse(req.body);
  res.status(201).json({ chapter: await chapters.addChapter(ctxOf(req), param(req, "slug"), body.name) });
});

contentRouter.patch("/chapters/:slug", async (req, res) => {
  const body = schemas.updateChapterBody.parse(req.body);
  res.json({ chapter: await chapters.updateChapter(ctxOf(req), param(req, "slug"), body) });
});

contentRouter.post("/chapters/:slug/move", async (req, res) => {
  const { dir } = schemas.moveBody.parse(req.body);
  res.json({ chapters: await chapters.moveChapter(ctxOf(req), param(req, "slug"), dir) });
});

contentRouter.delete("/chapters/:slug", async (req, res) => {
  await chapters.deleteChapter(ctxOf(req), param(req, "slug"));
  res.status(204).end();
});

// ---- সংযোগ (টপিক ↔ অধ্যায়) ----
contentRouter.get("/chapters/:slug/placements", async (req, res) => {
  res.json({ placements: await placements.listPlacements(param(req, "slug")) });
});

contentRouter.post("/chapters/:slug/placements", async (req, res) => {
  const body = schemas.addPlacementBody.parse(req.body);
  res
    .status(201)
    .json({ placement: await placements.addPlacement(ctxOf(req), param(req, "slug"), body.topicSlug) });
});

contentRouter.delete("/chapters/:slug/placements/:topicSlug", async (req, res) => {
  await placements.removePlacement(ctxOf(req), param(req, "slug"), param(req, "topicSlug"));
  res.status(204).end();
});

contentRouter.patch("/chapters/:slug/placements/:topicSlug", async (req, res) => {
  const { visible } = schemas.placementVisibleBody.parse(req.body);
  res.json({
    placement: await placements.setPlacementVisible(
      ctxOf(req),
      param(req, "slug"),
      param(req, "topicSlug"),
      visible,
    ),
  });
});

contentRouter.post("/chapters/:slug/placements/:topicSlug/move", async (req, res) => {
  const { dir } = schemas.moveBody.parse(req.body);
  res.json({
    placements: await placements.movePlacement(ctxOf(req), param(req, "slug"), param(req, "topicSlug"), dir),
  });
});

contentRouter.post("/chapters/:slug/placements/:topicSlug/primary", async (req, res) => {
  res.json({
    placements: await placements.setPrimaryPlacement(ctxOf(req), param(req, "slug"), param(req, "topicSlug")),
  });
});

// ---- টপিক ----
contentRouter.get("/topics", async (req, res) => {
  const query = schemas.listTopicsQuery.parse(req.query);
  res.json({ topics: await topics.listTopics(query) });
});

contentRouter.post("/topics", async (req, res) => {
  const body = schemas.createTopicBody.parse(req.body);
  res.status(201).json({ topic: await topics.createTopic(ctxOf(req), body) });
});

contentRouter.get("/topics/:slug", async (req, res) => {
  res.json(await topics.getTopicDetail(param(req, "slug")));
});

contentRouter.patch("/topics/:slug", async (req, res) => {
  const body = schemas.updateTopicBody.parse(req.body);
  res.json({ topic: await topics.updateTopic(ctxOf(req), param(req, "slug"), body) });
});

// বন্ধ করার জানালায় "এতগুলো MCQ-ও বন্ধ হবে" দেখানোর জন্য
contentRouter.get("/topics/:slug/closable-mcq-count", async (req, res) => {
  res.json({ count: await topics.countClosableMcqs(param(req, "slug")) });
});

contentRouter.post("/topics/:slug/status", async (req, res) => {
  const body = schemas.topicStatusBody.parse(req.body);
  res.json(
    await topics.setTopicStatus(ctxOf(req), param(req, "slug"), body.status, body.reason, body.alsoCloseMcqs),
  );
});

contentRouter.post("/topics/:slug/duplicate", async (req, res) => {
  res.status(201).json({ topic: await topics.duplicateTopic(ctxOf(req), param(req, "slug")) });
});

contentRouter.delete("/topics/:slug", async (req, res) => {
  await topics.deleteTopic(ctxOf(req), param(req, "slug"));
  res.status(204).end();
});