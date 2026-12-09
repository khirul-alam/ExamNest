// backend/src/modules/content/content.limits.ts

// ফ্রন্টএন্ডের content-store.ts-এর LIMITS থেকে হুবহু নেওয়া সীমা
export const LIMITS = {
  name: 120,
  description: 500,
  icon: 8,
  content: 20000,
  section: 5000,
  reason: 300,
  mcqText: 1000,
  option: 300,
  mcqExplanation: 2000,
  bookReference: 200,
  source: 200,
  tag: 30,
  tags: 10,
} as const;

// স্লাগ: ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export const SLUG_MESSAGE_SUBJECT =
  "স্লাগে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন চলবে (যেমন: general-knowledge)";
export const SLUG_MESSAGE_TOPIC =
  "স্লাগে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন চলবে (যেমন: language-movement)";