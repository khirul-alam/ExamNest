// frontend/src/lib/subjects-data.ts
// ⚠️ এই ফাইলে আর কোনো ডেমো ডাটা নেই। শুধু TypeScript type definition রাখা হয়েছে,
// যাতে পুরনো consumer ফাইলগুলো টাইপ-চেক পাস করে। আসল (লাইভ) ডাটা এখন
// backend API থেকে আসে — সেটা `@/lib/api/subjects-store`-এর `useSubjectsData()` hook দিয়ে
// React component-গুলোতে সরবরাহ করা হয়, আর pure library-গুলোতে data-as-parameter হিসেবে
// পাস করা হয়।
import type { SubjectCard } from "@/lib/landing-data";

// ---- শিক্ষার্থী যে রূপে দেখে (বিষয় → অধ্যায় → টপিক) ----

export type Topic = { slug: string; name: string; questionCount: number };
export type Chapter = { slug: string; name: string; topics: Topic[] };
export type Subject = SubjectCard & { chapters: Chapter[] };

export type PreviousQuestion = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  exam: string;
  year: string;
  timesAsked: number; // এই প্রশ্ন (বা একই ধরনের প্রশ্ন) কতবার এসেছে
};

export type PracticeQuestion = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type TopicContent = {
  important: string;
  content: string;
  shortcut: string;
  bcsNote: string;
  previousQuestions: PreviousQuestion[];
  practiceQuestions: PracticeQuestion[];
};

// ---- নতুন কাঠামো: কেন্দ্রীয় টপিক লাইব্রেরি + সংযোগ ----

export type ContentStatus = "draft" | "published" | "closed";

// একটি টপিক একবারই তৈরি হয়; একাধিক বিষয়ের অধ্যায়ে "সংযোগ" দিয়ে যুক্ত হতে পারে
export type TopicRecord = {
  slug: string;
  name: string;
  status: ContentStatus;
  // বন্ধ করার কারণ (শুধু Admin দেখে, শিক্ষার্থীকে দেখানো হয় না)
  closedReason?: string;
};

export type ChapterRecord = {
  slug: string;
  subjectSlug: string;
  name: string;
  order: number;
  status: "published" | "closed";
};

// একটি টপিক একটি অধ্যায়ে কোন ক্রমে ও দৃশ্যমান কিনা
export type Placement = {
  chapterSlug: string;
  topicSlug: string;
  order: number;
  visible: boolean; // false হলে শুধু এই অধ্যায়ে লুকায়, অন্য সংযোগে দেখা যায়
  primary: boolean; // মূল সংযোগ (পরে সার্চ ইঞ্জিনের canonical হিসেবে ধরা হবে)
};
