// frontend/src/lib/admin/mcq-utils.ts
import type { AdminMcq } from "./content-store";

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

// তুলনার জন্য লেখা এক রূপে আনা: বাংলা সংখ্যা → ইংরেজি, ছোট হাতের অক্ষর, ফাঁকা জায়গা ও যতিচিহ্ন বাদ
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

export type Candidate = {
  text: string;
  options: readonly string[];
  correctIndex: number;
};

export type DuplicateMatch = {
  mcq: AdminMcq;
  sameOptions: boolean; // অপশনগুলোও হুবহু এক
  sameAnswer: boolean; // সঠিক উত্তরও এক
};

// নতুন বা সম্পাদনাধীন প্রশ্নের সাথে ভান্ডারের যেসব প্রশ্নের লেখা মিলে যায়
export function findDuplicateMatches(
  candidate: Candidate,
  pool: readonly AdminMcq[],
  selfId?: string,
): DuplicateMatch[] {
  const key = normalizeText(candidate.text);
  if (!key) return [];

  const candidateOptions = optionsKey(candidate.options);
  const candidateAnswer = answerKey(candidate.options, candidate.correctIndex);

  return pool
    .filter((mcq) => !mcq.deletedAt && mcq.id !== selfId && normalizeText(mcq.text) === key)
    .map((mcq) => ({
      mcq,
      sameOptions: optionsKey(mcq.options) === candidateOptions,
      sameAnswer: answerKey(mcq.options, mcq.correctIndex) === candidateAnswer,
    }));
}

export type DuplicateGroup = {
  key: string;
  items: AdminMcq[];
  sameOptions: boolean; // সবার অপশন হুবহু এক
  conflict: boolean; // সঠিক উত্তর ভিন্ন
};

// ভান্ডারের ডুপ্লিকেট-সন্দেহের গুচ্ছ। উত্তর-ভিন্ন গুচ্ছ আগে আসে
export function groupDuplicates(pool: readonly AdminMcq[]): DuplicateGroup[] {
  const byText = new Map<string, AdminMcq[]>();
  for (const mcq of pool) {
    if (mcq.deletedAt) continue;
    const key = normalizeText(mcq.text);
    if (!key) continue;
    byText.set(key, [...(byText.get(key) ?? []), mcq]);
  }

  const groups: DuplicateGroup[] = [];
  byText.forEach((items, key) => {
    if (items.length < 2) return;
    const optionSets = new Set(items.map((m) => optionsKey(m.options)));
    const answers = new Set(items.map((m) => answerKey(m.options, m.correctIndex)));
    groups.push({ key, items, sameOptions: optionSets.size === 1, conflict: answers.size > 1 });
  });

  return groups.sort((a, b) => Number(b.conflict) - Number(a.conflict));
}