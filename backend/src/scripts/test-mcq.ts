// backend/src/scripts/test-mcq.ts
import type { Request } from "express";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { parseCsv, toCsv } from "../lib/csv.js";
import * as chapters from "../modules/content/chapter.service.js";
import { Mcq } from "../modules/content/mcq.model.js";
import { analyzeCsv, commitImport } from "../modules/content/mcq-import.js";
import { normalizeText } from "../modules/content/mcq-utils.js";
import * as mcqs from "../modules/content/mcq.service.js";
import type { McqInput } from "../modules/content/mcq.service.js";
import * as placements from "../modules/content/placement.service.js";
import * as subjects from "../modules/content/subject.service.js";
import * as topics from "../modules/content/topic.service.js";

// MCQ নিয়ম, ডুপ্লিকেট শনাক্তকরণ ও CSV ইমপোর্টের স্বয়ংক্রিয় পরীক্ষা: npm run test:mcq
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

async function expectError(name: string, fn: () => Promise<unknown>, contains: string, code?: string) {
  try {
    await fn();
    check(`${name} (ত্রুটি আসেনি!)`, false);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const errCode = (error as { code?: string }).code;
    check(name, message.includes(contains) && (code === undefined || errCode === code));
  }
}

const base = (extra: Partial<McqInput> = {}): McqInput => ({
  text: "বিশ্বের বৃহত্তম গ্রহ কোনটি?",
  options: ["পৃথিবী", "বৃহস্পতি", "শনি", "মঙ্গল"],
  correctIndex: 1,
  explanation: "বৃহস্পতি বৃহত্তম",
  bookReference: "",
  primarySubjectSlug: "sci",
  topicSlugs: [],
  difficulty: "",
  source: "",
  tags: [],
  examLinks: [],
  ...extra,
});

