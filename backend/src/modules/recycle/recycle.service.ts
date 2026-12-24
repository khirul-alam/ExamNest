// backend/src/modules/recycle/recycle.service.ts
import { Topic } from "../content/topic.model.js";
import { Mcq } from "../content/mcq.model.js";
import type { Ctx } from "../content/content.ctx.js";
import { Errors } from "../../lib/errors.js";
import { writeAuditLog } from "../../lib/audit.js";

type RecordLike = {
  _id: string;
  name?: string;
  text?: string;
  deletedAt: Date;
};

type DeletedItem = {
  id: string;
  kind: "topic" | "mcq";
  name: string;
  preview: string | null;
  deletedAt: string;
};

function toItem(kind: "topic" | "mcq", record: RecordLike): DeletedItem {
  return {
    id: record._id,
    kind,
    name: record.name ?? record.text ?? "(বezir নাম)",
    preview: record.name ? null : record.text ?? null,
    deletedAt: record.deletedAt.toISOString(),
  };
}

export type RecycleFilters = {
  kind?: "all" | "topic" | "mcq";
  page?: number;
  pageSize?: number;
};

// মুছে ফেলা টপিক ও MCQ-র তালিকা (দ্রुतতম মুছে ফেলা আগে)
export async function listDeleted(
  _ctx: Ctx,
  filters: RecycleFilters = {},
): Promise<{ items: DeletedItem[]; total: number; page: number; pageSize: number }> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));

  const topicQuery: Record<string, unknown> = { deletedAt: { $exists: true } };
  const mcqQuery: Record<string, unknown> = { deletedAt: { $exists: true } };

  const kinds: Array<"topic" | "mcq"> = [];
  if (!filters.kind || filters.kind === "all") kinds.push("topic", "mcq");
  else kinds.push(filters.kind);

  const topicPromise = kinds.includes("topic")
    ? Topic.find(topicQuery).sort({ deletedAt: -1 }).lean<RecordLike[]>()
    : Promise.resolve([]);
  const mcqPromise = kinds.includes("mcq")
    ? Mcq.find(mcqQuery).sort({ deletedAt: -1 }).lean<RecordLike[]>()
    : Promise.resolve([]);

  const [topics, mcqs] = await Promise.all([topicPromise, mcqPromise]);

  const items = [...topics.map((t) => toItem("topic", t)), ...mcqs.map((m) => toItem("mcq", m))].sort(
    (a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime(),
  );

  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  return { items: pageItems, total: items.length, page, pageSize };
}

// পুনরুদ্ধার: deletedAt মুছে ফেলা + অডিট লগ (topic.restore / mcq.restore)
export async function restoreKind(ctx: Ctx, kind: "topic" | "mcq", id: string): Promise<void> {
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
  } else {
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
  }
}

// স্থায়ীভাবে মুছা: hard deleteOne + অডিট লগ (topic.purge / mcq.purge)
export async function purgeKind(ctx: Ctx, kind: "topic" | "mcq", id: string): Promise<void> {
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
  } else {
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
  }
}
