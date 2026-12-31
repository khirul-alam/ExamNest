// backend/src/modules/content/chapter.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { toBanglaNumber } from "../../lib/bangla.js";
import { Errors } from "../../lib/errors.js";
import { Chapter } from "./chapter.model.js";
import { ChapterTopic } from "./chapter-topic.model.js";
import { computeMove, type Ctx } from "./content.ctx.js";
import { LIMITS } from "./content.limits.js";
import { Subject } from "./subject.model.js";

const nameTooLong = () => Errors.rule(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);

export async function listChapters(subjectSlug?: string) {
  return Chapter.find(
    subjectSlug ? { subjectSlug, deletedAt: { $exists: false } } : { deletedAt: { $exists: false } },
  )
    .sort({ subjectSlug: 1, order: 1 })
    .lean();
}

export async function addChapter(ctx: Ctx, subjectSlug: string, rawName: string) {
  const subject = await Subject.findOne({ slug: subjectSlug, deletedAt: { $exists: false } }).lean();
  if (!subject) throw Errors.missing("বিষয় পাওয়া যায়নি");

  const name = rawName.trim();
  if (!name) throw Errors.rule("অধ্যায়ের নাম লিখুন");
  if (name.length > LIMITS.name) throw nameTooLong();

  const last = await Chapter.findOne({ subjectSlug, deletedAt: { $exists: false } }).sort({ order: -1 }).lean();
  const slug = `chapter-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const created = await Chapter.create({
    slug,
    subjectSlug,
    name,
    order: (last?.order ?? 0) + 1,
    status: "published",
  });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "chapter.create",
    entityType: "chapter",
    entityId: slug,
    after: created.toObject(),
  });
  return created.toObject();
}

export async function updateChapter(
  ctx: Ctx,
  slug: string,
  patch: { name?: string; status?: "published" | "closed" },
) {
  const chapter = await Chapter.findOne({ slug, deletedAt: { $exists: false } });
  if (!chapter) throw Errors.missing("অধ্যায় পাওয়া যায়নি");
  const before = chapter.toObject();

  const name = (patch.name ?? chapter.name).trim();
  if (!name) throw Errors.rule("অধ্যায়ের নাম লিখুন");
  if (name.length > LIMITS.name) throw nameTooLong();

  chapter.set({ name, ...(patch.status ? { status: patch.status } : {}) });
  await chapter.save();

  let action = "chapter.rename";
  if (patch.status && patch.status !== before.status) {
    action = patch.status === "closed" ? "chapter.close" : "chapter.open";
  }
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action,
    entityType: "chapter",
    entityId: slug,
    before,
    after: chapter.toObject(),
  });
  return chapter.toObject();
}

export async function moveChapter(ctx: Ctx, slug: string, dir: -1 | 1) {
  const chapter = await Chapter.findOne({ slug, deletedAt: { $exists: false } }).lean();
  if (!chapter) throw Errors.missing("অধ্যায় পাওয়া যায়নি");

  const list = await Chapter.find({ subjectSlug: chapter.subjectSlug, deletedAt: { $exists: false } }).sort({ order: 1 }).lean();
  const moves = computeMove(list, list.findIndex((c) => c.slug === slug), dir);
  if (!moves) throw Errors.rule("এই দিকে আর সরানো যাবে না");

  await Chapter.bulkWrite(
    moves.map((m) => ({ updateOne: { filter: { _id: m.id }, update: { $set: { order: m.order } } } })),
  );
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "chapter.move",
    entityType: "chapter",
    entityId: slug,
    after: { dir },
  });
  return listChapters(chapter.subjectSlug);
}

// যে অধ্যায়ে টপিক যুক্ত আছে সেটি মোছা যাবে — সাথে যুক্ত টপিক-সংযোগও মোছে যায়
// (টপিক নিজে মোছা যায় না; শুধু এই অধ্যায়ে যুক্ত ছিল, অন্য অধ্যায়ের সংযোগ থেকে যায়)
export async function deleteChapter(ctx: Ctx, slug: string) {
  const chapter = await Chapter.findOne({ slug, deletedAt: { $exists: false } });
  if (!chapter) throw Errors.missing("অধ্যায় পাওয়া যায়নি");

  const placed = await ChapterTopic.countDocuments({ chapterSlug: slug });

  const before = chapter.toObject();
  chapter.deletedAt = new Date();
  await chapter.save();
  // এই অধ্যায়ে যুক্ত টপিক-সংযোগ সরিয়ে ফেলা (টপিক নিজে মোছা হয় না)
  await ChapterTopic.deleteMany({ chapterSlug: slug });
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "chapter.delete",
    entityType: "chapter",
    entityId: slug,
    before,
    after: { ...chapter.toObject(), removedPlacements: placed },
  });
}