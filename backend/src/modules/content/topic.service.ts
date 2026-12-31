// backend/src/modules/content/topic.service.ts
import type { QueryFilter } from "mongoose";
import { writeAuditLog } from "../../lib/audit.js";
import { toBanglaNumber } from "../../lib/bangla.js";
import { Errors } from "../../lib/errors.js";
import { Chapter } from "./chapter.model.js";
import { ChapterTopic } from "./chapter-topic.model.js";
import type { Ctx } from "./content.ctx.js";
import { LIMITS, SLUG_MESSAGE_TOPIC, SLUG_RE } from "./content.limits.js";
import { Mcq, type McqDoc } from "./mcq.model.js";
import { Subject } from "./subject.model.js";
import { Topic } from "./topic.model.js";

export type TopicStatus = "draft" | "published" | "closed";

export type TopicPatch = Partial<{
  name: string;
  important: string;
  content: string;
  shortcut: string;
  bcsNote: string;
}>;

const notDeleted = { deletedAt: { $exists: false } };

const nameTooLong = () => Errors.rule(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);

// অনুমোদিত পরিবর্তন: Draft → প্রকাশিত, প্রকাশিত ↔ বন্ধ
const allowedStatus: Record<TopicStatus, TopicStatus[]> = {
  draft: ["published"],
  published: ["closed"],
  closed: ["published"],
};

// ---- তালিকা ও বিস্তারিত ----

export async function listTopics(filter: { q?: string; status?: TopicStatus }) {
  const query: Record<string, unknown> = { ...notDeleted };
  if (filter.status) query.status = filter.status;
  if (filter.q) {
    const escaped = filter.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { slug: { $regex: escaped, $options: "i" } },
    ];
  }
  const topics = await Topic.find(query).sort({ updatedAt: -1 }).lean();
  const slugs = topics.map((t) => t.slug);

  // প্রতিটি টপিক কতগুলো অধ্যায়ে যুক্ত ও কতগুলো MCQ আছে
  const [placementCounts, mcqCounts] = await Promise.all([
    ChapterTopic.aggregate<{ _id: string; count: number }>([
      { $match: { topicSlug: { $in: slugs } } },
      { $group: { _id: "$topicSlug", count: { $sum: 1 } } },
    ]),
    Mcq.aggregate<{ _id: string; count: number }>([
      { $match: { ...notDeleted, topicSlugs: { $in: slugs } } },
      { $unwind: "$topicSlugs" },
      { $match: { topicSlugs: { $in: slugs } } },
      { $group: { _id: "$topicSlugs", count: { $sum: 1 } } },
    ]),
  ]);
  const placementMap = new Map(placementCounts.map((r) => [r._id, r.count]));
  const mcqMap = new Map(mcqCounts.map((r) => [r._id, r.count]));

  return topics.map((t) => ({
    ...t,
    placementCount: placementMap.get(t.slug) ?? 0,
    mcqCount: mcqMap.get(t.slug) ?? 0,
  }));
}

export async function getTopicDetail(slug: string) {
  const topic = await Topic.findOne({ slug, ...notDeleted }).lean();
  if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");

  const placements = await ChapterTopic.find({ topicSlug: slug }).lean();
  const chapters = await Chapter.find({ slug: { $in: placements.map((p) => p.chapterSlug) } }).lean();
  const subjects = await Subject.find({ slug: { $in: chapters.map((c) => c.subjectSlug) } }).lean();
  const mcqCount = await Mcq.countDocuments({ ...notDeleted, topicSlugs: slug });

  return {
    topic,
    mcqCount,
    placements: placements.map((p) => {
      const chapter = chapters.find((c) => c.slug === p.chapterSlug);
      const subject = subjects.find((s) => s.slug === chapter?.subjectSlug);
      return {
        ...p,
        chapterName: chapter?.name ?? p.chapterSlug,
        subjectSlug: chapter?.subjectSlug,
        subjectName: subject?.name ?? chapter?.subjectSlug,
      };
    }),
  };
}

