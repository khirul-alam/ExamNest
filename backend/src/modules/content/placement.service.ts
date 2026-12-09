// backend/src/modules/content/placement.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import { Chapter } from "./chapter.model.js";
import { ChapterTopic } from "./chapter-topic.model.js";
import { computeMove, type Ctx } from "./content.ctx.js";
import { Subject } from "./subject.model.js";
import { Topic } from "./topic.model.js";

export async function listPlacements(chapterSlug: string) {
  return ChapterTopic.find({ chapterSlug }).sort({ order: 1 }).lean();
}

async function requireChapter(chapterSlug: string) {
  const chapter = await Chapter.findOne({ slug: chapterSlug }).lean();
  if (!chapter) throw Errors.missing("অধ্যায় পাওয়া যায়নি");
  return chapter;
}

async function describePlace(chapterSlug: string): Promise<string> {
  const chapter = await Chapter.findOne({ slug: chapterSlug }).lean();
  if (!chapter) return chapterSlug;
  const subject = await Subject.findOne({ slug: chapter.subjectSlug }).lean();
  return `${subject?.name ?? chapter.subjectSlug} › ${chapter.name}`;
}

// অধ্যায়ের টপিক-ক্রম আবার ১, ২, ৩... করা
async function renumber(chapterSlug: string) {
  const list = await ChapterTopic.find({ chapterSlug }).sort({ order: 1 }).lean();
  if (list.length === 0) return;
  await ChapterTopic.bulkWrite(
    list.map((p, i) => ({ updateOne: { filter: { _id: p._id }, update: { $set: { order: i + 1 } } } })),
  );
}

export async function addPlacement(ctx: Ctx, chapterSlug: string, topicSlug: string) {
  const chapter = await requireChapter(chapterSlug);
  const topic = await Topic.findOne({ slug: topicSlug, deletedAt: { $exists: false } }).lean();
  if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");

  // একই বিষয়ে একটি টপিক একবারই থাকতে পারে (অন্য বিষয়ে থাকতে পারে)
  const sameSubjectChapters = await Chapter.find({ subjectSlug: chapter.subjectSlug }).lean();
  const existing = await ChapterTopic.findOne({
    topicSlug,
    chapterSlug: { $in: sameSubjectChapters.map((c) => c.slug) },
  }).lean();
  if (existing) {
    const where = sameSubjectChapters.find((c) => c.slug === existing.chapterSlug);
    throw Errors.rule(`এই টপিক এই বিষয়ের "${where?.name ?? ""}" অধ্যায়ে আগে থেকেই আছে`);
  }

  const last = await ChapterTopic.findOne({ chapterSlug }).sort({ order: -1 }).lean();
  // কোথাও যুক্ত না থাকলে এটিই মূল সংযোগ
  const anywhere = await ChapterTopic.exists({ topicSlug });

  const created = await ChapterTopic.create({
    chapterSlug,
    topicSlug,
    order: (last?.order ?? 0) + 1,
    visible: true,
    primary: !anywhere,
  });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "placement.add",
    entityType: "topic",
    entityId: topicSlug,
    after: { chapterSlug, place: await describePlace(chapterSlug) },
  });
  return created.toObject();
}

export async function removePlacement(ctx: Ctx, chapterSlug: string, topicSlug: string) {
  await requireChapter(chapterSlug);
  const removed = await ChapterTopic.findOne({ chapterSlug, topicSlug });
  if (!removed) throw Errors.missing("সংযোগ পাওয়া যায়নি");

  const wasPrimary = removed.primary;
  await removed.deleteOne();
  await renumber(chapterSlug);

  // মূল সংযোগ সরে গেলে অন্য একটি সংযোগ মূল হয়
  if (wasPrimary) {
    const heir = await ChapterTopic.findOne({ topicSlug }).sort({ createdAt: 1 });
    if (heir) await ChapterTopic.updateOne({ _id: heir._id }, { $set: { primary: true } });
  }

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "placement.remove",
    entityType: "topic",
    entityId: topicSlug,
    before: { chapterSlug, place: await describePlace(chapterSlug) },
  });
}

export async function setPlacementVisible(ctx: Ctx, chapterSlug: string, topicSlug: string, visible: boolean) {
  await requireChapter(chapterSlug);
  const placement = await ChapterTopic.findOneAndUpdate(
    { chapterSlug, topicSlug },
    { $set: { visible } },
    { new: true },
  ).lean();
  if (!placement) throw Errors.missing("সংযোগ পাওয়া যায়নি");

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: visible ? "placement.show" : "placement.hide",
    entityType: "topic",
    entityId: topicSlug,
    after: { chapterSlug, visible },
  });
  return placement;
}

export async function movePlacement(ctx: Ctx, chapterSlug: string, topicSlug: string, dir: -1 | 1) {
  await requireChapter(chapterSlug);
  const list = await ChapterTopic.find({ chapterSlug }).sort({ order: 1 }).lean();
  const moves = computeMove(list, list.findIndex((p) => p.topicSlug === topicSlug), dir);
  if (!moves) throw Errors.rule("এই দিকে আর সরানো যাবে না");

  await ChapterTopic.bulkWrite(
    moves.map((m) => ({ updateOne: { filter: { _id: m.id }, update: { $set: { order: m.order } } } })),
  );
  return listPlacements(chapterSlug);
}

export async function setPrimaryPlacement(ctx: Ctx, chapterSlug: string, topicSlug: string) {
  await requireChapter(chapterSlug);
  const exists = await ChapterTopic.exists({ chapterSlug, topicSlug });
  if (!exists) throw Errors.missing("সংযোগ পাওয়া যায়নি");

  // এই টপিকের সব সংযোগের মধ্যে শুধু এটিই মূল
  await ChapterTopic.updateMany({ topicSlug }, { $set: { primary: false } });
  await ChapterTopic.updateOne({ chapterSlug, topicSlug }, { $set: { primary: true } });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "placement.set_primary",
    entityType: "topic",
    entityId: topicSlug,
    after: { chapterSlug, place: await describePlace(chapterSlug) },
  });
  return ChapterTopic.find({ topicSlug }).lean();
}