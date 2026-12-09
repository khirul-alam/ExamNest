// backend/src/scripts/test-content.ts
import type { Request } from "express";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { AuditLog } from "../modules/audit/audit-log.model.js";
import * as chapters from "../modules/content/chapter.service.js";
import { ChapterTopic } from "../modules/content/chapter-topic.model.js";
import { Mcq } from "../modules/content/mcq.model.js";
import * as placements from "../modules/content/placement.service.js";
import * as subjects from "../modules/content/subject.service.js";
import * as topics from "../modules/content/topic.service.js";

// কনটেন্ট নিয়মগুলোর স্বয়ংক্রিয় পরীক্ষা: npm run test:content
// ⚠️ আসল ডাটাবেজে হাত দেয় না; আলাদা "ExamNest_test" ডাটাবেজ ব্যবহার করে এবং শেষে মুছে ফেলে।
const TEST_DB = "ExamNest_test";

const ctx = {
  actor: { id: "test-user", email: "test@example.com", name: "Test", role: "super_admin" as const },
  req: { ip: "127.0.0.1", get: () => "test-script" } as unknown as Request,
};

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean) {
  if (condition) passed += 1;
  else failed += 1;
  console.log(condition ? "  ✔" : "  ✘", name);
}

// নিয়ম ভাঙলে ত্রুটি আসা উচিত এবং বার্তায় নির্দিষ্ট লেখা থাকা উচিত
async function expectRule(name: string, fn: () => Promise<unknown>, contains: string) {
  try {
    await fn();
    check(`${name} (ত্রুটি আসেনি!)`, false);
  } catch (error) {
    check(`${name}`, error instanceof Error && error.message.includes(contains));
  }
}

// পরীক্ষার জন্য নমুনা MCQ (extra দিয়ে ঘর বদলানো যায়)
const sampleMcq = (extra: Record<string, unknown>): Record<string, unknown> => ({
  text: "প্রশ্ন",
  options: ["ক", "খ", "গ", "ঘ"],
  correctIndex: 0,
  primarySubjectSlug: "s1",
  status: "published",
  ...extra,
});