// ---- তৈরি ও সম্পাদনা ----

export async function createTopic(ctx: Ctx, input: { name: string; slug: string }) {
  const name = input.name.trim();
  const slug = input.slug.trim();

  if (!name) throw Errors.rule("টপিকের নাম লিখুন");
  if (name.length > LIMITS.name) throw nameTooLong();
  if (!SLUG_RE.test(slug)) throw Errors.rule(SLUG_MESSAGE_TOPIC);
  // মোছা টপিকের স্লাগও আটকে থাকে, যাতে পুনরুদ্ধারে গোলমাল না হয়
  if (await Topic.exists({ slug })) throw Errors.rule("এই স্লাগ আগে থেকেই আছে");

  const created = await Topic.create({ slug, name, status: "draft" });
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "topic.create",
    entityType: "topic",
    entityId: slug,
    after: created.toObject(),
  });
  return created.toObject();
}

export async function updateTopic(ctx: Ctx, slug: string, patch: TopicPatch) {
  const topic = await Topic.findOne({ slug, ...notDeleted });
  if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");
  const before = topic.toObject();

  const next = {
    name: (patch.name ?? topic.name).trim(),
    important: patch.important ?? topic.important ?? "",
    content: patch.content ?? topic.content ?? "",
    shortcut: patch.shortcut ?? topic.shortcut ?? "",
    bcsNote: patch.bcsNote ?? topic.bcsNote ?? "",
  };

  if (!next.name) throw Errors.rule("টপিকের নাম লিখুন");
  if (next.name.length > LIMITS.name) throw nameTooLong();
  if (next.content.length > LIMITS.content) {
    throw Errors.rule(`বিষয়বস্তু ${toBanglaNumber(LIMITS.content)} অক্ষরের বেশি হতে পারবে না`);
  }
  for (const part of [next.important, next.shortcut, next.bcsNote]) {
    if (part.length > LIMITS.section) {
      throw Errors.rule(`প্রতিটি অংশ ${toBanglaNumber(LIMITS.section)} অক্ষরের বেশি হতে পারবে না`);
    }
  }

  topic.set(next);
  await topic.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "topic.update",
    entityType: "topic",
    entityId: slug,
    // বিষয়বস্তু অনেক বড় হতে পারে, তাই লগে শুধু কোন ঘর বদলেছে তা রাখা হয়
    before: { name: before.name },
    after: { name: next.name, changedFields: Object.keys(patch) },
  });
  return topic.toObject();
}

// ---- অবস্থা বদল (Draft → প্রকাশিত, প্রকাশিত ↔ বন্ধ) ----

// টপিক বন্ধ করার সাথে যেসব প্রকাশিত MCQ-ও বন্ধ হবে: শুধু এই টপিকে যুক্ত এবং কোনো বিগত পরীক্ষায় নেই।
// (অন্য টপিক বা পরীক্ষায় কাজে লাগা MCQ খোলা থাকে)
function closableMcqFilter(topicSlug: string): QueryFilter<McqDoc> {
  return {
    ...notDeleted,
    status: "published",
    topicSlugs: { $size: 1, $all: [topicSlug] },
    examLinks: { $size: 0 },
  };
}

export async function countClosableMcqs(slug: string): Promise<number> {
  const topic = await Topic.exists({ slug, ...notDeleted });
  if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");
  return Mcq.countDocuments(closableMcqFilter(slug));
}