async function main() {
  await mongoose.connect(env.MONGODB_URI, { dbName: TEST_DB, serverSelectionTimeoutMS: 10_000 });
  if (mongoose.connection.name !== TEST_DB) throw new Error("পরীক্ষার ডাটাবেজ ঠিক নেই; থামানো হলো");
  await mongoose.connection.dropDatabase();
  await Mcq.init();
  console.log(`\n🧪 MCQ নিয়ম ও CSV পরীক্ষা (ডাটাবেজ: ${TEST_DB})\n`);

  // প্রস্তুতি
  await subjects.createSubject(ctx, { name: "সাধারণ বিজ্ঞান", nameEn: "General Science", slug: "sci" });
  await subjects.createSubject(ctx, { name: "গণিত", nameEn: "Math", slug: "math" });
  const chapter = await chapters.addChapter(ctx, "sci", "অধ্যায়");
  await topics.createTopic(ctx, { name: "গ্রহ", slug: "planets" });
  await topics.createTopic(ctx, { name: "তারা", slug: "stars" });
  await placements.addPlacement(ctx, chapter.slug, "planets");

  console.log("স্বাভাবিকীকরণ");
  check("বাংলা সংখ্যা ও যতিচিহ্ন উপেক্ষিত", normalizeText("১০০ ডিগ্রি?") === normalizeText("100  ডিগ্রি"));

  console.log("MCQ তৈরির নিয়ম");
  await expectError("প্রশ্ন ফাঁকা", () => mcqs.createMcq(ctx, base({ text: "  " })), "প্রশ্ন লিখুন");
  await expectError("৩টি অপশন", () => mcqs.createMcq(ctx, base({ options: ["ক", "খ", "গ"] })), "ঠিক ৪টি অপশন");
  await expectError("অপশন ফাঁকা", () => mcqs.createMcq(ctx, base({ options: ["ক", "খ", "", "ঘ"] })), "অপশন গ খালি");
  await expectError("দুই অপশন একই", () => mcqs.createMcq(ctx, base({ options: ["ক", "ক ", "গ", "ঘ"] })), "একই রকম");
  await expectError("সঠিক উত্তর ভুল", () => mcqs.createMcq(ctx, base({ correctIndex: 4 })), "সঠিক উত্তর বেছে নিন");
  await expectError("মূল বিষয় নেই", () => mcqs.createMcq(ctx, base({ primarySubjectSlug: "nope" })), "মূল বিষয়");
  await expectError("অজানা টপিক", () => mcqs.createMcq(ctx, base({ topicSlugs: ["ghost"] })), "টপিক লাইব্রেরিতে নেই");
  await expectError("পরীক্ষা দুবার", () => mcqs.createMcq(ctx, base({ examLinks: [{ examId: "e1", order: 1 }, { examId: "e1", order: 2 }] })), "দুবার");
  await expectError("প্রশ্ন নম্বর সীমা", () => mcqs.createMcq(ctx, base({ examLinks: [{ examId: "e1", order: 0 }] })), "১ থেকে ১০০০");

  const first = await mcqs.createMcq(ctx, base({ topicSlugs: ["planets"], examLinks: [{ examId: "e1", order: 5 }] }));
  const firstId = String(first.mcq._id);
  check("প্রথম MCQ Draft হিসেবে তৈরি", first.mcq.status === "draft" && first.warnings.length === 0);

  console.log("ডুপ্লিকেট ও পরীক্ষার নম্বর");
  await expectError(
    "হুবহু একই প্রশ্ন আটকায় (বাংলা সংখ্যা/যতিচিহ্ন নির্বিশেষে)",
    () => mcqs.createMcq(ctx, base({ text: "বিশ্বের  বৃহত্তম গ্রহ কোনটি", options: ["মঙ্গল", "শনি", "বৃহস্পতি", "পৃথিবী"] })),
    "হুবহু একই প্রশ্ন",
    "DUPLICATE_MCQ",
  );
  await expectError("একই পরীক্ষায় একই নম্বর", () => mcqs.createMcq(ctx, base({ text: "অন্য প্রশ্ন", examLinks: [{ examId: "e1", order: 5 }] })), "আগে থেকেই আছে");
  const soft = await mcqs.createMcq(ctx, base({ options: ["ক", "খ", "গ", "ঘ"], correctIndex: 0 }));
  check("একই লেখা, ভিন্ন অপশন: সংরক্ষণ + সতর্কতা", soft.warnings.length === 1);
  const checkResult = await mcqs.checkDuplicates({ text: base().text, options: base().options, correctIndex: 2 });
  check("check API দুটি মিল দেখায়", checkResult.length === 2);
  const groups = await mcqs.listDuplicateGroups();
  check("ডুপ্লিকেট গুচ্ছ ১টি, উত্তর-ভিন্ন চিহ্নিত", groups.length === 1 && groups[0].conflict === true && groups[0].items.length === 2);

  console.log("সম্পাদনা, অবস্থা, মোছা");
  const same = await mcqs.updateMcq(ctx, firstId, base({ topicSlugs: ["planets"], examLinks: [{ examId: "e1", order: 5 }] }));
  check("কিছু না বদলালে changed=false", same.changed === false);
  const edited = await mcqs.updateMcq(ctx, firstId, base({ explanation: "নতুন ব্যাখ্যা", topicSlugs: ["planets"], examLinks: [{ examId: "e1", order: 5 }] }));
  check("ব্যাখ্যা বদল ধরা পড়ে", edited.changed === true);
  await expectError("নিজের পরীক্ষা-নম্বর নিজেকে আটকায় না, অন্যেরটা আটকায়", async () => {
    const other = await mcqs.createMcq(ctx, base({ text: "তৃতীয় প্রশ্ন", options: ["১", "২", "৩", "৪"] }));
    await mcqs.updateMcq(ctx, String(other.mcq._id), base({ text: "তৃতীয় প্রশ্ন", options: ["১", "২", "৩", "৪"], examLinks: [{ examId: "e1", order: 5 }] }));
  }, "আগে থেকেই আছে");

  await mcqs.setMcqStatus(ctx, firstId, "published");
  await expectError("একই অবস্থায় আবার", () => mcqs.setMcqStatus(ctx, firstId, "published"), "আগে থেকেই এই অবস্থায়");
  await expectError("বিগত পরীক্ষায় যুক্ত MCQ মোছা যায় না", () => mcqs.deleteMcq(ctx, firstId), "বিগত পরীক্ষায় যুক্ত");
  await expectError("ভুল আইডি", () => mcqs.getMcq("abc"), "পাওয়া যায়নি");

  const softId = String(soft.mcq._id);
  const bulk = await mcqs.bulkAddTopic(ctx, [firstId, softId], "stars");
  check("একসাথে টপিক যুক্ত", bulk.count === 2);
  await expectError("আবার যুক্ত করলে", () => mcqs.bulkAddTopic(ctx, [firstId, softId], "stars"), "আগে থেকেই এই টপিকে");
  const bulkStatus = await mcqs.bulkSetMcqStatus(ctx, [softId], "published");
  check("একসাথে প্রকাশ", bulkStatus.count === 1);
  await mcqs.deleteMcq(ctx, softId);
  const list = await mcqs.listMcqs({ page: 1, limit: 10, topicSlug: "stars" });
  check("মোছা MCQ তালিকায় নেই; ফিল্টার কাজ করে", list.items.length === 1 && list.total === 1);
  const search = await mcqs.listMcqs({ page: 1, limit: 10, q: "বৃহত্তম" });
  check("সার্চ কাজ করে", search.total >= 1);

  console.log("টপিক বন্ধের সাথে MCQ-র সংযোগ (B১-খ নিয়ম)");
  await topics.updateTopic(ctx, "stars", { content: "লেখা" });
  await topics.setTopicStatus(ctx, "stars", "published");
  const lone = await mcqs.createMcq(ctx, base({ text: "শুধু তারা", options: ["ক", "খ", "গ", "ঘ"], topicSlugs: ["stars"], status: "published" }));
  const closeResult = await topics.setTopicStatus(ctx, "stars", "closed", "পরীক্ষা", true);
  check("শুধু-তারা MCQ টপিকের সাথে বন্ধ", closeResult.closedMcqs === 1 && (await mcqs.getMcq(String(lone.mcq._id))).status === "closed");

  console.log("CSV পার্সার");
  const tricky = parseCsv('a,b\r\n"x, y","say ""hi"""\r\n"line1\nline2",z');
  check("উদ্ধৃতি, কমা, নতুন লাইন", tricky.ok && tricky.rows[1][0] === "x, y" && tricky.rows[1][1] === 'say "hi"' && tricky.rows[2][0] === "line1\nline2");
  const semi = parseCsv("a;b\n1;2");
  check("সেমিকোলন শনাক্ত", semi.ok && semi.delimiter === ";" && semi.rows[1][1] === "2");
  check("বন্ধ না হওয়া উদ্ধৃতি ধরা পড়ে", !parseCsv('a,b\n"x,y').ok);
  check("ফর্মুলা ইনজেকশন ঠেকানো", toCsv([["=SUM(A1)"]]).startsWith("'="));

  console.log("CSV ইমপোর্ট (ড্রাই-রান ও নিশ্চিত যোগ)");
  const csv = [
    "question,option_a,option_b,option_c,option_d,correct,subject,topics,exams,status",
    "বাংলাদেশের রাজধানী কোনটি?,ঢাকা,খুলনা,রাজশাহী,সিলেট,ক,sci,planets,,published",          // ২ → নতুন
    "বাংলাদেশের রাজধানী কোনটি,সিলেট,রাজশাহী,খুলনা,ঢাকা,ঘ,sci,,,",                              // ৩ → ফাইলের ২ নং সারির ডুপ্লিকেট
    "বিশ্বের বৃহত্তম গ্রহ কোনটি?,পৃথিবী,বৃহস্পতি,শনি,মঙ্গল,খ,sci,,,",                          // ৪ → ভান্ডারের ডুপ্লিকেট
    "২+২ কত?,৩,৪,৫,৬,খ,গণিত,,,",                                                                 // ৫ → নতুন (বিষয় নাম দিয়ে)
    "প্রশ্ন ছয়,ক,খ,গ,ঘ,৫,sci,,,",                                                                // ৬ → ভুল উত্তর
    "প্রশ্ন সাত,ক,খ,গ,ঘ,ক,nosuch,ghost,,",                                                       // ৭ → বিষয়/টপিক নেই
    "প্রশ্ন আট,ক,খ,গ,ঘ,ক,sci,,e9:5,",                                                           // ৮ → e9 নম্বর ৫ ফাঁকা, নতুন
    "প্রশ্ন নয়,ক,খ,গ,ঘ,ক,sci,,e9:5,",                                                           // ৯ → ফাইলের ৮ নং সারির সাথে পরীক্ষা-নম্বর সংঘর্ষ
    "প্রশ্ন দশ,ক,খ,গ,ঘ,ক,sci,,,,অতিরিক্ত ঘর",                                                    // ১০ → বাড়তি ঘর
  ].join("\n");

  const before = await Mcq.countDocuments();
  const report = await analyzeCsv(csv, "draft");
  check("ড্রাই-রান সফল", report.ok);
  if (report.ok) {
    const st = (n: number) => report.rows.find((r) => r.rowNumber === n)?.status;
    check("সারি ২ নতুন", st(2) === "new");
    check("সারি ৩ ফাইলের ভেতরে ডুপ্লিকেট", st(3) === "duplicate" && report.rows.find((r) => r.rowNumber === 3)!.errors[0].includes("ফাইলের সারি ২"));
    check("সারি ৪ ভান্ডারের ডুপ্লিকেট", st(4) === "duplicate");
    check("সারি ৫ নতুন (বিষয় নাম দিয়ে চেনা)", st(5) === "new");
    check("সারি ৬ ভুল উত্তর", st(6) === "error");
    check("সারি ৭ অজানা বিষয়", st(7) === "error");
    check("সারি ৮ নতুন", st(8) === "new");
    check("সারি ৯ পরীক্ষা-নম্বর সংঘর্ষে ভুল", st(9) === "error" && report.rows.find((r) => r.rowNumber === 9)!.errors[0].includes("ফাইলের সারি ৮"));
    check("সারি ১০ বাড়তি ঘরের ভুল", st(10) === "error");
    check("গণনা: ৩ নতুন, ২ ডুপ্লিকেট, ৪ ভুল", report.counts.new === 3 && report.counts.duplicate === 2 && report.counts.error === 4);
  }
  check("ড্রাই-রান কিছুই সংরক্ষণ করে না", (await Mcq.countDocuments()) === before);

  const committed = await commitImport(ctx, csv, "draft");
  check("নিশ্চিত যোগে ৩টি যোগ, ৬টি বাদ", committed.added === 3 && committed.skipped === 6);
  check("সারি ২-এর অবস্থা CSV-র প্রকাশিত", (await Mcq.findOne({ text: /রাজধানী/ }))?.status === "published");
  check("সারি ৫ Draft (ডিফল্ট)", (await Mcq.findOne({ text: /২\+২/ }))?.status === "draft");
  await expectError("একই ফাইল আবার দিলে নতুন কিছু নেই", () => commitImport(ctx, csv, "draft"), "কোনো বৈধ নতুন MCQ");

  const noHeader = await analyzeCsv("a,b\n1,2", "draft");
  check("প্রয়োজনীয় কলাম না থাকলে বার্তা", !noHeader.ok && noHeader.message.includes("প্রয়োজনীয় কলাম"));
  const fullHeader = "question,option_a,option_b,option_c,option_d,correct,subject";
  const tooBig = await analyzeCsv(`${fullHeader}\n` + "x,a,b,c,d,ক,sci\n".repeat(2001), "draft");
  check("সারির সীমা (২০০০)", !tooBig.ok && tooBig.message.includes("সর্বোচ্চ"));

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