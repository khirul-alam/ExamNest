// backend/src/modules/previous-question/previous-question.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { slugify } from "../jobs/job.service.js";
import { PreviousQuestion } from "./previous-question.model.js";

export type PreviousQuestionInput = {
  name: string;
  organization: string;
  post?: string;
  year: number;
  kind?: string;
  questionIds?: string[];
  status?: "draft" | "published";
};

// base খালি থাকলে (বাংলা-মাত্র নাম) র‍্যান্ডম slug ব্যবহার করে
function randomSlug(): string {
  return `pyq-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// ইউনিক slug: base খালি হলে random, দরকার হলে -2, -3... যুক্ত করে
async function uniqueSlug(base: string): Promise<string> {
  const root = base || randomSlug();
  let candidate = root;
  let n = 2;
  while (await PreviousQuestion.exists({ slug: candidate, deletedAt: { $exists: false } })) {
    candidate = `${root}-${n}`;
    n += 1;
  }
  return candidate;
}

export async function listPreviousQuestions(filter?: { status?: string; organization?: string }) {
  const query: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (filter?.status) query.status = filter.status;
  if (filter?.organization) query.organization = filter.organization;
  return PreviousQuestion.find(query).sort({ year: -1, createdAt: -1 }).lean();
}

export async function getPreviousQuestion(slug: string) {
  const item = await PreviousQuestion.findOne({ slug, deletedAt: { $exists: false } }).lean();
  if (!item) throw Errors.missing("বিগত পরীক্ষাটি পাওয়া যায়নি");
  return item;
}

export async function createPreviousQuestion(ctx: Ctx, input: PreviousQuestionInput) {
  if (!input.name?.trim()) throw Errors.badRequest("পরীক্ষার নাম দিতে হবে");
  if (!input.organization?.trim()) throw Errors.badRequest("প্রতিষ্ঠান দিতে হবে");
  if (!Number.isFinite(input.year) || input.year < 1980 || input.year > 2100) {
    throw Errors.badRequest("সঠিক সাল দিতে হবে");
  }

  const created = await PreviousQuestion.create({
    slug: await uniqueSlug(slugify(input.name)),
    name: input.name.trim(),
    organization: input.organization.trim(),
    post: input.post?.trim() ?? "",
    year: input.year,
    kind: input.kind?.trim() || "MCQ পরীক্ষা",
    questionIds: input.questionIds ?? [],
    status: input.status ?? "draft",
  });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "previous_question.create",
    entityType: "previous_question",
    entityId: created.slug,
    after: { name: created.name, organization: created.organization, year: created.year },
  });
  return created.toObject();
}

export async function updatePreviousQuestion(
  ctx: Ctx,
  slug: string,
  input: Partial<PreviousQuestionInput>,
) {
  const item = await PreviousQuestion.findOne({ slug, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("বিগত পরীক্ষাটি পাওয়া যায়নি");
  const before = item.toObject();

  if (input.name !== undefined) item.name = input.name.trim();
  if (input.organization !== undefined) item.organization = input.organization.trim();
  if (input.post !== undefined) item.post = input.post.trim() ?? "";
  if (input.year !== undefined) item.year = input.year;
  if (input.kind !== undefined) item.kind = input.kind.trim() || "MCQ পরীক্ষা";
  if (input.questionIds !== undefined) item.questionIds = input.questionIds;
  if (input.status !== undefined) item.status = input.status;

  if (!item.name) throw Errors.badRequest("পরীক্ষার নাম দিতে হবে");
  if (!item.organization) throw Errors.badRequest("প্রতিষ্ঠান দিতে হবে");

  await item.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "previous_question.update",
    entityType: "previous_question",
    entityId: slug,
    before,
    after: item.toObject(),
  });
  return item.toObject();
}

export async function deletePreviousQuestion(ctx: Ctx, slug: string) {
  const item = await PreviousQuestion.findOne({ slug, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("বিগত পরীক্ষাটি পাওয়া যায়নি");

  item.deletedAt = new Date();
  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "previous_question.delete",
    entityType: "previous_question",
    entityId: slug,
    before: { name: item.name },
  });
}
