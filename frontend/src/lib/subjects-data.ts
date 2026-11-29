// frontend/src/lib/subjects-data.ts
import { questionPool } from "@/lib/exam-data";
import { subjects as baseSubjects, type SubjectCard } from "@/lib/landing-data";

// ⚠️ এই ফাইলের সব ডাটা ডেমো। পরীক্ষার নাম, প্রশ্ন ও টপিকের লেখা যাচাই ছাড়া প্রকাশ করা যাবে না।
// ব্যাকএন্ড তৈরি হলে এগুলো Admin Panel-এর ডাটাবেজ থেকে আসবে।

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

export const topicLibrary: TopicRecord[] = [
  { slug: "language-movement", name: "ভাষা আন্দোলন", status: "published" },
  { slug: "liberation-war-background", name: "মুক্তিযুদ্ধের পটভূমি", status: "published" },
  { slug: "liberation-war-1971", name: "১৯৭১ সালের মুক্তিযুদ্ধ", status: "published" },
  { slug: "constitution-principles", name: "সংবিধানের মূলনীতি", status: "published" },
  { slug: "fundamental-rights", name: "মৌলিক অধিকার", status: "published" },
  { slug: "national-economy-structure", name: "জাতীয় অর্থনীতির কাঠামো", status: "published" },
  // ডেমো: Draft (এখনও প্রকাশ হয়নি, শিক্ষার্থী দেখে না)
  { slug: "parliament-structure", name: "জাতীয় সংসদের গঠন", status: "draft" },
  // ডেমো: বন্ধ (প্রকাশিত ছিল, এখন লুকানো)
  {
    slug: "bd-rivers",
    name: "বাংলাদেশের নদ-নদী",
    status: "closed",
    closedReason: "ডেমো: তথ্য যাচাই চলছে",
  },
  // ডেমো: কোনো অধ্যায়ে যুক্ত নয়
  { slug: "banking-basics", name: "ব্যাংকিং ব্যবস্থার ধারণা", status: "published" },
];

export const chapterRecords: ChapterRecord[] = [
  { slug: "history-liberation-war", subjectSlug: "bangladesh-affairs", name: "বাংলাদেশের ইতিহাস ও মুক্তিযুদ্ধ", order: 1, status: "published" },
  { slug: "constitution", subjectSlug: "bangladesh-affairs", name: "বাংলাদেশের সংবিধান", order: 2, status: "published" },
  { slug: "economy", subjectSlug: "bangladesh-affairs", name: "বাংলাদেশের অর্থনীতি", order: 3, status: "published" },
  { slug: "language-literature-history", subjectSlug: "bangla-language-literature", name: "ভাষা ও সাহিত্যের ইতিহাস", order: 1, status: "published" },
  { slug: "bd-geography", subjectSlug: "geography-environment", name: "বাংলাদেশের ভূগোল", order: 1, status: "published" },
];

export const placements: Placement[] = [
  { chapterSlug: "history-liberation-war", topicSlug: "language-movement", order: 1, visible: true, primary: true },
  { chapterSlug: "history-liberation-war", topicSlug: "liberation-war-background", order: 2, visible: true, primary: true },
  { chapterSlug: "history-liberation-war", topicSlug: "liberation-war-1971", order: 3, visible: true, primary: true },
  { chapterSlug: "constitution", topicSlug: "constitution-principles", order: 1, visible: true, primary: true },
  { chapterSlug: "constitution", topicSlug: "fundamental-rights", order: 2, visible: true, primary: true },
  { chapterSlug: "constitution", topicSlug: "parliament-structure", order: 3, visible: true, primary: true },
  { chapterSlug: "economy", topicSlug: "national-economy-structure", order: 1, visible: true, primary: true },
  // শেয়ার্ড: "ভাষা আন্দোলন" বাংলা ভাষা ও সাহিত্য বিষয়েও আছে
  { chapterSlug: "language-literature-history", topicSlug: "language-movement", order: 1, visible: true, primary: false },
  { chapterSlug: "bd-geography", topicSlug: "bd-rivers", order: 1, visible: true, primary: true },
];

const topicBySlug = new Map(topicLibrary.map((topic) => [topic.slug, topic]));

// একটি টপিকে প্রশ্ন-ভান্ডারে সত্যিই কতটি MCQ যুক্ত (হাতে লেখা সংখ্যা নয়)
export function getTopicMcqCount(topicSlug: string): number {
  return questionPool.filter((question) => question.topicSlug === topicSlug).length;
}

