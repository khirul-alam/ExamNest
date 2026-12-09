// backend/src/modules/content/mcq.service.ts
import mongoose from "mongoose";
import { writeAuditLog } from "../../lib/audit.js";
import { toBanglaNumber } from "../../lib/bangla.js";
import { AppError, Errors } from "../../lib/errors.js";
import type { Ctx } from "./content.ctx.js";
import { LIMITS } from "./content.limits.js";
import { Mcq } from "./mcq.model.js";
import {
  buildGroup,
  findDuplicateMatches,
  normalizeText,
  type DuplicateGroup,
  type PoolMcq,
} from "./mcq-utils.js";
import { Subject } from "./subject.model.js";
import { Topic } from "./topic.model.js";

export const optionLabels = ["ক", "খ", "গ", "ঘ"] as const;

export type Difficulty = "" | "easy" | "medium" | "hard";
const difficulties: readonly Difficulty[] = ["", "easy", "medium", "hard"];
export type McqStatus = "draft" | "published" | "closed";

// MCQ তৈরি, সম্পাদনা ও ইমপোর্টের ইনপুট (status না দিলে Draft)
export type McqInput = {
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  bookReference: string;
  primarySubjectSlug: string;
  topicSlugs: string[];
  difficulty: Difficulty;
  source: string;
  tags: string[];
  examLinks: { examId: string; order: number }[];
  status?: "draft" | "published";
};

export type McqIssue = {
  kind: "invalid" | "duplicate";
  message: string;
  duplicateOf?: string;
};

const notDeleted = { deletedAt: { $exists: false } };

const uniq = (list: string[]) => Array.from(new Set(list));

// ইনপুটের ফাঁকা জায়গা ছাঁটা ও পুনরাবৃত্তি বাদ
export function cleanMcqInput(input: McqInput): McqInput {
  return {
    ...input,
    text: input.text.trim(),
    options: input.options.map((option) => option.trim()),
    explanation: input.explanation.trim(),
    bookReference: input.bookReference.trim(),
    source: input.source.trim(),
    tags: uniq(input.tags.map((tag) => tag.trim()).filter(Boolean)),
    topicSlugs: uniq(input.topicSlugs),
  };
}

// ---- যাচাইয়ের পরিবেশ (ডাটাবেজ থেকে একবারে আনা তথ্য) ----

export type ValidationEnv = {
  subjectSlugs: Set<string>;
  topicSlugs: Set<string>;
  // ডাটাবেজের (মোছা নয়, নিজে বাদে) MCQ, স্বাভাবিকীকৃত লেখার চাবি দিয়ে
  byTextKey: Map<string, PoolMcq[]>;
  // পরীক্ষা+প্রশ্ননম্বর দখল করা MCQ, চাবি "examId#order"
  examSlots: Map<string, PoolMcq>;
};

type LeanMcq = {
  _id: unknown;
  text: string;
  options: string[];
  correctIndex: number;
  examLinks?: { examId: string; order: number }[];
};

function toPool(doc: LeanMcq): PoolMcq {
  return {
    id: String(doc._id),
    text: doc.text,
    options: doc.options,
    correctIndex: doc.correctIndex,
    examLinks: (doc.examLinks ?? []).map((l) => ({ examId: l.examId, order: l.order })),
  };
}

// একটি বা অনেকগুলো ইনপুট যাচাইয়ের জন্য দরকারি সব তথ্য ডাটাবেজ থেকে একবারে আনা
// (CSV ইমপোর্টে প্রতি সারিতে আলাদা কোয়েরি না করে একবারেই)
export async function loadValidationEnv(inputs: McqInput[], selfId?: string): Promise<ValidationEnv> {
  const [subjects, topics] = await Promise.all([
    Subject.find({}, { slug: 1 }).lean(),
    Topic.find(notDeleted, { slug: 1 }).lean(),
  ]);

  const keys = Array.from(new Set(inputs.map((i) => normalizeText(i.text.trim())).filter(Boolean)));
  const textDocs = keys.length
    ? await Mcq.find({ ...notDeleted, textKey: { $in: keys } }).lean()
    : [];

  const slotPairs = inputs.flatMap((i) => i.examLinks.map((l) => ({ examId: l.examId, order: l.order })));
  const slotDocs = slotPairs.length
    ? await Mcq.find({
        ...notDeleted,
        // বিস্তৃত কোয়েরি (একই MCQ-র ভিন্ন সংযোগের সাথেও মিলতে পারে); নিচে প্রতিটি সংযোগ আলাদা করে ছাঁকা হয়
        $or: slotPairs.map((p) => ({ "examLinks.examId": p.examId, "examLinks.order": p.order })),
      }).lean()
    : [];

  const byTextKey = new Map<string, PoolMcq[]>();
  for (const doc of textDocs) {
    if (selfId && String(doc._id) === selfId) continue;
    const list = byTextKey.get(doc.textKey ?? "") ?? [];
    list.push(toPool(doc));
    byTextKey.set(doc.textKey ?? "", list);
  }

  const examSlots = new Map<string, PoolMcq>();
  for (const doc of slotDocs) {
    if (selfId && String(doc._id) === selfId) continue;
    const pool = toPool(doc);
    for (const link of pool.examLinks) examSlots.set(`${link.examId}#${link.order}`, pool);
  }

  return {
    subjectSlugs: new Set(subjects.map((s) => s.slug)),
    topicSlugs: new Set(topics.map((t) => t.slug)),
    byTextKey,
    examSlots,
  };
}