async function main() {
  await mongoose.connect(env.MONGODB_URI, { dbName: TEST_DB, serverSelectionTimeoutMS: 10_000 });
  if (mongoose.connection.name !== TEST_DB) throw new Error("পরীক্ষার ডাটাবেজ ঠিক নেই; থামানো হলো");
  await mongoose.connection.dropDatabase();
  await Promise.all([Mcq.init(), ChapterTopic.init()]);
  console.log(`\n🧪 কনটেন্ট নিয়ম পরীক্ষা (ডাটাবেজ: ${TEST_DB})\n`);

  console.log("বিষয়");
  await subjects.createSubject(ctx, { name: "বিষয় ১", nameEn: "S1", slug: "s1" });
  await subjects.createSubject(ctx, { name: "বিষয় ২", nameEn: "S2", slug: "s2" });
  await expectRule("ডুপ্লিকেট স্লাগ আটকায়", () => subjects.createSubject(ctx, { name: "x", nameEn: "", slug: "s1" }), "আগে থেকেই");
  await expectRule("ভুল স্লাগ আটকায়", () => subjects.createSubject(ctx, { name: "x", nameEn: "", slug: "Bad Slug" }), "স্লাগে শুধু");
  await expectRule("ভুল রঙ আটকায়", () => subjects.updateSubject(ctx, "s1", { color: "red" }), "রঙ");
  await subjects.moveSubject(ctx, "s2", -1);
  check("বিষয়ের ক্রম বদলায়", (await subjects.listSubjects())[0]?.slug === "s2");
  await expectRule("সীমার বাইরে সরানো যায় না", () => subjects.moveSubject(ctx, "s2", -1), "আর সরানো");

  console.log("অধ্যায়, টপিক ও সংযোগ");
  const c1 = await chapters.addChapter(ctx, "s1", "অধ্যায় ১");
  const c2 = await chapters.addChapter(ctx, "s1", "অধ্যায় ২");
  const d1 = await chapters.addChapter(ctx, "s2", "অন্য বিষয়ের অধ্যায়");
  check("অধ্যায়ের ক্রম ১, ২", c1.order === 1 && c2.order === 2);

  await topics.createTopic(ctx, { name: "টপিক ১", slug: "t1" });
  await expectRule("টপিকের ডুপ্লিকেট স্লাগ আটকায়", () => topics.createTopic(ctx, { name: "x", slug: "t1" }), "আগে থেকেই");

  const p1 = await placements.addPlacement(ctx, c1.slug, "t1");
  check("প্রথম সংযোগ মূল হয়", p1.primary === true);
  await expectRule("একই বিষয়ে দ্বিতীয়বার যুক্ত হয় না", () => placements.addPlacement(ctx, c2.slug, "t1"), "আগে থেকেই");
  const p2 = await placements.addPlacement(ctx, d1.slug, "t1");
  check("অন্য বিষয়ে যুক্ত হয়, মূল হয় না", p2.primary === false);

  console.log("টপিক প্রকাশ, বন্ধ ও MCQ");
  await expectRule("বিষয়বস্তু ছাড়া প্রকাশ হয় না", () => topics.setTopicStatus(ctx, "t1", "published"), "বিষয়বস্তু ছাড়া");
  await expectRule("Draft থেকে সরাসরি বন্ধ হয় না", () => topics.setTopicStatus(ctx, "t1", "closed"), "সরাসরি");
  await topics.updateTopic(ctx, "t1", { content: "বিষয়বস্তু" });
  await topics.setTopicStatus(ctx, "t1", "published");

  await Mcq.insertMany([
    sampleMcq({ topicSlugs: ["t1"], text: "শুধু-t1" }),
    sampleMcq({ topicSlugs: ["t1", "t2"], text: "দুই-টপিকে" }),
    sampleMcq({ topicSlugs: ["t1"], examLinks: [{ examId: "e1", order: 1 }], text: "পরীক্ষায়-আছে" }),
    sampleMcq({ topicSlugs: ["t1"], status: "draft", text: "ড্রাফট" }),
  ]);
  check("বন্ধযোগ্য MCQ ঠিক ১টি", (await topics.countClosableMcqs("t1")) === 1);

  const closed = await topics.setTopicStatus(ctx, "t1", "closed", "কারণ", true);
  check("টপিক বন্ধে ১টি MCQ-ও বন্ধ", closed.closedMcqs === 1);
  check("অন্য MCQ খোলা থাকে", (await Mcq.countDocuments({ status: "published" })) === 2);

  // হাতে বন্ধ করা MCQ টপিক চালুতে ফিরবে না
  await Mcq.updateOne({ text: "দুই-টপিকে" }, { $set: { status: "closed" } });
  const reopened = await topics.setTopicStatus(ctx, "t1", "published");
  check("টপিক চালুতে ১টি MCQ ফিরে আসে", reopened.restoredMcqs === 1);
  check("হাতে বন্ধ MCQ বন্ধই থাকে", (await Mcq.findOne({ text: "দুই-টপিকে" }))?.status === "closed");

  console.log("মোছার নিয়ম");
  await expectRule("যুক্ত টপিক মোছা যায় না", () => topics.deleteTopic(ctx, "t1"), "অধ্যায়ে যুক্ত");
  await expectRule("টপিকওয়ালা অধ্যায় মোছা যায় না", () => chapters.deleteChapter(ctx, c1.slug), "টপিক যুক্ত আছে");

  await placements.removePlacement(ctx, c1.slug, "t1");
  check("মূল সংযোগ সরলে অন্যটি মূল হয়", (await ChapterTopic.findOne({ topicSlug: "t1" }))?.primary === true);
  await placements.removePlacement(ctx, d1.slug, "t1");

  await expectRule("MCQ থাকলে টপিক মোছা যায় না", () => topics.deleteTopic(ctx, "t1"), "MCQ যুক্ত");
  await Mcq.deleteMany({});
  await topics.deleteTopic(ctx, "t1");
  check("soft delete: তালিকা থেকে সরে যায়", (await topics.listTopics({})).length === 0);
  await expectRule("মোছা টপিকের স্লাগ আটকে থাকে", () => topics.createTopic(ctx, { name: "x", slug: "t1" }), "আগে থেকেই");
  await chapters.deleteChapter(ctx, c1.slug);

  console.log("ক্রম, কপি ও তালিকা");
  await topics.createTopic(ctx, { name: "ক", slug: "ta" });
  await topics.createTopic(ctx, { name: "খ", slug: "tb" });
  await placements.addPlacement(ctx, c2.slug, "ta");
  await placements.addPlacement(ctx, c2.slug, "tb");
  await placements.movePlacement(ctx, c2.slug, "tb", -1);
  check("সংযোগের ক্রম বদলায়", (await placements.listPlacements(c2.slug))[0]?.topicSlug === "tb");
  await placements.removePlacement(ctx, c2.slug, "tb");
  check("সরানোর পর ক্রম আবার ১", (await placements.listPlacements(c2.slug))[0]?.order === 1);

  const copy = await topics.duplicateTopic(ctx, "ta");
  check("কপি করা টপিক Draft ও যুক্তহীন", copy.status === "draft" && copy.slug === "ta-copy");
  const list = await topics.listTopics({ q: "ta" });
  check("তালিকায় placementCount ঠিক", list.find((t) => t.slug === "ta")?.placementCount === 1);
  const detail = await topics.getTopicDetail("ta");
  check("বিস্তারিতে অধ্যায়ের নাম আসে", detail.placements[0]?.chapterName === "অধ্যায় ২");

  console.log("Audit Log");
  check("প্রতিটি কাজে Audit Log জমেছে", (await AuditLog.countDocuments()) > 15);
  await expectRule("Audit Log মোছা নিষিদ্ধ", () => AuditLog.deleteMany({}) as unknown as Promise<unknown>, "পরিবর্তন বা মোছা");

  await mongoose.connection.dropDatabase();
  console.log(`\nফলাফল: ${passed}টি সফল, ${failed}টি ব্যর্থ`);
  console.log(failed === 0 ? "✅ সব ঠিক আছে" : "❌ কিছু পরীক্ষা ব্যর্থ; ওপরের ✘ লাইনগুলো দেখুন");
}

main()
  .catch((error) => {
    console.error("❌ পরীক্ষা চালানো যায়নি:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    if (failed > 0) process.exitCode = 1;
  });