export async function setTopicStatus(
  ctx: Ctx,
  slug: string,
  status: TopicStatus,
  reason?: string,
  alsoCloseMcqs = false,
) {
  const topic = await Topic.findOne({ slug, ...notDeleted });
  if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");
  const before = topic.toObject();

  if (!allowedStatus[topic.status].includes(status)) {
    throw Errors.rule("এই অবস্থা থেকে সরাসরি এই অবস্থায় যাওয়া যায় না");
  }
  if (topic.status === "draft" && status === "published" && !(topic.content ?? "").trim()) {
    throw Errors.rule("বিষয়বস্তু ছাড়া টপিক প্রকাশ করা যায় না। আগে বিষয়বস্তু লিখুন");
  }

  const cleanReason = reason?.trim() ?? "";
  if (cleanReason.length > LIMITS.reason) {
    throw Errors.rule(`কারণ ${toBanglaNumber(LIMITS.reason)} অক্ষরের বেশি হতে পারবে না`);
  }

  let closedCount = 0;
  let restoredCount = 0;

  // বন্ধ করার সময় টিক দিলে নির্দিষ্ট MCQ-ও বন্ধ
  if (status === "closed" && alsoCloseMcqs) {
    const result = await Mcq.updateMany(closableMcqFilter(slug), {
      $set: { status: "closed", closedWithTopic: slug },
    });
    closedCount = result.modifiedCount;
  }

  // আবার চালু করলে এই টপিকের সাথে বন্ধ হওয়া MCQ-ও চালু (হাতে বন্ধ করা MCQ নয়)
  if (topic.status === "closed" && status === "published") {
    const result = await Mcq.updateMany(
      { ...notDeleted, status: "closed", closedWithTopic: slug },
      { $set: { status: "published" }, $unset: { closedWithTopic: "" } },
    );
    restoredCount = result.modifiedCount;
  }

  topic.status = status;
  if (status === "closed" && cleanReason) topic.closedReason = cleanReason;
  else topic.closedReason = undefined;
  await topic.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: status === "closed" ? "topic.close" : before.status === "closed" ? "topic.reopen" : "topic.publish",
    entityType: "topic",
    entityId: slug,
    before: { status: before.status },
    after: { status, reason: cleanReason || undefined, closedMcqs: closedCount, restoredMcqs: restoredCount },
  });

  return { topic: topic.toObject(), closedMcqs: closedCount, restoredMcqs: restoredCount };
}

// ---- কপি ও মোছা ----

// কপি করে নতুন টপিক বানানো (কোথাও যুক্ত থাকে না, Draft থাকে)
export async function duplicateTopic(ctx: Ctx, slug: string) {
  const topic = await Topic.findOne({ slug, ...notDeleted }).lean();
  if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");

  let newSlug = `${slug}-copy`;
  for (let n = 2; await Topic.exists({ slug: newSlug }); n += 1) newSlug = `${slug}-copy-${n}`;

  const created = await Topic.create({
    slug: newSlug,
    name: `${topic.name} (কপি)`,
    status: "draft",
    important: topic.important,
    content: topic.content,
    shortcut: topic.shortcut,
    bcsNote: topic.bcsNote,
  });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "topic.duplicate",
    entityType: "topic",
    entityId: newSlug,
    after: { copiedFrom: slug },
  });
  return created.toObject();
}

// মোছা (soft delete): টপিক মোছলে সঙ্গে যুক্ত অধ্যায়-সংযোগও মোছে যায়
// (MCQ থাকলে মোছা যায় না, কারণ MCQ-গুলো পৃথকভাবে ব্যবসায়িত হয়)
export async function deleteTopic(ctx: Ctx, slug: string) {
  const topic = await Topic.findOne({ slug, ...notDeleted });
  if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");

  const mcqCount = await Mcq.countDocuments({ ...notDeleted, topicSlugs: slug });
  if (mcqCount > 0) {
    throw Errors.rule(`টপিকে ${toBanglaNumber(mcqCount)}টি MCQ যুক্ত আছে, তাই মোছা যায় না`);
  }

  const before = topic.toObject();
  topic.deletedAt = new Date();
  await topic.save();
  // টপিকটি যুক্ত ছিল এমন সব অধ্যায়-সংযোগ সরিয়ে ফেলা
  const removedPlacements = await ChapterTopic.deleteMany({ topicSlug: slug });
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "topic.delete",
    entityType: "topic",
    entityId: slug,
    before: { name: before.name },
    after: { removedPlacements: removedPlacements.deletedCount },
  });
}