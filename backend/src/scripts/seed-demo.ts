// backend/src/scripts/seed-demo.ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { connectDb, disconnectDb } from "../db/connect.js";
import { AuditLog } from "../modules/audit/audit-log.model.js";
import { Chapter } from "../modules/content/chapter.model.js";
import { ChapterTopic } from "../modules/content/chapter-topic.model.js";
import { Mcq } from "../modules/content/mcq.model.js";
import { Subject } from "../modules/content/subject.model.js";
import { Topic } from "../modules/content/topic.model.js";

// ডেমো কনটেন্ট (বিষয়, অধ্যায়, টপিক, সংযোগ, MCQ) ডাটাবেজে ঢোকানো।
// ধাপ ১: npm run export-demo   (ফ্রন্টএন্ডের ডেমো ডাটা JSON ফাইলে নামে)
// ধাপ ২: npm run seed          (ফাইল পড়ে ডাটাবেজে ঢোকে; আগে থেকে কনটেন্ট থাকলে থামে)
//        npm run seed -- --reset  (বিষয়, অধ্যায়, টপিক, সংযোগ, MCQ মুছে নতুন করে ঢোকায়; ব্যবহারকারী ও Audit Log অক্ষত)
const fileArg = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
const filePath = resolve(fileArg ?? "seed-data/demo-content.json");
const reset = process.argv.includes("--reset");

const seedSchema = z.object({
  subjects: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      nameEn: z.string().default(""),
      icon: z.string(),
      color: z.string(),
      description: z.string().default(""),
      access: z.enum(["free", "premium"]),
      active: z.boolean(),
      order: z.number(),
    }),
  ),
  chapters: z.array(
    z.object({
      slug: z.string(),
      subjectSlug: z.string(),
      name: z.string(),
      order: z.number(),
      status: z.enum(["published", "closed"]),
    }),
  ),
  topics: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      status: z.enum(["draft", "published", "closed"]),
      closedReason: z.string().optional(),
      important: z.string().default(""),
      content: z.string().default(""),
      shortcut: z.string().default(""),
      bcsNote: z.string().default(""),
      deletedAt: z.number().optional(),
    }),
  ),
  placements: z.array(
    z.object({
      chapterSlug: z.string(),
      topicSlug: z.string(),
      order: z.number(),
      visible: z.boolean(),
      primary: z.boolean(),
    }),
  ),
  mcqs: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      options: z.array(z.string()).length(4),
      correctIndex: z.number().int().min(0).max(3),
      explanation: z.string().default(""),
      bookReference: z.string().default(""),
      primarySubjectSlug: z.string(),
      topicSlugs: z.array(z.string()).default([]),
      difficulty: z.enum(["", "easy", "medium", "hard"]).default(""),
      source: z.string().default(""),
      tags: z.array(z.string()).default([]),
      examLinks: z.array(z.object({ examId: z.string(), order: z.number() })).default([]),
      status: z.enum(["draft", "published", "closed"]),
      closedWithTopic: z.string().optional(),
      deletedAt: z.number().optional(),
    }),
  ),
});

async function main() {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf-8");
  } catch {
    throw new Error(`ফাইল পাওয়া যায়নি: ${filePath}\nআগে চালান: npm run export-demo`);
  }
  const parsed = seedSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    throw new Error(`ডেমো ফাইলের গঠন ঠিক নেই: ${parsed.error.issues[0]?.path.join(".")} — ${parsed.error.issues[0]?.message}`);
  }
  const data = parsed.data;

  await connectDb();

  const existing = {
    subjects: await Subject.countDocuments(),
    chapters: await Chapter.countDocuments(),
    topics: await Topic.countDocuments(),
    placements: await ChapterTopic.countDocuments(),
    mcqs: await Mcq.countDocuments(),
  };
  const hasContent = Object.values(existing).some((n) => n > 0);

  if (hasContent && !reset) {
    console.log("⚠️ ডাটাবেজে আগে থেকেই কনটেন্ট আছে:", existing);
    console.log("   আসল ডাটা বাঁচাতে কিছুই করা হয়নি।");
    console.log("   মুছে নতুন করে ঢোকাতে চাইলে: npm run seed -- --reset");
    process.exitCode = 1;
    return;
  }
  if (hasContent && reset) {
    console.log("🗑️ আগের কনটেন্ট মোছা হচ্ছে:", existing);
    await Promise.all([
      Subject.deleteMany({}),
      Chapter.deleteMany({}),
      Topic.deleteMany({}),
      ChapterTopic.deleteMany({}),
      Mcq.deleteMany({}),
    ]);
  }

  await Subject.insertMany(data.subjects);
  await Chapter.insertMany(data.chapters);
  await Topic.insertMany(
    data.topics.map(({ deletedAt, ...topic }) => ({ ...topic, ...(deletedAt ? { deletedAt: new Date(deletedAt) } : {}) })),
  );
  await ChapterTopic.insertMany(data.placements);
  await Mcq.insertMany(
    data.mcqs.map(({ id, deletedAt, ...mcq }) => ({
      ...mcq,
      legacyId: id,
      ...(deletedAt ? { deletedAt: new Date(deletedAt) } : {}),
    })),
  );

  // Audit Log-এ একটি লাইন (কোনো ব্যবহারকারীর নয়, সিস্টেমের কাজ)
  await AuditLog.create({
    actorId: "system",
    actorEmail: "system@examnest.local",
    actorRole: "super_admin",
    action: "seed.demo",
    entityType: "content",
    after: {
      subjects: data.subjects.length,
      chapters: data.chapters.length,
      topics: data.topics.length,
      placements: data.placements.length,
      mcqs: data.mcqs.length,
    },
  });

  console.log("✅ ডেমো ডাটা ঢোকানো হয়েছে:");
  console.log(
    `   বিষয় ${data.subjects.length}, অধ্যায় ${data.chapters.length}, টপিক ${data.topics.length}, ` +
      `সংযোগ ${data.placements.length}, MCQ ${data.mcqs.length}`,
  );
}

main()
  .catch((error) => {
    console.error("❌", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDb();
  });