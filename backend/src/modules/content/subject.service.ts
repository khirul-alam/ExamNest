// backend/src/modules/content/subject.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { toBanglaNumber } from "../../lib/bangla.js";
import { Errors } from "../../lib/errors.js";
import { computeMove, type Ctx } from "./content.ctx.js";
import { HEX_RE, LIMITS, SLUG_MESSAGE_SUBJECT, SLUG_RE } from "./content.limits.js";
import { Chapter } from "./chapter.model.js";
import { ChapterTopic } from "./chapter-topic.model.js";
import { Mcq } from "./mcq.model.js";
import { Subject } from "./subject.model.js";
import { Topic } from "./topic.model.js";

export type SubjectPatch = Partial<{
  name: string;
  nameEn: string;
  icon: string;
  color: string;
  description: string;
  access: "free" | "premium";
  active: boolean;
}>;

const nameTooLong = () => Errors.rule(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);

export async function listSubjects() {
  return Subject.find({ deletedAt: { $exists: false } }).sort({ order: 1 }).lean();
}

// পাবলিক পেজের জন্য: শুধু সক্রিয় বিষয়
// ($ne: false — পুরোনো ডকুমেন্টে active ফিল্ড না থাকলেও সক্রিয় গণ্য হবে)
export async function listActiveSubjects() {
  return Subject.find({ active: { $ne: false }, deletedAt: { $exists: false } }).sort({ order: 1 }).lean();
}

// সক্রিয় বিষয়ের স্লাগের তালিকা (পাবলিক কনটেন্ট ফিল্টারের জন্য)
export async function listActiveSubjectSlugs() {
  const subjects = await Subject.find({ active: { $ne: false }, deletedAt: { $exists: false } }, { slug: true }).lean();
  return subjects.map((s) => s.slug);
}

// ---- পাবলিক বিষয়-তালিকা (কার্ড): সক্রিয় বিষয় + অধ্যায়/টপিক কাঠামো + MCQ সংখ্যা ----

export type ActiveSubjectCard = {
  slug: string;
  name: string;
  nameEn: string;
  icon: string;
  color: string;
  description: string;
  access: string;
  active: boolean;
  order: number;
  mcqCount: number;
  chapters: {
    slug: string;
    name: string;
    order: number;
    topics: { slug: string; name: string; order: number; questionCount: number }[];
  }[];
};

export async function listActiveSubjectCards(): Promise<ActiveSubjectCard[]> {
  const activeSubjects = await listActiveSubjects();
  if (activeSubjects.length === 0) return [];

  const subjectSlugs = activeSubjects.map((s) => s.slug);
  const chapters = await Chapter.find({
    subjectSlug: { $in: subjectSlugs },
    deletedAt: { $exists: false },
  }).sort({ order: 1 }).lean();
  const chapterSlugs = chapters.map((c) => c.slug);
  const placements = await ChapterTopic.find({ chapterSlug: { $in: chapterSlugs }, visible: true })
    .sort({ order: 1 })
    .lean();
  const topicSlugs = [...new Set(placements.map((p) => p.topicSlug))];

  const [topics, mcqCounts, mcqTopicCounts] = await Promise.all([
    Topic.find({ slug: { $in: topicSlugs }, deletedAt: { $exists: false } }).lean(),
    Mcq.aggregate<{ _id: string; n: number }>([
      { $match: { deletedAt: { $exists: false }, primarySubjectSlug: { $in: subjectSlugs } } },
      { $group: { _id: "$primarySubjectSlug", n: { $sum: 1 } } },
    ]),
    Mcq.aggregate<{ _id: string; n: number }>([
      { $match: { deletedAt: { $exists: false }, topicSlugs: { $in: topicSlugs } } },
      { $unwind: "$topicSlugs" },
      { $match: { topicSlugs: { $in: topicSlugs } } },
      { $group: { _id: "$topicSlugs", n: { $sum: 1 } } },
    ]),
  ]);

  const topicNames = new Map(topics.map((t) => [t.slug, t.name]));
  const mcqCountsBySubject = new Map(mcqCounts.map((r) => [r._id, r.n]));
  const mcqCountsByTopic = new Map(mcqTopicCounts.map((r) => [r._id, r.n]));

  return activeSubjects.map((s) => ({
    slug: s.slug,
    name: s.name,
    nameEn: s.nameEn,
    icon: s.icon,
    color: s.color,
    description: s.description,
    access: s.access,
    active: s.active,
    order: s.order,
    mcqCount: mcqCountsBySubject.get(s.slug) ?? 0,
    chapters: chapters
      .filter((c) => c.subjectSlug === s.slug)
      .map((c) => ({
        slug: c.slug,
        name: c.name,
        order: c.order,
        topics: placements
          .filter((p) => p.chapterSlug === c.slug)
          .map((p) => ({
            slug: p.topicSlug,
            name: topicNames.get(p.topicSlug) ?? p.topicSlug,
            order: p.order,
            questionCount: mcqCountsByTopic.get(p.topicSlug) ?? 0,
          })),
      })),
  }));
}