// একটি বিষয়ে শিক্ষার্থী যে অধ্যায় ও টপিক দেখতে পায়:
// বিষয় সক্রিয় ∧ অধ্যায় প্রকাশিত ∧ সংযোগ দৃশ্যমান ∧ টপিক Published। টপিকহীন অধ্যায় লুকানো থাকে।
function buildVisibleChapters(subjectSlug: string): Chapter[] {
  return chapterRecords
    .filter((chapter) => chapter.subjectSlug === subjectSlug && chapter.status === "published")
    .sort((a, b) => a.order - b.order)
    .map((chapter) => ({
      slug: chapter.slug,
      name: chapter.name,
      topics: placements
        .filter((placement) => placement.chapterSlug === chapter.slug && placement.visible)
        .sort((a, b) => a.order - b.order)
        .flatMap((placement) => {
          const topic = topicBySlug.get(placement.topicSlug);
          return topic && topic.status === "published"
            ? [{ slug: topic.slug, name: topic.name, questionCount: getTopicMcqCount(topic.slug) }]
            : [];
        }),
    }))
    .filter((chapter) => chapter.topics.length > 0);
}

// landing-data-এর বিষয়ের তালিকার সাথে শিক্ষার্থীর দেখা অধ্যায় জুড়ে পূর্ণ Subject তৈরি
export const allSubjects: Subject[] = baseSubjects.map((subject) => ({
  ...subject,
  chapters: buildVisibleChapters(subject.slug),
}));

// শিক্ষার্থীর অগ্রগতি, বুকমার্ক ইত্যাদির চাবি টপিকের নিজস্ব স্লাগ (বিষয় নয়),
// তাই শেয়ার্ড টপিক একবার সম্পন্ন করলে যত বিষয়েই থাকুক সবখানে সম্পন্ন দেখায়।
// (বিষয়ের স্লাগ প্যারামিটারটি আগের ব্যবহারকারী কোডের সাথে মিল রাখতে রাখা হয়েছে)
export const topicKey = (_subjectSlug: string, topicSlug: string) => topicSlug;

// শুধু একটি টপিকের ডেমো কনটেন্ট আছে
const topicContents: Record<string, TopicContent> = {
  "language-movement": {
    important:
      "বাংলাকে রাষ্ট্রভাষা করার দাবিতে ১৯৫২ সালের ২১ ফেব্রুয়ারি ঢাকা বিশ্ববিদ্যালয়ের ছাত্ররা ১৪৪ ধারা ভেঙে মিছিল বের করে। পুলিশের গুলিতে সালাম, বরকত, রফিক, জব্বার শহীদ হন।",
    content:
      "ভাষা আন্দোলন ছিল তৎকালীন পূর্ব পাকিস্তানে সংঘটিত একটি সাংস্কৃতিক ও রাজনৈতিক আন্দোলন। ১৯৪৮ সালে পাকিস্তান সরকার ঘোষণা দেয় যে উর্দুই হবে পাকিস্তানের একমাত্র রাষ্ট্রভাষা।\n\nএর প্রতিবাদে পূর্ব পাকিস্তানের বাংলাভাষী মানুষ আন্দোলন শুরু করে। ১৯৫২ সালের ২১ ফেব্রুয়ারি এই আন্দোলন চরম আকার ধারণ করে।",
    shortcut:
      "শহীদদের নাম মনে রাখার কৌশল এখানে যুক্ত হবে (ডেমো টেক্সট, প্রকাশের আগে যাচাই করতে হবে)।",
    bcsNote:
      "📌 সাল, তারিখ ও শহীদদের নাম বিশেষভাবে মনে রাখুন। (ডেমো নোট, প্রকাশের আগে যাচাই করতে হবে।)",
    previousQuestions: [
      {
        id: "pq1",
        question: "ভাষা আন্দোলনে ১৪৪ ধারা ভেঙে ঢাকায় ঐতিহাসিক মিছিল কত সালে হয়?",
        options: ["১৯৫২", "১৯৪৮", "১৯৭১", "১৯৫৪"],
        correctIndex: 0,
        explanation: "১৯৫২ সালের ২১ ফেব্রুয়ারি ১৪৪ ধারা ভেঙে মিছিল বের হয়।",
        exam: "BCS (ডেমো)",
        year: "২০২০",
        timesAsked: 6,
      },
      {
        id: "pq2",
        question: "আন্তর্জাতিক মাতৃভাষা দিবস কত তারিখে পালিত হয়?",
        options: ["২৬ মার্চ", "২১ ফেব্রুয়ারি", "১৬ ডিসেম্বর", "১৭ মার্চ"],
        correctIndex: 1,
        explanation: "প্রতি বছর ২১ ফেব্রুয়ারি আন্তর্জাতিক মাতৃভাষা দিবস।",
        exam: "Bank (ডেমো)",
        year: "২০২৪",
        timesAsked: 3,
      },
      {
        id: "pq3",
        question: "UNESCO কত সালে ২১ ফেব্রুয়ারিকে আন্তর্জাতিক মাতৃভাষা দিবস ঘোষণা করে?",
        options: ["১৯৯৭", "১৯৯৮", "১৯৯৯", "২০০০"],
        correctIndex: 2,
        explanation: "১৯৯৯ সালের ১৭ নভেম্বর UNESCO এই ঘোষণা দেয়।",
        exam: "Primary (ডেমো)",
        year: "২০২৩",
        timesAsked: 1,
      },
    ],
    practiceQuestions: [
      {
        id: "pm1",
        question: "ভাষা শহীদ দিবস পালিত হয় কোন তারিখে?",
        options: ["১৬ ডিসেম্বর", "২৬ মার্চ", "২১ ফেব্রুয়ারি", "৭ মার্চ"],
        correctIndex: 2,
        explanation: "২১ ফেব্রুয়ারি ভাষা শহীদ দিবস।",
      },
      {
        id: "pm2",
        question: "ভাষা আন্দোলনের সময় পূর্ব পাকিস্তানের মুখ্যমন্ত্রী কে ছিলেন?",
        options: ["নুরুল আমিন", "আতাউর রহমান", "ইস্কান্দার মির্জা", "লিয়াকত আলি"],
        correctIndex: 0,
        explanation: "তৎকালীন মুখ্যমন্ত্রী ছিলেন নুরুল আমিন।",
      },
      {
        id: "pm3",
        question: "প্রথম আন্তর্জাতিক মাতৃভাষা দিবস কত সালে পালিত হয়?",
        options: ["১৯৯৯", "২০০০", "২০০১", "২০০২"],
        correctIndex: 1,
        explanation: "২০০০ সালের ২১ ফেব্রুয়ারি প্রথমবার পালিত হয়।",
      },
    ],
  },
};

