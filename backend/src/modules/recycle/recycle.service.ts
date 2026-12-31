// backend/src/modules/recycle/recycle.service.ts
import { Topic } from "../content/topic.model.js";
import { Mcq } from "../content/mcq.model.js";
import { Subject } from "../content/subject.model.js";
import { Chapter } from "../content/chapter.model.js";
import type { Ctx } from "../content/content.ctx.js";
import { Errors } from "../../lib/errors.js";
import { writeAuditLog } from "../../lib/audit.js";

type RecordLike = {
  _id: string;
  name?: string;
  text?: string;
  slug?: string;
  deletedAt: Date;
};

type DeletedItem = {
  id: string;
  kind: "topic" | "mcq" | "subject" | "chapter";
  name: string;
  preview: string | null;
  deletedAt: string;
};

function toItem(kind: "topic" | "mcq" | "subject" | "chapter", record: RecordLike): DeletedItem {
  // restore/purge: topic, subject ও chapter-র ক্ষেত্রে id = slug; MCQ-র ক্ষেত্রে id = _id
  const id = kind === "mcq" ? record._id : (record.slug ?? record._id);
  return {
    id,
    kind,
    name: record.name ?? record.text ?? "(নাম নেই)",
    preview: record.name ? null : record.text ?? null,
    deletedAt: record.deletedAt.toISOString(),
  };
}

export type RecycleFilters = {
  kind?: "all" | "topic" | "mcq" | "subject" | "chapter";
  page?: number;
  pageSize?: number;
};

// মুছে ফেলা টপিক, MCQ, বিষয় ও অধ্যায়ের তালিকা (দ্রुतতম মুছে ফেলা আগে)
export async function listDeleted(
  _ctx: Ctx,
  filters: RecycleFilters = {},
): Promise<{ items: DeletedItem[]; total: number; page: number; pageSize: number }> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));

  const topicQuery: Record<string, unknown> = { deletedAt: { $exists: true } };
  const mcqQuery: Record<string, unknown> = { deletedAt: { $exists: true } };
  const subjectQuery: Record<string, unknown> = { deletedAt: { $exists: true } };
  const chapterQuery: Record<string, unknown> = { deletedAt: { $exists: true } };

  const kinds: Array<"topic" | "mcq" | "subject" | "chapter"> = [];
  if (!filters.kind || filters.kind === "all") kinds.push("topic", "mcq", "subject", "chapter");
  else kinds.push(filters.kind);

  const topicPromise = kinds.includes("topic")
    ? Topic.find(topicQuery).sort({ deletedAt: -1 }).lean<RecordLike[]>()
    : Promise.resolve([]);
  const mcqPromise = kinds.includes("mcq")
    ? Mcq.find(mcqQuery).sort({ deletedAt: -1 }).lean<RecordLike[]>()
    : Promise.resolve([]);
  const subjectPromise = kinds.includes("subject")
    ? Subject.find(subjectQuery).sort({ deletedAt: -1 }).lean<RecordLike[]>()
    : Promise.resolve([]);
  const chapterPromise = kinds.includes("chapter")
    ? Chapter.find(chapterQuery).sort({ deletedAt: -1 }).lean<RecordLike[]>()
    : Promise.resolve([]);

  const [topics, mcqs, subjects, chapters] = await Promise.all([
    topicPromise,
    mcqPromise,
    subjectPromise,
    chapterPromise,
  ]);

  const items = [
    ...topics.map((t) => toItem("topic", t)),
    ...mcqs.map((m) => toItem("mcq", m)),
    ...subjects.map((s) => toItem("subject", s)),
    ...chapters.map((c) => toItem("chapter", c)),
  ].sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime());

  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  return { items: pageItems, total: items.length, page, pageSize };
}

// পুনরুদ্ধার: deletedAt মুছে ফেলা + অডিট লগ
export async function restoreKind(
  ctx: Ctx,
  kind: "topic" | "mcq" | "subject" | "chapter",
  id: string,
): Promise<void> {
  if (kind === "topic") {
    const topic = await Topic.findOne({ slug: id, deletedAt: { $exists: true } });
    if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");
    topic.deletedAt = undefined;
    await topic.save();
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "topic.restore",
      entityType: "topic",
      entityId: topic.slug,
      after: { name: topic.name },
    });
  } else if (kind === "mcq") {
    const mcq = await Mcq.findOne({ _id: id, deletedAt: { $exists: true } });
    if (!mcq) throw Errors.missing("MCQ পাওয়া যায়নি");
    mcq.deletedAt = undefined;
    await mcq.save();
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "mcq.restore",
      entityType: "mcq",
      entityId: mcq.id,
      after: { text: mcq.text.slice(0, 80) },
    });
  } else if (kind === "subject") {
    const subject = await Subject.findOne({ slug: id, deletedAt: { $exists: true } });
    if (!subject) throw Errors.missing("বিষয় পাওয়া যায়নি");
    subject.deletedAt = undefined;
    await subject.save();
    // Cascade: subject restore করলে তার chapters-ও restore হবে
    await Chapter.updateMany(
      { subjectSlug: id, deletedAt: { $exists: true } },
      { $unset: { deletedAt: "" } },
    );
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "subject.restore",
      entityType: "subject",
      entityId: subject.slug,
      after: { name: subject.name },
    });
  } else {
    // chapter
    const chapter = await Chapter.findOne({ slug: id, deletedAt: { $exists: true } });
    if (!chapter) throw Errors.missing("অধ্যায় পাওয়া যায়নি");
    chapter.deletedAt = undefined;
    await chapter.save();
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "chapter.restore",
      entityType: "chapter",
      entityId: chapter.slug,
      after: { name: chapter.name },
    });
  }
}

// স্থায়ীভাবে মুছা: hard deleteOne + অডিট লগ
export async function purgeKind(
  ctx: Ctx,
  kind: "topic" | "mcq" | "subject" | "chapter",
  id: string,
): Promise<void> {
  if (kind === "topic") {
    const topic = await Topic.findOne({ slug: id, deletedAt: { $exists: true } });
    if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");
    await Topic.deleteOne({ slug: id });
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "topic.purge",
      entityType: "topic",
      entityId: topic.slug,
      before: { name: topic.name },
    });
  } else if (kind === "mcq") {
    const mcq = await Mcq.findOne({ _id: id, deletedAt: { $exists: true } });
    if (!mcq) throw Errors.missing("MCQ পাওয়া যায়নি");
    await Mcq.deleteOne({ _id: id });
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "mcq.purge",
      entityType: "mcq",
      entityId: mcq.id,
      before: { text: mcq.text.slice(0, 80) },
    });
  } else if (kind === "subject") {
    const subject = await Subject.findOne({ slug: id, deletedAt: { $exists: true } });
    if (!subject) throw Errors.missing("বিষয় পাওয়া যায়নি");
    await Subject.deleteOne({ slug: id });
    // Cascade: subject স্থায়ীভাবে মুছলে তার chapters-ও মুছে যাবে
    await Chapter.deleteMany({ subjectSlug: id });
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "subject.purge",
      entityType: "subject",
      entityId: subject.slug,
      before: { name: subject.name },
    });
  } else {
    // chapter
    const chapter = await Chapter.findOne({ slug: id, deletedAt: { $exists: true } });
    if (!chapter) throw Errors.missing("অধ্যায় পাওয়া যায়নি");
    await Chapter.deleteOne({ slug: id });
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "chapter.purge",
      entityType: "chapter",
      entityId: chapter.slug,
      before: { name: chapter.name },
    });
  }
}
