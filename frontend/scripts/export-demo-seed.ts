// frontend/scripts/export-demo-seed.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createSeed } from "../src/lib/admin/content-store";

// ডেমো কনটেন্ট (বিষয়, অধ্যায়, টপিক, সংযোগ, MCQ) JSON ফাইলে নামানো; ব্যাকএন্ডের seed স্ক্রিপ্ট এটি পড়ে।
// চালানোর কমান্ড (backend ফোল্ডার থেকে): npm run export-demo
const outPath = resolve(process.argv[2] ?? "../backend/seed-data/demo-content.json");

const seed = createSeed();
const data = {
  subjects: seed.subjects,
  chapters: seed.chapters,
  topics: seed.topics,
  placements: seed.placements,
  mcqs: seed.mcqs,
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(data, null, 2), "utf-8");

console.log(`✅ ডেমো ডাটা লেখা হয়েছে: ${outPath}`);
console.log(
  `   বিষয় ${data.subjects.length}, অধ্যায় ${data.chapters.length}, টপিক ${data.topics.length}, ` +
    `সংযোগ ${data.placements.length}, MCQ ${data.mcqs.length}`,
);