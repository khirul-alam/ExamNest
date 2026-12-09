// backend/src/modules/content/mcq-utils.ts

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

// তুলনার জন্য লেখা এক রূপে আনা: বাংলা সংখ্যা → ইংরেজি, ছোট হাতের অক্ষর, ফাঁকা জায়গা ও যতিচিহ্ন বাদ
// (ফ্রন্টএন্ডের mcq-utils.ts-এর হুবহু নিয়ম)
export function normalizeText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)))
    .toLowerCase()
    .replace(/[\s\u200c\u200d.,;:!?'"“”‘’()\[\]{}<>\/\\|\-–—_*&^%$#@~`+=।॥]/g, "");
}

// অপশনগুলোর ক্রম নির্বিশেষে তুলনার চাবি
export function optionsKey(options: readonly string[]): string {
  return options.map(normalizeText).sort().join("|");
}

// সঠিক উত্তরের লেখার চাবি (উত্তর ভিন্ন কিনা বোঝার জন্য)
export function answerKey(options: readonly string[], correctIndex: number): string {
  return normalizeText(options[correctIndex] ?? "");
}

// তুলনার জন্য MCQ-র ন্যূনতম রূপ (ডাটাবেজের MCQ বা ইমপোর্টের আগের সারি, দুটোই)
export type PoolMcq = {
  id: string;
  text: string;
  options: readonly string[];
  correctIndex: number;
  examLinks: readonly { examId: string; order: number }[];
};

export type Candidate = {
  text: string;
  options: readonly string[];
  correctIndex: number;
};

export type DuplicateMatch = {
  mcq: PoolMcq;
  sameOptions: boolean; // অপশনগুলোও হুবহু এক
  sameAnswer: boolean; // সঠিক উত্তরও এক
};

// নতুন বা সম্পাদনাধীন প্রশ্নের সাথে তালিকার যেসব প্রশ্নের লেখা মিলে যায়
export function findDuplicateMatches(
  candidate: Candidate,
  pool: readonly PoolMcq[],
  selfId?: string,
): DuplicateMatch[] {
  const key = normalizeText(candidate.text);
  if (!key) return [];

  const candidateOptions = optionsKey(candidate.options);
  const candidateAnswer = answerKey(candidate.options, candidate.correctIndex);

  return pool
    .filter((mcq) => mcq.id !== selfId && normalizeText(mcq.text) === key)
    .map((mcq) => ({
      mcq,
      sameOptions: optionsKey(mcq.options) === candidateOptions,
      sameAnswer: answerKey(mcq.options, mcq.correctIndex) === candidateAnswer,
    }));
}

export type DuplicateGroup<T extends PoolMcq = PoolMcq> = {
  key: string;
  items: T[];
  sameOptions: boolean; // সবার অপশন হুবহু এক
  conflict: boolean; // সঠিক উত্তর ভিন্ন
};

// একই লেখার প্রশ্নগুলোকে গুচ্ছে ভাগ। উত্তর-ভিন্ন গুচ্ছ আগে আসে
export function buildGroup<T extends PoolMcq>(key: string, items: T[]): DuplicateGroup<T> {
  const optionSets = new Set(items.map((m) => optionsKey(m.options)));
  const answers = new Set(items.map((m) => answerKey(m.options, m.correctIndex)));
  return { key, items, sameOptions: optionSets.size === 1, conflict: answers.size > 1 };
}