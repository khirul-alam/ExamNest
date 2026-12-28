// backend/src/modules/content/public.routes.ts
import { Router } from "express";
import * as subjects from "./subject.service.js";
import * as chapters from "./chapter.service.js";
import * as topics from "./topic.service.js";
import * as mcqs from "./mcq.service.js";
import * as placements from "./placement.service.js";

export const publicContentRouter = Router();

// পাবলিকলি শুধু সক্রিয় সাবজেক্ট দেখা যাবে
publicContentRouter.get("/subjects", async (_req, res) => {
  res.json({ subjects: await subjects.listActiveSubjects() });
});

// পাবলিকলি সক্রিয় সাবজেক্টের চ্যাপ্টার দেখা যাবে
publicContentRouter.get("/chapters", async (req, res) => {
  const subjectSlug = typeof req.query.subjectSlug === "string" ? req.query.subjectSlug : undefined;
  const activeSlugs = await subjects.listActiveSubjectSlugs();

  if (subjectSlug && !activeSlugs.includes(subjectSlug)) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "চ্যাপ্টার পাওয়া যায়নি" } });
    return;
  }

  const found = await chapters.listChapters(subjectSlug);
  const active = new Set(activeSlugs);
  res.json({ chapters: found.filter((c) => active.has(c.subjectSlug)) });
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
// পাবলিক বিষয়-তালিকা (কার্ড): সক্রিয় বিষয় + অধ্যায়/টপিক কাঠামো + MCQ সংখ্যা
publicContentRouter.get("/subjects/cards", async (_req, res) => {
  res.json({ cards: await subjects.listActiveSubjectCards() });
});

// পাবলিক বিষয় ডিটেইল: বিষয় + অধ্যায় + সক্রিয় টপিক (placement + visible অনুযায়ী)
publicContentRouter.get("/subjects/:slug", async (req, res) => {
  const slug = req.params.slug;
  const activeSlugs = await subjects.listActiveSubjectSlugs();
  if (!activeSlugs.includes(slug)) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "বিষয় পাওয়া যায়নি" } });
    return;
  }
  const subject = (await subjects.listActiveSubjects()).find((s: any) => s.slug === slug);
  const chs = await chapters.listChapters(slug);
  const activeSet = new Set(activeSlugs);
  const filteredChapters = chs.filter((c: any) => activeSet.has(c.subjectSlug));

  const chaptersWithTopics = await Promise.all(
    filteredChapters.map(async (c: any) => {
      const chapterPlacements = await placements.listPlacements(c.slug);
      const visible = chapterPlacements
        .filter((p: any) => p.visible)
        .sort((a: any, b: any) => a.order - b.order);

      const topicItems = await Promise.all(
        visible.map(async (p: any) => {
          let name = p.topicSlug;
          try {
            const detail = await topics.getTopicDetail(p.topicSlug);
            name = detail.topic?.name ?? name;
          } catch {
            /* keep slug as name */
          }
          const result = await mcqs.listMcqs({ topicSlug: p.topicSlug, page: 1, limit: 1 });
          return {
            slug: p.topicSlug,
            name,
            questionCount: result.total,
            order: p.order,
            primary: p.primary,
            visible: p.visible,
          };
        }),
      );

      return { ...c, topics: topicItems };
    }),
  );

  res.json({ subject, chapters: chaptersWithTopics });
});