// ডেমো: লগইন করা ব্যবহারকারীর সম্পন্ন ও বুকমার্ক করা টপিক (টপিকের স্লাগে)
export const demoUserState = {
  completed: ["language-movement", "liberation-war-background", "constitution-principles"],
  bookmarked: ["liberation-war-background", "national-economy-structure"],
};

export function getSubject(slug: string): Subject | undefined {
  return allSubjects.find((s) => s.slug === slug);
}

export function countTopics(subject: Subject): number {
  return subject.chapters.reduce((sum, c) => sum + c.topics.length, 0);
}

// বিষয় + টপিক স্লাগ থেকে বিষয়, অধ্যায় ও টপিক খুঁজে বের করা (শুধু শিক্ষার্থীর দেখা অংশ)
export function getTopicRef(subjectSlug: string, topicSlug: string) {
  const subject = getSubject(subjectSlug);
  if (!subject) return null;
  for (const chapter of subject.chapters) {
    const topic = chapter.topics.find((t) => t.slug === topicSlug);
    if (topic) return { subject, chapter, topic };
  }
  return null;
}

export function getTopicContent(_subjectSlug: string, topicSlug: string): TopicContent | null {
  return topicContents[topicSlug] ?? null;
}

// স্ট্যাটিক পেজ তৈরির জন্য সব বিষয়-টপিকের তালিকা (শেয়ার্ড টপিক প্রতিটি বিষয়ে একবার করে)
export function allTopicParams() {
  return allSubjects.flatMap((subject) =>
    subject.chapters.flatMap((chapter) =>
      chapter.topics.map((topic) => ({ subject: subject.slug, topic: topic.slug })),
    ),
  );
}

// ---- Admin ও বন্ধ-টপিকের জন্য সহায়ক ----

export function getTopicRecord(slug: string): TopicRecord | undefined {
  return topicBySlug.get(slug);
}

// একটি টপিক কোন কোন বিষয়-অধ্যায়ে যুক্ত (শেয়ার্ড হলে একাধিক)
export function getTopicPlacements(topicSlug: string) {
  return placements
    .filter((placement) => placement.topicSlug === topicSlug)
    .flatMap((placement) => {
      const chapter = chapterRecords.find((c) => c.slug === placement.chapterSlug);
      const subject = chapter ? baseSubjects.find((s) => s.slug === chapter.subjectSlug) : undefined;
      return chapter && subject ? [{ placement, chapter, subject }] : [];
    });
}