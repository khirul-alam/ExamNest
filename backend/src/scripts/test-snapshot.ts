// backend/src/scripts/test-snapshot.ts
import type { Request } from "express";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import * as chapters from "../modules/content/chapter.service.js";
import { getContentSnapshot } from "../modules/content/content-snapshot.service.js";
import * as mcqs from "../modules/content/mcq.service.js";
import * as placements from "../modules/content/placement.service.js";
import * as subjects from "../modules/content/subject.service.js";
import * as topics from "../modules/content/topic.service.js";

// অ্যাডমিন প্যানেলের পুরো-কনটেন্ট (snapshot) ও ইতিহাসের বাক্যের পরীক্ষা: npm run test:snapshot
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

async function main() {
  await mongoose.connect(env.MONGODB_URI, { dbName: TEST_DB, serverSelectionTimeoutMS: 10_000 });
  if (mongoose.connection.name !== TEST_DB) throw new Error("পরীক্ষার ডাটাবেজ ঠিক নেই; থামানো হলো");
  await mongoose.connection.dropDatabase();
  console.log(`\n🧪 পুরো-কনটেন্ট ও ইতিহাস পরীক্ষা (ডাটাবেজ: ${TEST_DB})\n`);

  await subjects.createSubject(ctx, { name: "বাংলা", nameEn: "Bangla", slug: "bangla" });
  const chapter = await chapters.addChapter(ctx, "bangla", "প্রথম অধ্যায়");
  await topics.createTopic(ctx, { name: "ভাষা আন্দোলন", slug: "language-movement" });
  await topics.updateTopic(ctx, "language-movement", { content: "লেখা" });
  await placements.addPlacement(ctx, chapter.slug, "language-movement");
  await topics.setTopicStatus(ctx, "language-movement", "published");
  const created = await mcqs.createMcq(ctx, {
    text: "ভাষা দিবস কবে?",
    options: ["২১ ফেব্রুয়ারি", "২৬ মার্চ", "১৬ ডিসেম্বর", "১৪ এপ্রিল"],
    correctIndex: 0,
    explanation: "",
    bookReference: "",
    primarySubjectSlug: "bangla",
    topicSlugs: ["language-movement"],
    difficulty: "",
    source: "",
    tags: [],
    examLinks: [],
  });
  await topics.createTopic(ctx, { name: "মোছার টপিক", slug: "to-delete" });
  await topics.deleteTopic(ctx, "to-delete");

  const snap = await getContentSnapshot();

  console.log("গঠন");
  check("১টি বিষয়, ১টি অধ্যায়", snap.subjects.length === 1 && snap.chapters.length === 1);
  check("মোছা টপিক বাদ; ১টি টপিক", snap.topics.length === 1 && snap.topics[0].slug === "language-movement");
  check("টপিকের updatedAt সংখ্যা (ms)", typeof snap.topics[0].updatedAt === "number" && snap.topics[0].updatedAt > 0);
  check("সংযোগ মূল ও দৃশ্যমান", snap.placements.length === 1 && snap.placements[0].primary && snap.placements[0].visible);
  const mcq = snap.mcqs[0];
  check("MCQ-র id স্ট্রিং ও সময় সংখ্যা", snap.mcqs.length === 1 && mcq.id === String(created.mcq._id) && mcq.createdAt > 0);
  check("MCQ-র অপশন ৪টি", mcq.options.length === 4 && mcq.correctIndex === 0);

  console.log("ইতিহাস (নতুন আগে, বাংলা বাক্য)");
  const texts = snap.history.map((h) => h.text);
  check("ইতিহাস নতুন-আগে সাজানো", snap.history.every((h, i, arr) => i === 0 || arr[i - 1].at >= h.at));
  check("নতুন বিষয়ের বাক্য", texts.includes("নতুন বিষয় তৈরি: বাংলা"));
  check("অধ্যায় যোগের বাক্য", texts.some((t) => t.startsWith("অধ্যায় যোগ: প্রথম অধ্যায় (বাংলা)")));
  check("টপিক সংযোগের বাক্য (টপিকের নাম দিয়ে)", texts.some((t) => t.includes('"ভাষা আন্দোলন" যুক্ত হয়েছে: বাংলা › প্রথম অধ্যায়')));
  check("টপিক প্রকাশের বাক্য", texts.includes("টপিক প্রকাশ করা হয়েছে: ভাষা আন্দোলন"));
  check("MCQ তৈরির বাক্য", texts.some((t) => t.startsWith("নতুন MCQ তৈরি (Draft): ভাষা দিবস কবে?")));
  check("টপিক মোছার বাক্য", texts.includes("টপিক মোছা হয়েছে (রিসাইকেল বিনে): মোছার টপিক"));
  const topicEntries = snap.history.filter((h) => h.kind === "topic" && h.target === "language-movement");
  check("টপিকের ইতিহাস target স্লাগ দিয়ে মেলে (৪টি: তৈরি, বিষয়বস্তু, সংযোগ, প্রকাশ)", topicEntries.length === 4);
  const mcqEntries = snap.history.filter((h) => h.kind === "mcq" && h.target === mcq.id);
  check("MCQ-র ইতিহাস id দিয়ে মেলে", mcqEntries.length === 1);

  await mongoose.connection.dropDatabase();
  console.log(`\nফলাফল: ${passed}টি সফল, ${failed}টি ব্যর্থ`);
  console.log(failed === 0 ? "✅ সব ঠিক আছে" : "❌ কিছু পরীক্ষা ব্যর্থ; ওপরের ✘ লাইনগুলো দেখুন");
}

main()
  .catch((error) => {
    console.error("❌ পরীক্ষা চালানো যায়নি:", error instanceof Error ? error.stack : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    if (failed > 0) process.exitCode = 1;
  });