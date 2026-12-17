// backend/src/modules/model-test/model-test.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { slugify } from "../jobs/job.service.js";
import { ModelTest } from "./model-test.model.js";

export type ModelTestInput = {
  title: string;
  description: string;
  questionMode: "manual" | "rule";
  questionIds: string[];
  rule: {
    subjectSlug: string;
    topicSlug: string;
    count: number;
    difficulty: "" | "easy" | "medium" | "hard";
  };
  durationMin: number;
  passPercent: number;
  isPremium: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  status?: "draft" | "published";
};

// base খালি থাকলে (বাংলা-মাত্র নাম) র‍্যান্ডম slug ব্যবহার করে
function randomSlug(): string {
  return `mt-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// ইউনিক slug: base খালি হলে random, দরকার হলে -2, -3... যুক্ত করে
async function uniqueSlug(base: string): Promise<string> {
  const root = base || randomSlug();
  let candidate = root;
  let n = 2;
  while (await ModelTest.exists({ slug: candidate, deletedAt: { $exists: false } })) {
    candidate = `${root}-${n}`;
    n += 1;
  }
  return candidate;
}

export async function listModelTests(filter?: { status?: string }) {
  const query: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (filter?.status) query.status = filter.status;
  return ModelTest.find(query).sort({ createdAt: -1 }).lean();
}

export async function getModelTest(slug: string) {
  const item = await ModelTest.findOne({ slug, deletedAt: { $exists: false } }).lean();
  if (!item) throw Errors.missing("মডেল টেস্টটি পাওয়া যায়নি");
  return item;
}

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function createModelTest(ctx: Ctx, input: ModelTestInput) {
  if (input.questionMode === "manual" && input.questionIds.length === 0) {
    throw Errors.badRequest("ম্যানুয়াল পদ্ধতিতে অন্তত একটি প্রশ্ন বাছাই করতে হবে");
  }
  if (input.questionMode === "rule" && (input.rule.count <= 0 || !input.rule.subjectSlug)) {
    throw Errors.badRequest("নিয়মভিত্তিক পদ্ধতিতে বিষয় ও প্রশ্নের সংখ্যা দিতে হবে");
  }

  const created = await ModelTest.create({
    slug: await uniqueSlug(slugify(input.title)),
    title: input.title,
    description: input.description,
    questionMode: input.questionMode,
    questionIds: input.questionMode === "manual" ? input.questionIds : [],
    rule:
      input.questionMode === "rule"
        ? {
            subjectSlug: input.rule.subjectSlug,
            topicSlug: input.rule.topicSlug,
            count: input.rule.count,
            difficulty: input.rule.difficulty,
          }
        : { subjectSlug: "", topicSlug: "", count: 0, difficulty: "" },
    durationMin: input.durationMin,
    passPercent: input.passPercent,
    isPremium: input.isPremium,
    startsAt: parseOptionalDate(input.startsAt),
    endsAt: parseOptionalDate(input.endsAt),
    shuffleQuestions: input.shuffleQuestions,
    shuffleOptions: input.shuffleOptions,
    status: input.status ?? "draft",
  });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "model_test.create",
    entityType: "model_test",
    entityId: created.slug,
    after: { title: created.title, questionMode: created.questionMode },
  });
  return created.toObject();
}

export async function updateModelTest(ctx: Ctx, slug: string, input: Partial<ModelTestInput>) {
  const item = await ModelTest.findOne({ slug, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("মডেল টেস্টটি পাওয়া যায়নি");
  const before = item.toObject();

  if (input.questionMode !== undefined) item.questionMode = input.questionMode;
  if (input.title !== undefined) item.title = input.title;
  if (input.description !== undefined) item.description = input.description;
  if (input.questionIds !== undefined) item.questionIds = input.questionIds;
  if (input.rule !== undefined) {
    item.rule = {
      subjectSlug: input.rule.subjectSlug,
      topicSlug: input.rule.topicSlug,
      count: input.rule.count,
      difficulty: input.rule.difficulty,
    };
  }
  if (input.durationMin !== undefined) item.durationMin = input.durationMin;
  if (input.passPercent !== undefined) item.passPercent = input.passPercent;
  if (input.isPremium !== undefined) item.isPremium = input.isPremium;
  if (input.startsAt !== undefined) item.startsAt = parseOptionalDate(input.startsAt);
  if (input.endsAt !== undefined) item.endsAt = parseOptionalDate(input.endsAt);
  if (input.shuffleQuestions !== undefined) item.shuffleQuestions = input.shuffleQuestions;
  if (input.shuffleOptions !== undefined) item.shuffleOptions = input.shuffleOptions;
  if (input.status !== undefined) item.status = input.status;

  if (item.questionMode === "manual" && item.questionIds.length === 0) {
    throw Errors.badRequest("ম্যানুয়াল পদ্ধতিতে অন্তত একটি প্রশ্ন বাছাই করতে হবে");
  }

  await item.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "model_test.update",
    entityType: "model_test",
    entityId: slug,
    before,
    after: item.toObject(),
  });
  return item.toObject();
}

export async function deleteModelTest(ctx: Ctx, slug: string) {
  const item = await ModelTest.findOne({ slug, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("মডেল টেস্টটি পাওয়া যায়নি");

  item.deletedAt = new Date();
  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "model_test.delete",
    entityType: "model_test",
    entityId: slug,
    before: { title: item.title },
  });
}
