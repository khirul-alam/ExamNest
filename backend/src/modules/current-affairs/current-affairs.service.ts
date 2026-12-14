// backend/src/modules/current-affairs/current-affairs.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { slugify } from "../jobs/job.service.js";
import { CurrentAffairs } from "./current-affairs.model.js";

export type CurrentAffairsInput = {
  category: string;
  title: string;
  summary: string;
  detail: string;
  date: string;
  source: string;
  important: boolean;
  status?: "draft" | "published";
};

// base খালি থাকলে (বাংলা-মাত্র নাম) র‍্যান্ডম slug ব্যবহার করে
function randomSlug(): string {
  return `ca-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// ইউনিক slug: base খালি হলে random, দরকার হলে -2, -3... যুক্ত করে
async function uniqueSlug(base: string): Promise<string> {
  const root = base || randomSlug();
  let candidate = root;
  let n = 2;
  while (await CurrentAffairs.exists({ slug: candidate, deletedAt: { $exists: false } })) {
    candidate = `${root}-${n}`;
    n += 1;
  }
  return candidate;
}

export async function listCurrentAffairs(filter?: { category?: string; status?: string }) {
  const query: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (filter?.category) query.category = filter.category;
  if (filter?.status) query.status = filter.status;
  else query.status = "published";
  return CurrentAffairs.find(query).sort({ date: -1 }).lean();
}

export async function getCurrentAffairsItem(slug: string) {
  const item = await CurrentAffairs.findOne({ slug, deletedAt: { $exists: false } }).lean();
  if (!item) throw Errors.missing("সংবাদটি পাওয়া যায়নি");
  return item;
}

export async function createCurrentAffairs(ctx: Ctx, input: CurrentAffairsInput) {
  const created = await CurrentAffairs.create({
    slug: await uniqueSlug(slugify(input.title)),
    category: input.category,
    title: input.title,
    summary: input.summary,
    detail: input.detail,
    date: input.date,
    source: input.source,
    important: input.important,
    status: input.status ?? "published",
  });
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "current_affairs.create",
    entityType: "current_affairs",
    entityId: created.slug,
    after: { title: created.title, category: created.category },
  });
  return created.toObject();
}

export async function updateCurrentAffairs(
  ctx: Ctx,
  slug: string,
  input: Partial<CurrentAffairsInput>
) {
  const item = await CurrentAffairs.findOne({ slug, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("সংবাদটি পাওয়া যায়নি");
  const before = item.toObject();

  const patch: Record<string, unknown> = {};
  if (input.category !== undefined) patch.category = input.category;
  if (input.title !== undefined) patch.title = input.title;
  if (input.summary !== undefined) patch.summary = input.summary;
  if (input.detail !== undefined) patch.detail = input.detail;
  if (input.date !== undefined) patch.date = input.date;
  if (input.source !== undefined) patch.source = input.source;
  if (input.important !== undefined) patch.important = input.important;
  if (input.status !== undefined) patch.status = input.status;

  Object.assign(item, patch);
  await item.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "current_affairs.update",
    entityType: "current_affairs",
    entityId: slug,
    before,
    after: item.toObject(),
  });
  return item.toObject();
}

export async function deleteCurrentAffairs(ctx: Ctx, slug: string) {
  const item = await CurrentAffairs.findOne({ slug, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("সংবাদটি পাওয়া যায়নি");

  item.deletedAt = new Date();
  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "current_affairs.delete",
    entityType: "current_affairs",
    entityId: slug,
    before: { title: item.title },
  });
}