export async function createSubject(ctx: Ctx, input: { name: string; nameEn: string; slug: string }) {
  const name = input.name.trim();
  const nameEn = input.nameEn.trim();
  const slug = input.slug.trim();

  if (!name) throw Errors.rule("বিষয়ের বাংলা নাম লিখুন");
  if (name.length > LIMITS.name || nameEn.length > LIMITS.name) throw nameTooLong();
  if (!SLUG_RE.test(slug)) throw Errors.rule(SLUG_MESSAGE_SUBJECT);
  if (await Subject.exists({ slug })) throw Errors.rule("এই স্লাগ আগে থেকেই আছে");

  const last = await Subject.findOne().sort({ order: -1 }).lean();
  const created = await Subject.create({
    slug,
    name,
    nameEn,
    icon: "📘",
    color: "#0d6e4f",
    description: "",
    access: "free",
    active: true,
    order: (last?.order ?? 0) + 1,
  });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "subject.create",
    entityType: "subject",
    entityId: slug,
    after: created.toObject(),
  });
  return created.toObject();
}

export async function updateSubject(ctx: Ctx, slug: string, patch: SubjectPatch) {
  const subject = await Subject.findOne({ slug });
  if (!subject) throw Errors.missing("বিষয় পাওয়া যায়নি");
  const before = subject.toObject();

  const name = (patch.name ?? subject.name).trim();
  const nameEn = (patch.nameEn ?? subject.nameEn ?? "").trim();
  const description = (patch.description ?? subject.description ?? "").trim();
  const icon = (patch.icon ?? subject.icon ?? "").trim();
  const color = patch.color ?? subject.color ?? "";

  if (!name) throw Errors.rule("বিষয়ের বাংলা নাম লিখুন");
  if (name.length > LIMITS.name || nameEn.length > LIMITS.name) throw nameTooLong();
  if (description.length > LIMITS.description) {
    throw Errors.rule(`বিবরণ ${toBanglaNumber(LIMITS.description)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (!icon || icon.length > LIMITS.icon) {
    throw Errors.rule(`আইকন ১ থেকে ${toBanglaNumber(LIMITS.icon)} অক্ষরের মধ্যে দিন (যেমন একটি ইমোজি)`);
  }
  if (!HEX_RE.test(color)) throw Errors.rule("রঙ সঠিক নয়");

  subject.set({
    name,
    nameEn,
    description,
    icon,
    color,
    ...(patch.access !== undefined ? { access: patch.access } : {}),
    ...(patch.active !== undefined ? { active: patch.active } : {}),
  });
  await subject.save();

  const keys = Object.keys(patch);
  const onlyActive = keys.length === 1 && keys[0] === "active";
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: onlyActive ? (patch.active ? "subject.activate" : "subject.deactivate") : "subject.update",
    entityType: "subject",
    entityId: slug,
    before,
    after: subject.toObject(),
  });
  return subject.toObject();
}

export async function moveSubject(ctx: Ctx, slug: string, dir: -1 | 1) {
  const sorted = await Subject.find({ deletedAt: { $exists: false } }).sort({ order: 1 }).lean();
  const moves = computeMove(sorted, sorted.findIndex((s) => s.slug === slug), dir);
  if (!moves) throw Errors.rule("এই দিকে আর সরানো যাবে না");

  await Subject.bulkWrite(
    moves.map((m) => ({ updateOne: { filter: { _id: m.id }, update: { $set: { order: m.order } } } })),
  );
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "subject.move",
    entityType: "subject",
    entityId: slug,
    after: { dir },
  });
  return Subject.find({ deletedAt: { $exists: false } }).sort({ order: 1 }).lean();
}

// সফট ডিলিট: deletedAt সেট করা হয়, রিসাইকেল বিন থেকে পুনরুদ্ধার করা যাবে।
// ক্যাসকেড: বিষয়ের সব সক্রিয় অধ্যায়ও একসাথে সফট-ডিলিট হয়, রিসাইকেল বিনে চলে যায়।
export async function deleteSubject(ctx: Ctx, slug: string) {
  const subject = await Subject.findOne({ slug, deletedAt: { $exists: false } });
  if (!subject) throw Errors.missing("বিষয় পাওয়া যায়নি");
  const before = subject.toObject();
  const now = new Date();
  subject.deletedAt = now;
  await subject.save();
  await Chapter.updateMany(
    { subjectSlug: slug, deletedAt: { $exists: false } },
    { $set: { deletedAt: now } },
  );
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "subject.delete",
    entityType: "subject",
    entityId: slug,
    before,
    after: subject.toObject(),
  });
  return subject.toObject();
}