const invalid = (message: string): McqIssue => ({ kind: "invalid", message });

// MCQ-র সব নিয়ম যাচাই। প্রথম সমস্যাটি ফেরত দেয়, ঠিক থাকলে null।
// extra: ইমপোর্টে ফাইলের আগের সারিগুলো (ডাটাবেজে এখনো নেই)।
// ⚠️ বিগত পরীক্ষার আইডি আছে কিনা এখানে যাচাই হয় না; পরীক্ষার মডেল (ধাপ ১২) আসার পর যোগ হবে।
export function validateMcqInput(raw: McqInput, env: ValidationEnv, extra: PoolMcq[] = []): McqIssue | null {
  const input = cleanMcqInput(raw);

  if (!input.text) return invalid("প্রশ্ন লিখুন");
  if (input.text.length > LIMITS.mcqText) {
    return invalid(`প্রশ্ন ${toBanglaNumber(LIMITS.mcqText)} অক্ষরের বেশি হতে পারবে না`);
  }

  if (input.options.length !== 4) return invalid("ঠিক ৪টি অপশন দিতে হবে");
  for (let i = 0; i < 4; i += 1) {
    if (!input.options[i]) return invalid(`অপশন ${optionLabels[i]} খালি`);
    if (input.options[i].length > LIMITS.option) {
      return invalid(`অপশন ${toBanglaNumber(LIMITS.option)} অক্ষরের বেশি হতে পারবে না`);
    }
  }
  if (new Set(input.options.map(normalizeText)).size !== 4) {
    return invalid("দুটি অপশন একই রকম, প্রতিটি আলাদা হতে হবে");
  }

  if (!Number.isInteger(input.correctIndex) || input.correctIndex < 0 || input.correctIndex > 3) {
    return invalid("সঠিক উত্তর বেছে নিন");
  }

  if (input.explanation.length > LIMITS.mcqExplanation) {
    return invalid(`ব্যাখ্যা ${toBanglaNumber(LIMITS.mcqExplanation)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (input.bookReference.length > LIMITS.bookReference) {
    return invalid(`বই রেফারেন্স ${toBanglaNumber(LIMITS.bookReference)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (input.source.length > LIMITS.source) {
    return invalid(`উৎস ${toBanglaNumber(LIMITS.source)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (!difficulties.includes(input.difficulty)) return invalid("কঠিনতা সঠিক নয়");

  if (input.tags.length > LIMITS.tags) {
    return invalid(`ট্যাগ সর্বোচ্চ ${toBanglaNumber(LIMITS.tags)}টি দেওয়া যায়`);
  }
  if (input.tags.some((tag) => tag.length > LIMITS.tag)) {
    return invalid(`প্রতিটি ট্যাগ ${toBanglaNumber(LIMITS.tag)} অক্ষরের বেশি হতে পারবে না`);
  }

  if (!env.subjectSlugs.has(input.primarySubjectSlug)) return invalid("মূল বিষয় বেছে নিন");

  for (const slug of input.topicSlugs) {
    if (!env.topicSlugs.has(slug)) return invalid(`টপিক "${slug}" টপিক লাইব্রেরিতে নেই`);
  }

  if (input.status !== undefined && input.status !== "draft" && input.status !== "published") {
    return invalid("অবস্থা সঠিক নয়");
  }

  const seenExams = new Set<string>();
  for (const link of input.examLinks) {
    if (!/^[a-z0-9-]+$/.test(link.examId)) return invalid(`পরীক্ষার আইডি "${link.examId}" সঠিক নয়`);
    if (seenExams.has(link.examId)) return invalid("একই পরীক্ষা দুবার যুক্ত করা যায় না");
    seenExams.add(link.examId);
    if (!Number.isInteger(link.order) || link.order < 1 || link.order > 1000) {
      return invalid("পরীক্ষার প্রশ্ন নম্বর ১ থেকে ১০০০-এর মধ্যে একটি পূর্ণ সংখ্যা হতে হবে");
    }
    const clash =
      env.examSlots.get(`${link.examId}#${link.order}`) ??
      extra.find((m) => m.examLinks.some((l) => l.examId === link.examId && l.order === link.order));
    if (clash) {
      return invalid(`এই পরীক্ষায় প্রশ্ন নং ${toBanglaNumber(link.order)} আগে থেকেই আছে (MCQ ${clash.id})`);
    }
  }

  // হুবহু একই প্রশ্ন (লেখা ও অপশন এক) সংরক্ষণ আটকানো হয়
  const pool = [...(env.byTextKey.get(normalizeText(input.text)) ?? []), ...extra];
  const exact = findDuplicateMatches(input, pool).find((match) => match.sameOptions);
  if (exact) {
    return {
      kind: "duplicate",
      duplicateOf: exact.mcq.id,
      message: `হুবহু একই প্রশ্ন আগে থেকেই আছে (${exact.mcq.id})${
        exact.sameAnswer ? "" : ", তবে সঠিক উত্তর ভিন্ন"
      }`,
    };
  }

  return null;
}

// যাচাই-সমস্যাকে HTTP ত্রুটিতে রূপান্তর
function issueToError(issue: McqIssue): AppError {
  return issue.kind === "duplicate"
    ? new AppError(409, "DUPLICATE_MCQ", issue.message)
    : Errors.rule(issue.message);
}

// একই লেখা কিন্তু ভিন্ন অপশনের প্রশ্ন: সংরক্ষণ হয়, তবে সতর্কতা যায়
function softWarnings(input: McqInput, env: ValidationEnv): string[] {
  const matches = findDuplicateMatches(input, env.byTextKey.get(normalizeText(input.text)) ?? []).filter(
    (m) => !m.sameOptions,
  );
  return matches
    .slice(0, 3)
    .map(
      (m) =>
        `একই লেখার প্রশ্ন আছে (${m.mcq.id}), অপশন ${m.sameAnswer ? "ভিন্ন" : "ও সঠিক উত্তর ভিন্ন"}। পরে ডুপ্লিকেট পেজে যাচাই করুন`,
    );
}

function parseId(id: string): string {
  if (!mongoose.isValidObjectId(id)) throw Errors.missing("MCQ পাওয়া যায়নি");
  return id;
}

const snippet = (text: string, length = 40) => (text.length > length ? `${text.slice(0, length)}…` : text);

// ---- তালিকা ও বিস্তারিত ----

export type McqListFilter = {
  q?: string;
  status?: McqStatus;
  subjectSlug?: string;
  topicSlug?: string;
  difficulty?: Difficulty;
  page: number;
  limit: number;
};

export async function listMcqs(filter: McqListFilter) {
  const query: Record<string, unknown> = { ...notDeleted };
  if (filter.status) query.status = filter.status;
  if (filter.subjectSlug) query.primarySubjectSlug = filter.subjectSlug;
  if (filter.topicSlug) query.topicSlugs = filter.topicSlug;
  if (filter.difficulty !== undefined) query.difficulty = filter.difficulty;
  if (filter.q) {
    const escaped = filter.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.text = { $regex: escaped, $options: "i" };
  }

  const [items, total] = await Promise.all([
    Mcq.find(query)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((filter.page - 1) * filter.limit)
      .limit(filter.limit)
      .lean(),
    Mcq.countDocuments(query),
  ]);
  return { items, total, page: filter.page, limit: filter.limit };
}

export async function getMcq(id: string) {
  const mcq = await Mcq.findOne({ _id: parseId(id), ...notDeleted }).lean();
  if (!mcq) throw Errors.missing("MCQ পাওয়া যায়নি");
  return mcq;
}

// ফর্মে লেখার সময় সরাসরি ডুপ্লিকেট দেখানোর জন্য
export async function checkDuplicates(
  input: { text: string; options: string[]; correctIndex: number },
  selfId?: string,
) {
  const key = normalizeText(input.text);
  if (!key) return [];
  const docs = await Mcq.find({ ...notDeleted, textKey: key }).lean();
  const pool = docs.filter((d) => String(d._id) !== selfId).map(toPool);
  const byId = new Map(docs.map((d) => [String(d._id), d]));

  return findDuplicateMatches(input, pool).map((match) => ({
    id: match.mcq.id,
    text: match.mcq.text,
    status: byId.get(match.mcq.id)?.status,
    sameOptions: match.sameOptions,
    sameAnswer: match.sameAnswer,
  }));
}

// ভান্ডারের ডুপ্লিকেট-সন্দেহের গুচ্ছ (উত্তর-ভিন্ন গুচ্ছ আগে)
export async function listDuplicateGroups(limit = 200) {
  // ধাপ ১: কোন লেখার চাবি একাধিকবার আছে
  const repeated = await Mcq.aggregate<{ _id: string; count: number }>([
    { $match: { ...notDeleted, textKey: { $ne: "" } } },
    { $group: { _id: "$textKey", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: limit },
  ]);
  if (repeated.length === 0) return [];

  // ধাপ ২: সেই চাবিগুলোর MCQ এনে গুচ্ছ বানানো
  const docs = await Mcq.find({ ...notDeleted, textKey: { $in: repeated.map((r) => r._id) } }).lean();
  const byKey = new Map<string, typeof docs>();
  for (const doc of docs) {
    const list = byKey.get(doc.textKey ?? "") ?? [];
    list.push(doc);
    byKey.set(doc.textKey ?? "", list);
  }

  const result: DuplicateGroup<PoolMcq & { status: string; topicSlugs: string[] }>[] = [];
  for (const [key, list] of byKey) {
    if (list.length < 2) continue;
    result.push(buildGroup(key, list.map((d) => ({ ...toPool(d), status: d.status, topicSlugs: d.topicSlugs }))));
  }
  return result.sort((a, b) => Number(b.conflict) - Number(a.conflict));
}

// ---- তৈরি ও সম্পাদনা ----

export async function createMcq(ctx: Ctx, raw: McqInput) {
  const input = cleanMcqInput(raw);
  const env = await loadValidationEnv([input]);
  const issue = validateMcqInput(input, env);
  if (issue) throw issueToError(issue);

  const created = await Mcq.create({ ...input, status: input.status ?? "draft" });
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "mcq.create",
    entityType: "mcq",
    entityId: String(created._id),
    after: { text: snippet(created.text), status: created.status },
  });
  return { mcq: created.toObject(), warnings: softWarnings(input, env) };
}

const sameList = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export async function updateMcq(ctx: Ctx, id: string, raw: McqInput) {
  const mcq = await Mcq.findOne({ _id: parseId(id), ...notDeleted });
  if (!mcq) throw Errors.missing("MCQ পাওয়া যায়নি");
  const before = mcq.toObject();

  // সম্পাদনায় অবস্থা বদলায় না (অবস্থা আলাদা API-তে)
  const input = cleanMcqInput({ ...raw, status: undefined });
  const env = await loadValidationEnv([input], id);
  const issue = validateMcqInput(input, env);
  if (issue) throw issueToError(issue);

  const parts: string[] = [];
  if (before.text !== input.text) parts.push("প্রশ্ন বদল");
  if (before.correctIndex !== input.correctIndex) {
    parts.push(`সঠিক উত্তর: ${optionLabels[before.correctIndex]} → ${optionLabels[input.correctIndex]}`);
  }
  if (!sameList(before.options, input.options)) parts.push("অপশন বদল");
  if (before.explanation !== input.explanation) parts.push("ব্যাখ্যা বদল");
  if (before.primarySubjectSlug !== input.primarySubjectSlug) parts.push("মূল বিষয় বদল");
  if (!sameList(before.topicSlugs, input.topicSlugs)) parts.push("টপিক বদল");
  if (!sameList(before.examLinks, input.examLinks)) parts.push("পরীক্ষার সংযোগ বদল");
  if (
    before.difficulty !== input.difficulty ||
    before.source !== input.source ||
    before.bookReference !== input.bookReference ||
    !sameList(before.tags, input.tags)
  ) {
    parts.push("অন্যান্য তথ্য বদল");
  }

  // কিছুই বদলায়নি
  if (parts.length === 0) return { mcq: before, changed: false, warnings: [] as string[] };

  mcq.set({
    text: input.text,
    options: input.options,
    correctIndex: input.correctIndex,
    explanation: input.explanation,
    bookReference: input.bookReference,
    primarySubjectSlug: input.primarySubjectSlug,
    topicSlugs: input.topicSlugs,
    difficulty: input.difficulty,
    source: input.source,
    tags: input.tags,
    examLinks: input.examLinks,
  });
  // যে টপিকের সাথে বন্ধ হয়েছিল তার সংযোগ সরালে সেই চিহ্ন মুছে যায়
  if (mcq.closedWithTopic && !input.topicSlugs.includes(mcq.closedWithTopic)) {
    mcq.closedWithTopic = undefined;
  }
  await mcq.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "mcq.update",
    entityType: "mcq",
    entityId: id,
    before: { text: snippet(before.text), correctIndex: before.correctIndex },
    after: { text: snippet(mcq.text), correctIndex: mcq.correctIndex, changes: parts },
  });
  return { mcq: mcq.toObject(), changed: true, warnings: softWarnings(input, env) };
}

// ---- অবস্থা, একসাথে কাজ, মোছা ----

export async function setMcqStatus(ctx: Ctx, id: string, status: McqStatus) {
  const mcq = await Mcq.findOne({ _id: parseId(id), ...notDeleted });
  if (!mcq) throw Errors.missing("MCQ পাওয়া যায়নি");
  if (mcq.status === status) throw Errors.rule("MCQ আগে থেকেই এই অবস্থায় আছে");

  const from = mcq.status;
  mcq.status = status;
  mcq.closedWithTopic = undefined;
  await mcq.save();

  let action = "mcq.draft";
  if (status === "closed") action = "mcq.close";
  else if (from === "closed") action = "mcq.reopen";
  else if (status === "published") action = "mcq.publish";

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action,
    entityType: "mcq",
    entityId: id,
    before: { status: from },
    after: { status, text: snippet(mcq.text) },
  });
  return mcq.toObject();
}

function parseIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids));
  if (unique.length === 0) throw Errors.badRequest("কোনো MCQ বাছা হয়নি");
  if (unique.length > 500) throw Errors.badRequest("একবারে সর্বোচ্চ ৫০০টি MCQ বাছা যায়");
  if (unique.some((id) => !mongoose.isValidObjectId(id))) throw Errors.badRequest("MCQ-র আইডি সঠিক নয়");
  return unique;
}

export async function bulkSetMcqStatus(ctx: Ctx, ids: string[], status: McqStatus) {
  const list = parseIds(ids);
  const result = await Mcq.updateMany(
    { _id: { $in: list }, ...notDeleted, status: { $ne: status } },
    { $set: { status }, $unset: { closedWithTopic: "" } },
  );
  if (result.modifiedCount === 0) throw Errors.rule("নির্বাচিত MCQ-গুলো আগে থেকেই এই অবস্থায় আছে");

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "mcq.bulk_status",
    entityType: "mcq",
    entityId: "bulk",
    after: { status, count: result.modifiedCount, requested: list.length },
  });
  return { count: result.modifiedCount };
}

// একসাথে অনেক MCQ-তে একটি টপিক যুক্ত করা
export async function bulkAddTopic(ctx: Ctx, ids: string[], topicSlug: string) {
  const list = parseIds(ids);
  const topic = await Topic.findOne({ slug: topicSlug, ...notDeleted }).lean();
  if (!topic) throw Errors.missing("টপিক পাওয়া যায়নি");

  const result = await Mcq.updateMany(
    { _id: { $in: list }, ...notDeleted, topicSlugs: { $ne: topicSlug } },
    { $addToSet: { topicSlugs: topicSlug } },
  );
  if (result.modifiedCount === 0) throw Errors.rule("নির্বাচিত MCQ-গুলো আগে থেকেই এই টপিকে যুক্ত");

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "mcq.bulk_add_topic",
    entityType: "mcq",
    entityId: "bulk",
    after: { topicSlug, count: result.modifiedCount },
  });
  return { count: result.modifiedCount };
}

// মোছা (soft delete): বিগত পরীক্ষায় যুক্ত MCQ মোছা যায় না
export async function deleteMcq(ctx: Ctx, id: string) {
  const mcq = await Mcq.findOne({ _id: parseId(id), ...notDeleted });
  if (!mcq) throw Errors.missing("MCQ পাওয়া যায়নি");

  if (mcq.examLinks.length > 0) {
    throw Errors.rule(
      `MCQ-টি ${toBanglaNumber(mcq.examLinks.length)}টি বিগত পরীক্ষায় যুক্ত। আগে পরীক্ষার সংযোগ সরান, অথবা মোছার বদলে বন্ধ করুন`,
    );
  }

  mcq.deletedAt = new Date();
  await mcq.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "mcq.delete",
    entityType: "mcq",
    entityId: id,
    before: { text: snippet(mcq.text) },
  });
}