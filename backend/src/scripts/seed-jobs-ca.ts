// backend/src/scripts/seed-jobs-ca.ts
import { connectDb, disconnectDb } from "../db/connect.js";
import { Job } from "../modules/jobs/job.model.js";
import { CurrentAffairs } from "../modules/current-affairs/current-affairs.model.js";

const demoJobs = [
  {
    slug: "j1",
    org: "বাংলাদেশ সরকারি কর্ম কমিশন",
    category: "সরকারি চাকরি",
    summary: "৪৬তম বিসিএস পরীক্ষার প্রিলিমিনারি টেস্টের ফলাফল সংক্রান্ত বিজ্ঞপ্তি।",
    posts: "৩০০০+",
    salary: "গ্রেড-৯",
    deadline: "2026-12-30",
    publishedAt: "2026-12-10",
    qualification: "স্নাতক বা সমমান",
    applyInfo: "টেলিটক পোর্টালে অনলাইন আবেদন।",
    applyUrl: "http://bpsc.teletalk.com.bd",
    status: "published",
  },
  {
    slug: "j2",
    org: "সোনালী ব্যাংক পিএলসি",
    category: "ব্যাংক চাকরি",
    summary: "সিনিয়র অফিসার (আইটি) পদে নিয়োগের জন্য বিজ্ঞপ্তি।",
    posts: "৫০০",
    salary: "২২,০০০ – ৫৩,০৬০",
    deadline: "2026-12-25",
    publishedAt: "2026-12-01",
    qualification: "সিএসই বা আইটি বিষয়ে স্নাতক",
    applyInfo: "ব্যাংকার্স সিলেকশন কমিটির পোর্টালে আবেদন।",
    applyUrl: "https://erecruitment.bb.org.bd",
    status: "published",
  },
];

const demoCA = [
  {
    slug: "ca1",
    category: "Bangladesh",
    title: "মেট্রোরেলের নতুন স্টেশন উদ্বোধন",
    summary: "উত্তরা থেকে মতিঝিল পর্যন্ত মেট্রোরেলের সব স্টেশন এখন সচল।",
    detail: "আজ সকালে কারওয়ান বাজার ও শাহবাগ স্টেশন উদ্বোধনের মাধ্যমে মেট্রোরেল লাইন-৬ এর সব স্টেশন উন্মুক্ত করা হলো। এখন থেকে সাধারণ যাত্রীরা সব স্টেশনে ওঠানামা করতে পারবেন।\n\nএটি বাংলাদেশের যাতায়াত ব্যবস্থায় এক নতুন মাইলফলক।",
    date: "2026-12-14",
    source: "দৈনিক সংবাদ",
    important: true,
    status: "published",
  },
  {
    slug: "ca2",
    category: "International",
    title: "কোপ-২৯ জলবায়ু সম্মেলন সম্পন্ন",
    summary: "জলবায়ু তহবিলে উন্নত দেশগুলোর অর্থায়ন বাড়ানোর অঙ্গীকার।",
    detail: "আজারবাইজানের বাকুতে অনুষ্ঠিত কোপ-২৯ সম্মেলনে উন্নয়নশীল দেশগুলোর জলবায়ু ঝুঁকি মোকাবেলায় বিশেষ তহবিল গঠনের সিদ্ধান্ত হয়েছে। উন্নত দেশগুলো ২০৩০ সালের মধ্যে তাদের সাহায্য দ্বিগুণ করার প্রতিশ্রুতি দিয়েছে।",
    date: "2026-12-12",
    source: "বিবিসি বাংলা",
    important: false,
    status: "published",
  },
];

async function main() {
  await connectDb();

  console.log("Cleaning existing jobs and current affairs...");
  await Job.deleteMany({});
  await CurrentAffairs.deleteMany({});

  console.log("Seeding jobs...");
  await Job.insertMany(demoJobs);

  console.log("Seeding current affairs...");
  await CurrentAffairs.insertMany(demoCA);

  console.log("✅ Seeding সম্পন্ন হয়েছে!");
}

main()
  .catch((err) => console.error("❌ Seeding ব্যর্থ:", err))
  .finally(disconnectDb);
