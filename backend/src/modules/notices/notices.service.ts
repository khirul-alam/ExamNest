// backend/src/modules/notices/notices.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { Notice, type NoticeType } from "./notices.model.js";

export type NoticeInput = {
  type: NoticeType;
  title?: string;
  content: string;
  linkUrl?: string;
  active?: boolean;
};

export type NoticeUpdateInput = Partial<NoticeInput>;

export async function listNotices(filter?: { type?: string; active?: string }) {
  const query: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (filter?.type && filter.type !== "all") query.type = filter.type;
  if (filter?.active === "true") query.active = true;
  else if (filter?.active === "false") query.active = false;
  return Notice.find(query).sort({ type: 1, active: -1, createdAt: -1 }).lean();
}

export async function getNotice(id: string) {
  const item = await Notice.findOne({ _id: id, deletedAt: { $exists: false } }).lean();
  if (!item) throw Errors.missing("এই ঘোষণাটি পাওয়া যায়নি");
  return item;
}

const ALLOWED_TYPES: NoticeType[] = ["scrolling_notice", "banner", "ad"];

export async function createNotice(ctx: Ctx, input: NoticeInput) {
  if (!input.content?.trim()) throw Errors.badRequest("ঘোষণার লেখা দিতে হবে");
  if (!ALLOWED_TYPES.includes(input.type)) {
    throw Errors.badRequest("ঘোষণার ধরনটি বৈধ নয়");
  }

  const created = await Notice.create({
    type: input.type,
    title: input.title?.trim() ?? "",
    content: input.content.trim(),
    linkUrl: input.linkUrl?.trim() ?? "",
    active: input.active ?? true,
  });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "notice.create",
    entityType: "notice",
    entityId: String(created._id),
    after: { type: created.type, title: created.title, active: created.active },
  });
  return created.toObject();
}

export async function updateNotice(ctx: Ctx, id: string, input: NoticeUpdateInput) {
  const item = await Notice.findOne({ _id: id, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("এই ঘোষণাটি পাওয়া যায়নি");
  const before = item.toObject();

  if (input.type !== undefined) {
    if (!ALLOWED_TYPES.includes(input.type)) {
      throw Errors.badRequest("ঘোষণার ধরনটি বৈধ নয়");
    }
    item.type = input.type;
  }
  if (input.title !== undefined) item.title = input.title.trim();
  if (input.content !== undefined) {
    if (!input.content.trim()) throw Errors.badRequest("ঘোষণার লেখা খালি রাখা যাবে না");
    item.content = input.content.trim();
  }
  if (input.linkUrl !== undefined) item.linkUrl = input.linkUrl.trim();
  if (input.active !== undefined) item.active = input.active;

  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "notice.update",
    entityType: "notice",
    entityId: id,
    before,
    after: item.toObject(),
  });
  return item.toObject();
}

export async function deleteNotice(ctx: Ctx, id: string) {
  const item = await Notice.findOne({ _id: id, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("এই ঘোষণাটি পাওয়া যায়নি");

  item.deletedAt = new Date();
  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "notice.delete",
    entityType: "notice",
    entityId: id,
    before: { type: item.type, title: item.title },
  });
}
