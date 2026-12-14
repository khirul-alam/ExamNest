// backend/src/modules/jobs/job.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { Job } from "./job.model.js";

// "Demo-এর মতো স্থিতিশীল" slug তৈরি: ascii অক্ষর থাকলে সেগুলো থেকে, নইলে ফাঁকা
// (বাংলা-মাত্র নামে ফাঁকা ফেরত দেয়, তখন কলার র‍্যান্ডম slug ব্যবহার করবে)
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export type JobInput = {
  org: string;
  category: string;
  summary: string;
  posts: string;
  salary: string;
  deadline: string;
  publishedAt: string;
  qualification: string;
  applyInfo: string;
  applyUrl: string;
  status?: "draft" | "published";
};

// base খালি থাকলে (বাংলা-মাত্র নাম) র‍্যান্ডম slug ব্যবহার করে
function randomSlug(): string {
  return `job-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// ইউনিক slug: base খালি হলে random, দরকার হলে -2, -3... যুক্ত করে
async function uniqueSlug(base: string): Promise<string> {
  const root = base || randomSlug();
  let candidate = root;
  let n = 2;
  while (await Job.exists({ slug: candidate, deletedAt: { $exists: false } })) {
    candidate = `${root}-${n}`;
    n += 1;
  }
  return candidate;
}

export async function listJobs(filter?: { category?: string; status?: string }) {
  const query: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (filter?.category) query.category = filter.category;
  if (filter?.status) query.status = filter.status;
  else query.status = "published"; // পাবলিক ডিফল্ট: শুধু প্রকাশিত
  return Job.find(query).sort({ publishedAt: -1 }).lean();
}

export async function getJob(slug: string) {
  const job = await Job.findOne({ slug, deletedAt: { $exists: false } }).lean();
  if (!job) throw Errors.missing("বিজ্ঞপ্তিটি পাওয়া যায়নি");
  return job;
}

export async function createJob(ctx: Ctx, input: JobInput) {
  const created = await Job.create({
    slug: await uniqueSlug(slugify(input.org)),
    org: input.org,
    category: input.category,
    summary: input.summary,
    posts: input.posts,
    salary: input.salary,
    deadline: input.deadline,
    publishedAt: input.publishedAt,
    qualification: input.qualification,
    applyInfo: input.applyInfo,
    applyUrl: input.applyUrl,
    status: input.status ?? "published",
  });
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "job.create",
    entityType: "job",
    entityId: created.slug,
    after: { org: created.org, category: created.category },
  });
  return created.toObject();
}

export async function updateJob(ctx: Ctx, slug: string, input: Partial<JobInput>) {
  const job = await Job.findOne({ slug, deletedAt: { $exists: false } });
  if (!job) throw Errors.missing("বিজ্ঞপ্তিটি পাওয়া যায়নি");
  const before = job.toObject();

  const patch: Record<string, unknown> = {};
  if (input.org !== undefined) patch.org = input.org;
  if (input.category !== undefined) patch.category = input.category;
  if (input.summary !== undefined) patch.summary = input.summary;
  if (input.posts !== undefined) patch.posts = input.posts;
  if (input.salary !== undefined) patch.salary = input.salary;
  if (input.deadline !== undefined) patch.deadline = input.deadline;
  if (input.publishedAt !== undefined) patch.publishedAt = input.publishedAt;
  if (input.qualification !== undefined) patch.qualification = input.qualification;
  if (input.applyInfo !== undefined) patch.applyInfo = input.applyInfo;
  if (input.applyUrl !== undefined) patch.applyUrl = input.applyUrl;
  if (input.status !== undefined) patch.status = input.status;

  Object.assign(job, patch);
  await job.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "job.update",
    entityType: "job",
    entityId: slug,
    before,
    after: job.toObject(),
  });
  return job.toObject();
}

export async function deleteJob(ctx: Ctx, slug: string) {
  const job = await Job.findOne({ slug, deletedAt: { $exists: false } });
  if (!job) throw Errors.missing("বিজ্ঞপ্তিটি পাওয়া যায়নি");

  job.deletedAt = new Date();
  await job.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "job.delete",
    entityType: "job",
    entityId: slug,
    before: { org: job.org },
  });
}
