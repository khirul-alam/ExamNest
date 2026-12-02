// frontend/src/lib/admin/content-store.ts
import { questionPool } from "@/lib/exam-data";
import { subjects as baseSubjects } from "@/lib/landing-data";
import { optionLabels } from "@/lib/mcq";
import { getPyqExam, getQuestionSources } from "@/lib/previous-questions-data";
import { toBanglaNumber } from "@/lib/pricing";
import {
  chapterRecords,
  getTopicContent,
  placements as seedPlacements,
  topicLibrary,
  type ChapterRecord,
  type ContentStatus,
  type Placement,
} from "@/lib/subjects-data";
import { findDuplicateMatches, normalizeText } from "./mcq-utils";

// ⚠️ Admin-এর কনটেন্ট এখন শুধু এই ব্রাউজারে (localStorage) জমা থাকে এবং শিক্ষার্থীর সাইটে প্রভাব ফেলে না।
// ব্যাকএন্ড তৈরি হলে এই ফাইলের নিয়মগুলো সার্ভারে (প্রতিটি API-তে) বসবে।

export type SubjectAccess = "free" | "premium";

export type AdminSubject = {
  slug: string;
  name: string;
  nameEn: string;
  icon: string;
  color: string;
  description: string;
  access: SubjectAccess;
  active: boolean;
  order: number;
};

export type AdminChapter = ChapterRecord;
export type AdminPlacement = Placement;

export type AdminTopic = {
  slug: string;
  name: string;
  status: ContentStatus;
  closedReason?: string;
  important: string;
  content: string;
  shortcut: string;
  bcsNote: string;
  updatedAt: number;
  // মুছে ফেলা (soft delete): রিসাইকেল বিন ধাপে পুনরুদ্ধার হবে
  deletedAt?: number;
};

export type Difficulty = "" | "easy" | "medium" | "hard";

export const difficulties: Difficulty[] = ["", "easy", "medium", "hard"];

export const difficultyLabels: Record<Difficulty, string> = {
  "": "নির্ধারিত নয়",
  easy: "সহজ",
  medium: "মাঝারি",
  hard: "কঠিন",
};

// একটি MCQ কোন বিগত পরীক্ষায় মূল প্রশ্নপত্রের কত নম্বর প্রশ্ন ছিল
export type ExamLink = { examId: string; order: number };

// কেন্দ্রীয় MCQ ভান্ডারের একটি প্রশ্ন: একবার তৈরি হয়ে একাধিক টপিক ও পরীক্ষায় যুক্ত হতে পারে
export type AdminMcq = {
  id: string;
  text: string;
  options: string[]; // ঠিক ৪টি
  correctIndex: number;
  explanation: string;
  bookReference: string;
  primarySubjectSlug: string; // বিশ্লেষণ ও গণনায় এই বিষয়ই ধরা হয়
  topicSlugs: string[];
  difficulty: Difficulty;
  source: string;
  tags: string[];
  examLinks: ExamLink[];
  status: ContentStatus;
  // টপিক বন্ধ করার সাথে নিজে বন্ধ হয়ে থাকলে সেই টপিকের স্লাগ (টপিক চালু হলে এটিও চালু হয়)
  closedWithTopic?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
};

export type HistoryKind = "subject" | "chapter" | "topic" | "mcq";

export type HistoryEntry = {
  id: string;
  at: number;
  kind: HistoryKind;
  target: string;
  text: string;
};

export type AdminContent = {
  subjects: AdminSubject[];
  chapters: AdminChapter[];
  topics: AdminTopic[];
  placements: AdminPlacement[];
  mcqs: AdminMcq[];
  history: HistoryEntry[];
};

export type SubjectPatch = Partial<
  Pick<AdminSubject, "name" | "nameEn" | "icon" | "color" | "description" | "access" | "active">
>;
export type ChapterPatch = Partial<Pick<AdminChapter, "name" | "status">>;
export type TopicPatch = Partial<
  Pick<AdminTopic, "name" | "important" | "content" | "shortcut" | "bcsNote">
>;

// MCQ তৈরি, সম্পাদনা ও ইমপোর্টের ইনপুট (status না দিলে Draft)
export type McqInput = {
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  bookReference: string;
  primarySubjectSlug: string;
  topicSlugs: string[];
  difficulty: Difficulty;
  source: string;
  tags: string[];
  examLinks: ExamLink[];
  status?: "draft" | "published";
};

export type McqIssue = {
  kind: "invalid" | "duplicate";
  message: string;
  duplicateOf?: string;
};

export const LIMITS = {
  name: 120,
  description: 500,
  icon: 8,
  content: 20000,
  section: 5000,
  reason: 300,
  history: 200,
  mcqText: 1000,
  option: 300,
  mcqExplanation: 2000,
  bookReference: 200,
  source: 200,
  tag: 30,
  tags: 10,
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

// ---- প্রাথমিক ডেমো ডাটা ----

const englishNames: Record<string, string> = {
  "bangla-language-literature": "Bangla Language and Literature",
  "english-language-literature": "English Language and Literature",
  "bangladesh-affairs": "Bangladesh Affairs",
  "international-affairs": "International Affairs",
  "geography-environment": "Geography, Environment and Disaster Management",
  "general-science": "General Science",
  "computer-it": "Computer and Information Technology",
  "mathematical-reasoning": "Mathematical Reasoning",
  "mental-skills": "Mental Skills",
  "ethics-governance": "Ethics, Values and Good Governance",
};

export function createSeed(): AdminContent {
  const now = Date.now();
  return {
    subjects: baseSubjects.map((subject, index) => ({
      slug: subject.slug,
      name: subject.name,
      nameEn: englishNames[subject.slug] ?? "",
      icon: subject.icon,
      color: subject.color,
      description: "",
      access: "free",
      active: true,
      order: index + 1,
    })),
    chapters: chapterRecords.map((chapter) => ({ ...chapter })),
    topics: topicLibrary.map((topic) => {
      const content = getTopicContent("", topic.slug);
      return {
        slug: topic.slug,
        name: topic.name,
        status: topic.status,
        closedReason: topic.closedReason,
        important: content?.important ?? "",
        content: content?.content ?? "",
        shortcut: content?.shortcut ?? "",
        bcsNote: content?.bcsNote ?? "",
        updatedAt: now,
      };
    }),
    placements: seedPlacements.map((placement) => ({ ...placement })),
    // ডেমো ভান্ডার: শিক্ষার্থীর পরীক্ষার প্রশ্নগুলো এবং কোন পরীক্ষায় কত নম্বরে এসেছে
    mcqs: questionPool.map((question) => ({
      id: question.id,
      text: question.text,
      options: [...question.options],
      correctIndex: question.correctIndex,
      explanation: question.explanation,
      bookReference: question.bookReference ?? "",
      primarySubjectSlug: question.subjectSlug,
      topicSlugs: [question.topicSlug],
      difficulty: "" as Difficulty,
      source: "",
      tags: [],
      examLinks: getQuestionSources(question.id).map((source) => ({
        examId: source.exam.id,
        order: source.order,
      })),
      status: "published" as ContentStatus,
      createdAt: now,
      updatedAt: now,
    })),
    history: [],
  };
}

// ---- ব্রাউজারে সংরক্ষণ ----

export const CONTENT_KEY = "examnest-admin-content-v1";

const isObj = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const isStr = (value: unknown): value is string => typeof value === "string";
const isNum = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isStatus = (value: unknown): value is ContentStatus =>
  value === "draft" || value === "published" || value === "closed";

function isValidMcq(value: unknown): value is AdminMcq {
  if (!isObj(value)) return false;
  return (
    isStr(value.id) &&
    isStr(value.text) &&
    Array.isArray(value.options) &&
    value.options.length === 4 &&
    value.options.every(isStr) &&
    isNum(value.correctIndex) &&
    Number.isInteger(value.correctIndex) &&
    value.correctIndex >= 0 &&
    value.correctIndex <= 3 &&
    isStr(value.explanation) &&
    isStr(value.bookReference) &&
    isStr(value.primarySubjectSlug) &&
    Array.isArray(value.topicSlugs) &&
    value.topicSlugs.every(isStr) &&
    (value.difficulty === "" ||
      value.difficulty === "easy" ||
      value.difficulty === "medium" ||
      value.difficulty === "hard") &&
    isStr(value.source) &&
    Array.isArray(value.tags) &&
    value.tags.every(isStr) &&
    Array.isArray(value.examLinks) &&
    value.examLinks.every((link) => isObj(link) && isStr(link.examId) && isNum(link.order)) &&
    isStatus(value.status) &&
    isNum(value.createdAt) &&
    isNum(value.updatedAt) &&
    (value.deletedAt === undefined || isNum(value.deletedAt)) &&
    (value.closedWithTopic === undefined || isStr(value.closedWithTopic))
  );
}

// ব্রাউজারে রাখা তথ্য বদলানো থাকতে পারে, তাই গঠন যাচাই করে নেওয়া হয়
function isValidContent(data: unknown): data is AdminContent {
  if (!isObj(data)) return false;
  const { subjects, chapters, topics, placements, mcqs, history } = data;

  return (
    Array.isArray(subjects) &&
    subjects.every(
      (s) =>
        isObj(s) &&
        isStr(s.slug) &&
        isStr(s.name) &&
        isStr(s.nameEn) &&
        isStr(s.icon) &&
        isStr(s.color) &&
        isStr(s.description) &&
        (s.access === "free" || s.access === "premium") &&
        typeof s.active === "boolean" &&
        isNum(s.order),
    ) &&
    Array.isArray(chapters) &&
    chapters.every(
      (c) =>
        isObj(c) &&
        isStr(c.slug) &&
        isStr(c.subjectSlug) &&
        isStr(c.name) &&
        isNum(c.order) &&
        (c.status === "published" || c.status === "closed"),
    ) &&
    Array.isArray(topics) &&
    topics.every(
      (t) =>
        isObj(t) &&
        isStr(t.slug) &&
        isStr(t.name) &&
        isStatus(t.status) &&
        isStr(t.important) &&
        isStr(t.content) &&
        isStr(t.shortcut) &&
        isStr(t.bcsNote) &&
        isNum(t.updatedAt),
    ) &&
    Array.isArray(placements) &&
    placements.every(
      (p) =>
        isObj(p) &&
        isStr(p.chapterSlug) &&
        isStr(p.topicSlug) &&
        isNum(p.order) &&
        typeof p.visible === "boolean" &&
        typeof p.primary === "boolean",
    ) &&
    Array.isArray(mcqs) &&
    mcqs.every(isValidMcq) &&
    Array.isArray(history) &&
    history.every(
      (h) =>
        isObj(h) &&
        isStr(h.id) &&
        isNum(h.at) &&
        (h.kind === "subject" || h.kind === "chapter" || h.kind === "topic" || h.kind === "mcq") &&
        isStr(h.target) &&
        isStr(h.text),
    )
  );
}

export function loadContent(): AdminContent | null {
  try {
    const raw = localStorage.getItem(CONTENT_KEY);
    if (!raw) return null;
    let data: unknown = JSON.parse(raw);
    // MCQ ভান্ডারের আগের সংস্করণে সংরক্ষিত ডাটায় ডেমো MCQ বসিয়ে নেওয়া (আগের বিষয়-টপিকের কাজ থাকে)
    if (isObj(data) && data.mcqs === undefined) {
      data = { ...data, mcqs: createSeed().mcqs };
    }
    return isValidContent(data) ? data : null;
  } catch {
    return null;
  }
}

export function saveContent(state: AdminContent): void {
  try {
    localStorage.setItem(CONTENT_KEY, JSON.stringify(state));
  } catch {
    // সংরক্ষণ না হলেও প্যানেল চলবে
  }
}

// ---- সহায়ক ----

export type StoreResult =
  | { ok: true; state: AdminContent; slug?: string; count?: number; skipped?: number }
  | { ok: false; message: string };

const fail = (message: string): StoreResult => ({ ok: false, message });

// পরিবর্তনের ইতিহাসে একটি লাইন যোগ (সর্বোচ্চ LIMITS.history টি রাখা হয়)
function log(state: AdminContent, kind: HistoryKind, target: string, text: string): AdminContent {
  const entry: HistoryEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    kind,
    target,
    text,
  };
  return { ...state, history: [entry, ...state.history].slice(0, LIMITS.history) };
}

// তালিকায় একটি আইটেম এক ধাপ ওপরে/নিচে সরিয়ে ক্রম ১, ২, ৩... করে ফেরত দেয়
function moveInList<T extends { order: number }>(list: T[], index: number, dir: -1 | 1): T[] | null {
  const target = index + dir;
  if (index < 0 || target < 0 || target >= list.length) return null;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy.map((item, i) => ({ ...item, order: i + 1 }));
}

const subjectName = (state: AdminContent, slug: string) =>
  state.subjects.find((s) => s.slug === slug)?.name ?? slug;

const topicName = (state: AdminContent, slug: string) =>
  state.topics.find((t) => t.slug === slug)?.name ?? slug;

export const chaptersOf = (state: AdminContent, subjectSlug: string) =>
  state.chapters.filter((c) => c.subjectSlug === subjectSlug).sort((a, b) => a.order - b.order);

export const placementsOf = (state: AdminContent, chapterSlug: string) =>
  state.placements.filter((p) => p.chapterSlug === chapterSlug).sort((a, b) => a.order - b.order);

// ---- বিষয় ----

export function createSubject(
  state: AdminContent,
  input: { name: string; nameEn: string; slug: string },
): StoreResult {
  const name = input.name.trim();
  const nameEn = input.nameEn.trim();
  const slug = input.slug.trim();

  if (!name) return fail("বিষয়ের বাংলা নাম লিখুন");
  if (name.length > LIMITS.name || nameEn.length > LIMITS.name) {
    return fail(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (!SLUG_RE.test(slug)) {
    return fail("স্লাগে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন চলবে (যেমন: general-knowledge)");
  }
  if (state.subjects.some((s) => s.slug === slug)) return fail("এই স্লাগ আগে থেকেই আছে");

  const subject: AdminSubject = {
    slug,
    name,
    nameEn,
    icon: "📘",
    color: "#0d6e4f",
    description: "",
    access: "free",
    active: true,
    order: Math.max(0, ...state.subjects.map((s) => s.order)) + 1,
  };
  return {
    ok: true,
    slug,
    state: log({ ...state, subjects: [...state.subjects, subject] }, "subject", slug, `নতুন বিষয় তৈরি: ${name}`),
  };
}

export function updateSubject(state: AdminContent, slug: string, patch: SubjectPatch): StoreResult {
  const subject = state.subjects.find((s) => s.slug === slug);
  if (!subject) return fail("বিষয় পাওয়া যায়নি");

  const next: AdminSubject = { ...subject, ...patch };
  next.name = next.name.trim();
  next.nameEn = next.nameEn.trim();
  next.description = next.description.trim();
  next.icon = next.icon.trim();

  if (!next.name) return fail("বিষয়ের বাংলা নাম লিখুন");
  if (next.name.length > LIMITS.name || next.nameEn.length > LIMITS.name) {
    return fail(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (next.description.length > LIMITS.description) {
    return fail(`বিবরণ ${toBanglaNumber(LIMITS.description)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (!next.icon || next.icon.length > LIMITS.icon) {
    return fail(`আইকন ১ থেকে ${toBanglaNumber(LIMITS.icon)} অক্ষরের মধ্যে দিন (যেমন একটি ইমোজি)`);
  }
  if (!HEX_RE.test(next.color)) return fail("রঙ সঠিক নয়");

  const keys = Object.keys(patch);
  const onlyActive = keys.length === 1 && keys[0] === "active";
  const text = onlyActive
    ? next.active
      ? `বিষয় চালু করা হয়েছে: ${next.name}`
      : `বিষয় বন্ধ করা হয়েছে: ${next.name}`
    : `বিষয়ের তথ্য হালনাগাদ: ${next.name}`;

  return {
    ok: true,
    state: log(
      { ...state, subjects: state.subjects.map((s) => (s.slug === slug ? next : s)) },
      "subject",
      slug,
      text,
    ),
  };
}

export function moveSubject(state: AdminContent, slug: string, dir: -1 | 1): StoreResult {
  const sorted = [...state.subjects].sort((a, b) => a.order - b.order);
  const moved = moveInList(sorted, sorted.findIndex((s) => s.slug === slug), dir);
  if (!moved) return fail("এই দিকে আর সরানো যাবে না");
  return {
    ok: true,
    state: log({ ...state, subjects: moved }, "subject", slug, "বিষয়ের ক্রম বদলানো হয়েছে"),
  };
}

// ---- অধ্যায় ----

export function addChapter(state: AdminContent, subjectSlug: string, rawName: string): StoreResult {
  const subject = state.subjects.find((s) => s.slug === subjectSlug);
  if (!subject) return fail("বিষয় পাওয়া যায়নি");

  const name = rawName.trim();
  if (!name) return fail("অধ্যায়ের নাম লিখুন");
  if (name.length > LIMITS.name) return fail(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);

  const slug = `chapter-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const chapter: AdminChapter = {
    slug,
    subjectSlug,
    name,
    order: Math.max(0, ...chaptersOf(state, subjectSlug).map((c) => c.order)) + 1,
    status: "published",
  };
  return {
    ok: true,
    slug,
    state: log(
      { ...state, chapters: [...state.chapters, chapter] },
      "chapter",
      slug,
      `অধ্যায় যোগ: ${name} (${subject.name})`,
    ),
  };
}

export function updateChapter(state: AdminContent, slug: string, patch: ChapterPatch): StoreResult {
  const chapter = state.chapters.find((c) => c.slug === slug);
  if (!chapter) return fail("অধ্যায় পাওয়া যায়নি");

  const next: AdminChapter = { ...chapter, ...patch };
  next.name = next.name.trim();
  if (!next.name) return fail("অধ্যায়ের নাম লিখুন");
  if (next.name.length > LIMITS.name) return fail(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);

  let text = `অধ্যায়ের নাম বদল: ${chapter.name} → ${next.name}`;
  if (patch.status && patch.status !== chapter.status) {
    text = patch.status === "closed" ? `অধ্যায় বন্ধ করা হয়েছে: ${next.name}` : `অধ্যায় চালু করা হয়েছে: ${next.name}`;
  }
  return {
    ok: true,
    state: log(
      { ...state, chapters: state.chapters.map((c) => (c.slug === slug ? next : c)) },
      "chapter",
      slug,
      text,
    ),
  };
}

export function moveChapter(state: AdminContent, slug: string, dir: -1 | 1): StoreResult {
  const chapter = state.chapters.find((c) => c.slug === slug);
  if (!chapter) return fail("অধ্যায় পাওয়া যায়নি");

  const list = chaptersOf(state, chapter.subjectSlug);
  const moved = moveInList(list, list.findIndex((c) => c.slug === slug), dir);
  if (!moved) return fail("এই দিকে আর সরানো যাবে না");

  const bySlug = new Map(moved.map((c) => [c.slug, c]));
  return {
    ok: true,
    state: log(
      { ...state, chapters: state.chapters.map((c) => bySlug.get(c.slug) ?? c) },
      "chapter",
      slug,
      `অধ্যায়ের ক্রম বদলানো হয়েছে: ${chapter.name}`,
    ),
  };
}

export function deleteChapter(state: AdminContent, slug: string): StoreResult {
  const chapter = state.chapters.find((c) => c.slug === slug);
  if (!chapter) return fail("অধ্যায় পাওয়া যায়নি");

  const used = state.placements.filter((p) => p.chapterSlug === slug).length;
  if (used > 0) {
    return fail(`এই অধ্যায়ে ${toBanglaNumber(used)}টি টপিক যুক্ত আছে। আগে সেগুলো সরিয়ে নিন`);
  }
  return {
    ok: true,
    state: log(
      { ...state, chapters: state.chapters.filter((c) => c.slug !== slug) },
      "chapter",
      slug,
      `অধ্যায় মোছা হয়েছে: ${chapter.name}`,
    ),
  };
}

// ---- সংযোগ (টপিক ↔ অধ্যায়) ----

export function addPlacement(state: AdminContent, chapterSlug: string, topicSlug: string): StoreResult {
  const chapter = state.chapters.find((c) => c.slug === chapterSlug);
  const topic = state.topics.find((t) => t.slug === topicSlug && !t.deletedAt);
  if (!chapter) return fail("অধ্যায় পাওয়া যায়নি");
  if (!topic) return fail("টপিক পাওয়া যায়নি");

  // একই বিষয়ে একটি টপিক একবারই থাকতে পারে (অন্য বিষয়ে থাকতে পারে)
  const sameSubject = chaptersOf(state, chapter.subjectSlug).map((c) => c.slug);
  const existing = state.placements.find(
    (p) => p.topicSlug === topicSlug && sameSubject.includes(p.chapterSlug),
  );
  if (existing) {
    const where = state.chapters.find((c) => c.slug === existing.chapterSlug);
    return fail(`এই টপিক এই বিষয়ের "${where?.name ?? ""}" অধ্যায়ে আগে থেকেই আছে`);
  }

  const inChapter = placementsOf(state, chapterSlug);
  const placement: AdminPlacement = {
    chapterSlug,
    topicSlug,
    order: Math.max(0, ...inChapter.map((p) => p.order)) + 1,
    visible: true,
    // কোথাও যুক্ত না থাকলে এটিই মূল সংযোগ
    primary: !state.placements.some((p) => p.topicSlug === topicSlug),
  };
  return {
    ok: true,
    state: log(
      { ...state, placements: [...state.placements, placement] },
      "topic",
      topicSlug,
      `"${topic.name}" যুক্ত হয়েছে: ${subjectName(state, chapter.subjectSlug)} › ${chapter.name}`,
    ),
  };
}

export function removePlacement(state: AdminContent, chapterSlug: string, topicSlug: string): StoreResult {
  const removed = state.placements.find((p) => p.chapterSlug === chapterSlug && p.topicSlug === topicSlug);
  const chapter = state.chapters.find((c) => c.slug === chapterSlug);
  if (!removed || !chapter) return fail("সংযোগ পাওয়া যায়নি");

  let rest = state.placements.filter((p) => !(p.chapterSlug === chapterSlug && p.topicSlug === topicSlug));

  // অধ্যায়ের ক্রম আবার ১, ২, ৩... করা
  const renumbered = new Map(
    rest
      .filter((p) => p.chapterSlug === chapterSlug)
      .sort((a, b) => a.order - b.order)
      .map((p, i) => [p.topicSlug, i + 1] as const),
  );
  rest = rest.map((p) =>
    p.chapterSlug === chapterSlug ? { ...p, order: renumbered.get(p.topicSlug) ?? p.order } : p,
  );

  // মূল সংযোগ সরে গেলে অন্য একটি সংযোগ মূল হয়
  if (removed.primary) {
    const heir = rest.find((p) => p.topicSlug === topicSlug);
    if (heir) rest = rest.map((p) => (p === heir ? { ...p, primary: true } : p));
  }

  return {
    ok: true,
    state: log(
      { ...state, placements: rest },
      "topic",
      topicSlug,
      `"${topicName(state, topicSlug)}" সরানো হয়েছে: ${subjectName(state, chapter.subjectSlug)} › ${chapter.name}`,
    ),
  };
}

export function setPlacementVisible(
  state: AdminContent,
  chapterSlug: string,
  topicSlug: string,
  visible: boolean,
): StoreResult {
  const chapter = state.chapters.find((c) => c.slug === chapterSlug);
  const exists = state.placements.some((p) => p.chapterSlug === chapterSlug && p.topicSlug === topicSlug);
  if (!chapter || !exists) return fail("সংযোগ পাওয়া যায়নি");

  return {
    ok: true,
    state: log(
      {
        ...state,
        placements: state.placements.map((p) =>
          p.chapterSlug === chapterSlug && p.topicSlug === topicSlug ? { ...p, visible } : p,
        ),
      },
      "topic",
      topicSlug,
      `"${topicName(state, topicSlug)}" ${visible ? "দেখানো হচ্ছে" : "লুকানো হয়েছে"}: ${subjectName(state, chapter.subjectSlug)} › ${chapter.name}`,
    ),
  };
}

export function movePlacement(
  state: AdminContent,
  chapterSlug: string,
  topicSlug: string,
  dir: -1 | 1,
): StoreResult {
  const list = placementsOf(state, chapterSlug);
  const moved = moveInList(list, list.findIndex((p) => p.topicSlug === topicSlug), dir);
  if (!moved) return fail("এই দিকে আর সরানো যাবে না");

  const byTopic = new Map(moved.map((p) => [p.topicSlug, p]));
  return {
    ok: true,
    state: {
      ...state,
      placements: state.placements.map((p) =>
        p.chapterSlug === chapterSlug ? (byTopic.get(p.topicSlug) ?? p) : p,
      ),
    },
  };
}

export function setPrimaryPlacement(state: AdminContent, chapterSlug: string, topicSlug: string): StoreResult {
  const chapter = state.chapters.find((c) => c.slug === chapterSlug);
  const exists = state.placements.some((p) => p.chapterSlug === chapterSlug && p.topicSlug === topicSlug);
  if (!chapter || !exists) return fail("সংযোগ পাওয়া যায়নি");

  return {
    ok: true,
    state: log(
      {
        ...state,
        placements: state.placements.map((p) =>
          p.topicSlug === topicSlug ? { ...p, primary: p.chapterSlug === chapterSlug } : p,
        ),
      },
      "topic",
      topicSlug,
      `"${topicName(state, topicSlug)}"-এর মূল সংযোগ: ${subjectName(state, chapter.subjectSlug)} › ${chapter.name}`,
    ),
  };
}

// ---- টপিক ----

export function createTopic(state: AdminContent, input: { name: string; slug: string }): StoreResult {
  const name = input.name.trim();
  const slug = input.slug.trim();

  if (!name) return fail("টপিকের নাম লিখুন");
  if (name.length > LIMITS.name) return fail(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);
  if (!SLUG_RE.test(slug)) {
    return fail("স্লাগে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন চলবে (যেমন: language-movement)");
  }
  // মোছা টপিকের স্লাগও আটকে থাকে, যাতে পুনরুদ্ধারে গোলমাল না হয়
  if (state.topics.some((t) => t.slug === slug)) return fail("এই স্লাগ আগে থেকেই আছে");

  const topic: AdminTopic = {
    slug,
    name,
    status: "draft",
    important: "",
    content: "",
    shortcut: "",
    bcsNote: "",
    updatedAt: Date.now(),
  };
  return {
    ok: true,
    slug,
    state: log({ ...state, topics: [...state.topics, topic] }, "topic", slug, `নতুন টপিক তৈরি (Draft): ${name}`),
  };
}

export function updateTopic(state: AdminContent, slug: string, patch: TopicPatch): StoreResult {
  const topic = state.topics.find((t) => t.slug === slug && !t.deletedAt);
  if (!topic) return fail("টপিক পাওয়া যায়নি");

  const next: AdminTopic = { ...topic, ...patch, updatedAt: Date.now() };
  next.name = next.name.trim();

  if (!next.name) return fail("টপিকের নাম লিখুন");
  if (next.name.length > LIMITS.name) return fail(`নাম ${toBanglaNumber(LIMITS.name)} অক্ষরের বেশি হতে পারবে না`);
  if (next.content.length > LIMITS.content) {
    return fail(`বিষয়বস্তু ${toBanglaNumber(LIMITS.content)} অক্ষরের বেশি হতে পারবে না`);
  }
  for (const part of [next.important, next.shortcut, next.bcsNote]) {
    if (part.length > LIMITS.section) {
      return fail(`প্রতিটি অংশ ${toBanglaNumber(LIMITS.section)} অক্ষরের বেশি হতে পারবে না`);
    }
  }

  return {
    ok: true,
    state: log(
      { ...state, topics: state.topics.map((t) => (t.slug === slug ? next : t)) },
      "topic",
      slug,
      `টপিকের বিষয়বস্তু হালনাগাদ: ${next.name}`,
    ),
  };
}

// অনুমোদিত পরিবর্তন: Draft → প্রকাশিত, প্রকাশিত ↔ বন্ধ
const allowedStatus: Record<ContentStatus, ContentStatus[]> = {
  draft: ["published"],
  published: ["closed"],
  closed: ["published"],
};

// টপিক বন্ধ করার সাথে যেসব প্রকাশিত MCQ-ও বন্ধ হবে: শুধু এই টপিকে যুক্ত এবং কোনো বিগত পরীক্ষায় নেই।
// (অন্য টপিক বা পরীক্ষায় কাজে লাগা MCQ খোলা থাকে)
export function getClosableMcqs(state: AdminContent, topicSlug: string): AdminMcq[] {
  return state.mcqs.filter(
    (m) =>
      !m.deletedAt &&
      m.status === "published" &&
      m.topicSlugs.length === 1 &&
      m.topicSlugs[0] === topicSlug &&
      m.examLinks.length === 0,
  );
}

export function setTopicStatus(
  state: AdminContent,
  slug: string,
  status: ContentStatus,
  reason?: string,
  alsoCloseMcqs = false,
): StoreResult {
  const topic = state.topics.find((t) => t.slug === slug && !t.deletedAt);
  if (!topic) return fail("টপিক পাওয়া যায়নি");
  if (!allowedStatus[topic.status].includes(status)) return fail("এই অবস্থা থেকে সরাসরি এই অবস্থায় যাওয়া যায় না");

  if (topic.status === "draft" && status === "published" && !topic.content.trim()) {
    return fail("বিষয়বস্তু ছাড়া টপিক প্রকাশ করা যায় না। আগে বিষয়বস্তু লিখুন");
  }

  const cleanReason = reason?.trim() ?? "";
  if (cleanReason.length > LIMITS.reason) {
    return fail(`কারণ ${toBanglaNumber(LIMITS.reason)} অক্ষরের বেশি হতে পারবে না`);
  }

  const now = Date.now();
  let mcqs = state.mcqs;
  let closedCount = 0;
  let restoredCount = 0;

  // বন্ধ করার সময় টিক দিলে নির্দিষ্ট MCQ-ও বন্ধ
  if (status === "closed" && alsoCloseMcqs) {
    const ids = new Set(getClosableMcqs(state, slug).map((m) => m.id));
    closedCount = ids.size;
    mcqs = mcqs.map((m) =>
      ids.has(m.id)
        ? { ...m, status: "closed" as ContentStatus, closedWithTopic: slug, updatedAt: now }
        : m,
    );
  }

  // আবার চালু করলে এই টপিকের সাথে বন্ধ হওয়া MCQ-ও চালু (হাতে বন্ধ করা MCQ নয়)
  if (topic.status === "closed" && status === "published") {
    mcqs = mcqs.map((m) => {
      if (!m.deletedAt && m.status === "closed" && m.closedWithTopic === slug) {
        restoredCount += 1;
        return { ...m, status: "published" as ContentStatus, closedWithTopic: undefined, updatedAt: now };
      }
      return m;
    });
  }

  const next: AdminTopic = {
    ...topic,
    status,
    closedReason: status === "closed" && cleanReason ? cleanReason : undefined,
    updatedAt: now,
  };

  let text: string;
  if (status === "closed") {
    text = `টপিক বন্ধ করা হয়েছে: ${topic.name}${cleanReason ? ` (কারণ: ${cleanReason})` : ""}`;
    if (closedCount > 0) text += ` · ${toBanglaNumber(closedCount)}টি MCQ-ও বন্ধ`;
  } else if (topic.status === "closed") {
    text = `টপিক আবার চালু করা হয়েছে: ${topic.name}`;
    if (restoredCount > 0) text += ` · ${toBanglaNumber(restoredCount)}টি MCQ-ও চালু`;
  } else {
    text = `টপিক প্রকাশ করা হয়েছে: ${topic.name}`;
  }

  return {
    ok: true,
    count: closedCount + restoredCount,
    state: log(
      { ...state, mcqs, topics: state.topics.map((t) => (t.slug === slug ? next : t)) },
      "topic",
      slug,
      text,
    ),
  };
}

// কপি করে নতুন টপিক বানানো (কোথাও যুক্ত থাকে না, Draft থাকে)
export function duplicateTopic(state: AdminContent, slug: string): StoreResult {
  const topic = state.topics.find((t) => t.slug === slug && !t.deletedAt);
  if (!topic) return fail("টপিক পাওয়া যায়নি");

  let newSlug = `${slug}-copy`;
  for (let n = 2; state.topics.some((t) => t.slug === newSlug); n += 1) newSlug = `${slug}-copy-${n}`;

  const copy: AdminTopic = {
    ...topic,
    slug: newSlug,
    name: `${topic.name} (কপি)`,
    status: "draft",
    closedReason: undefined,
    updatedAt: Date.now(),
    deletedAt: undefined,
  };
  return {
    ok: true,
    slug: newSlug,
    state: log(
      { ...state, topics: [...state.topics, copy] },
      "topic",
      newSlug,
      `"${topic.name}" থেকে কপি করে নতুন টপিক (Draft)`,
    ),
  };
}

// মোছা (soft delete): কোথাও যুক্ত বা MCQ থাকলে মোছা যায় না
export function deleteTopic(state: AdminContent, slug: string): StoreResult {
  const topic = state.topics.find((t) => t.slug === slug && !t.deletedAt);
  if (!topic) return fail("টপিক পাওয়া যায়নি");

  const places = state.placements.filter((p) => p.topicSlug === slug).length;
  if (places > 0) {
    return fail(`টপিকটি ${toBanglaNumber(places)}টি অধ্যায়ে যুক্ত। আগে সব সংযোগ সরান`);
  }
  const mcqCount = state.mcqs.filter((m) => !m.deletedAt && m.topicSlugs.includes(slug)).length;
  if (mcqCount > 0) {
    return fail(`টপিকে ${toBanglaNumber(mcqCount)}টি MCQ যুক্ত আছে, তাই মোছা যায় না`);
  }

  return {
    ok: true,
    state: log(
      {
        ...state,
        topics: state.topics.map((t) => (t.slug === slug ? { ...t, deletedAt: Date.now() } : t)),
      },
      "topic",
      slug,
      `টপিক মোছা হয়েছে (রিসাইকেল বিনে): ${topic.name}`,
    ),
  };
}

// ---- MCQ ----

const mcqStatusText: Record<ContentStatus, string> = {
  draft: "Draft",
  published: "প্রকাশিত",
  closed: "বন্ধ",
};

const snippet = (text: string, length = 40) =>
  text.length > length ? `${text.slice(0, length)}…` : text;

function uniq(list: string[]): string[] {
  return Array.from(new Set(list));
}

// ইনপুটের ফাঁকা জায়গা ছাঁটা ও পুনরাবৃত্তি বাদ
export function cleanMcqInput(input: McqInput): McqInput {
  return {
    ...input,
    text: input.text.trim(),
    options: input.options.map((option) => option.trim()),
    explanation: input.explanation.trim(),
    bookReference: input.bookReference.trim(),
    source: input.source.trim(),
    tags: uniq(input.tags.map((tag) => tag.trim()).filter(Boolean)),
    topicSlugs: uniq(input.topicSlugs),
  };
}

const invalid = (message: string): McqIssue => ({ kind: "invalid", message });

// MCQ-র সব নিয়ম যাচাই। প্রথম সমস্যাটি ফেরত দেয়, ঠিক থাকলে null।
// selfId: সম্পাদনার সময় নিজেকে বাদ দিতে। extra: ইমপোর্টে ফাইলের আগের সারিগুলো।
export function validateMcqInput(
  state: AdminContent,
  raw: McqInput,
  selfId?: string,
  extra: AdminMcq[] = [],
): McqIssue | null {
  const input = cleanMcqInput(raw);

  if (!input.text) return invalid("প্রশ্ন লিখুন");
  if (input.text.length > LIMITS.mcqText) {
    return invalid(`প্রশ্ন ${toBanglaNumber(LIMITS.mcqText)} অক্ষরের বেশি হতে পারবে না`);
  }

  if (input.options.length !== 4) return invalid("ঠিক ৪টি অপশন দিতে হবে");
  for (let i = 0; i < 4; i += 1) {
    if (!input.options[i]) return invalid(`অপশন ${optionLabels[i]} খালি`);
    if (input.options[i].length > LIMITS.option) {
      return invalid(`অপশন ${toBanglaNumber(LIMITS.option)} অক্ষরের বেশি হতে পারবে না`);
    }
  }
  if (new Set(input.options.map(normalizeText)).size !== 4) {
    return invalid("দুটি অপশন একই রকম, প্রতিটি আলাদা হতে হবে");
  }

  if (!Number.isInteger(input.correctIndex) || input.correctIndex < 0 || input.correctIndex > 3) {
    return invalid("সঠিক উত্তর বেছে নিন");
  }

  if (input.explanation.length > LIMITS.mcqExplanation) {
    return invalid(`ব্যাখ্যা ${toBanglaNumber(LIMITS.mcqExplanation)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (input.bookReference.length > LIMITS.bookReference) {
    return invalid(`বই রেফারেন্স ${toBanglaNumber(LIMITS.bookReference)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (input.source.length > LIMITS.source) {
    return invalid(`উৎস ${toBanglaNumber(LIMITS.source)} অক্ষরের বেশি হতে পারবে না`);
  }
  if (!difficulties.includes(input.difficulty)) return invalid("কঠিনতা সঠিক নয়");

  if (input.tags.length > LIMITS.tags) {
    return invalid(`ট্যাগ সর্বোচ্চ ${toBanglaNumber(LIMITS.tags)}টি দেওয়া যায়`);
  }
  if (input.tags.some((tag) => tag.length > LIMITS.tag)) {
    return invalid(`প্রতিটি ট্যাগ ${toBanglaNumber(LIMITS.tag)} অক্ষরের বেশি হতে পারবে না`);
  }

  if (!state.subjects.some((s) => s.slug === input.primarySubjectSlug)) {
    return invalid("মূল বিষয় বেছে নিন");
  }

  const liveTopicSlugs = new Set(state.topics.filter((t) => !t.deletedAt).map((t) => t.slug));
  for (const slug of input.topicSlugs) {
    if (!liveTopicSlugs.has(slug)) return invalid(`টপিক "${slug}" টপিক লাইব্রেরিতে নেই`);
  }

  if (input.status !== undefined && input.status !== "draft" && input.status !== "published") {
    return invalid("অবস্থা সঠিক নয়");
  }

  // অন্য MCQ-গুলো (নিজে বাদে), সাথে ইমপোর্টের আগের সারি
  const others = [...state.mcqs.filter((m) => !m.deletedAt && m.id !== selfId), ...extra];

  const seenExams = new Set<string>();
  for (const link of input.examLinks) {
    if (!getPyqExam(link.examId)) return invalid(`পরীক্ষা "${link.examId}" পাওয়া যায়নি`);
    if (seenExams.has(link.examId)) return invalid("একই পরীক্ষা দুবার যুক্ত করা যায় না");
    seenExams.add(link.examId);
    if (!Number.isInteger(link.order) || link.order < 1 || link.order > 1000) {
      return invalid("পরীক্ষার প্রশ্ন নম্বর ১ থেকে ১০০০-এর মধ্যে একটি পূর্ণ সংখ্যা হতে হবে");
    }
    const clash = others.find((m) =>
      m.examLinks.some((l) => l.examId === link.examId && l.order === link.order),
    );
    if (clash) {
      return invalid(
        `এই পরীক্ষায় প্রশ্ন নং ${toBanglaNumber(link.order)} আগে থেকেই আছে (MCQ ${clash.id})`,
      );
    }
  }

  // হুবহু একই প্রশ্ন (লেখা ও অপশন এক) সংরক্ষণ আটকানো হয়
  const exact = findDuplicateMatches(input, others).find((match) => match.sameOptions);
  if (exact) {
    return {
      kind: "duplicate",
      duplicateOf: exact.mcq.id,
      message: `হুবহু একই প্রশ্ন আগে থেকেই আছে (${exact.mcq.id})${
        exact.sameAnswer ? "" : ", তবে সঠিক উত্তর ভিন্ন"
      }`,
    };
  }

  return null;
}

function buildMcq(input: McqInput): AdminMcq {
  const now = Date.now();
  return {
    id: `mcq-${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    text: input.text,
    options: input.options,
    correctIndex: input.correctIndex,
    explanation: input.explanation,
    bookReference: input.bookReference,
    primarySubjectSlug: input.primarySubjectSlug,
    topicSlugs: input.topicSlugs,
    difficulty: input.difficulty,
    source: input.source,
    tags: input.tags,
    examLinks: input.examLinks,
    status: input.status ?? "draft",
    createdAt: now,
    updatedAt: now,
  };
}

export function createMcq(state: AdminContent, raw: McqInput): StoreResult {
  const issue = validateMcqInput(state, raw);
  if (issue) return fail(issue.message);

  const mcq = buildMcq(cleanMcqInput(raw));
  return {
    ok: true,
    slug: mcq.id,
    state: log(
      { ...state, mcqs: [...state.mcqs, mcq] },
      "mcq",
      mcq.id,
      `নতুন MCQ তৈরি (${mcqStatusText[mcq.status]}): ${snippet(mcq.text)}`,
    ),
  };
}

const sameList = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function updateMcq(state: AdminContent, id: string, raw: McqInput): StoreResult {
  const mcq = state.mcqs.find((m) => m.id === id && !m.deletedAt);
  if (!mcq) return fail("MCQ পাওয়া যায়নি");

  // সম্পাদনায় অবস্থা বদলায় না (অবস্থা আলাদা বোতামে)
  const issue = validateMcqInput(state, { ...raw, status: undefined }, id);
  if (issue) return fail(issue.message);

  const input = cleanMcqInput(raw);
  const next: AdminMcq = {
    ...mcq,
    text: input.text,
    options: input.options,
    correctIndex: input.correctIndex,
    explanation: input.explanation,
    bookReference: input.bookReference,
    primarySubjectSlug: input.primarySubjectSlug,
    topicSlugs: input.topicSlugs,
    difficulty: input.difficulty,
    source: input.source,
    tags: input.tags,
    examLinks: input.examLinks,
    updatedAt: Date.now(),
  };
  // যে টপিকের সাথে বন্ধ হয়েছিল তার সংযোগ সরালে সেই চিহ্ন মুছে যায়
  if (next.closedWithTopic && !next.topicSlugs.includes(next.closedWithTopic)) {
    next.closedWithTopic = undefined;
  }

  const parts: string[] = [];
  if (mcq.text !== next.text) parts.push("প্রশ্ন বদল");
  if (mcq.correctIndex !== next.correctIndex) {
    parts.push(`সঠিক উত্তর: ${optionLabels[mcq.correctIndex]} → ${optionLabels[next.correctIndex]}`);
  }
  if (!sameList(mcq.options, next.options)) parts.push("অপশন বদল");
  if (mcq.explanation !== next.explanation) parts.push("ব্যাখ্যা বদল");
  if (mcq.primarySubjectSlug !== next.primarySubjectSlug) parts.push("মূল বিষয় বদল");
  if (!sameList(mcq.topicSlugs, next.topicSlugs)) parts.push("টপিক বদল");
  if (!sameList(mcq.examLinks, next.examLinks)) parts.push("পরীক্ষার সংযোগ বদল");
  if (
    mcq.difficulty !== next.difficulty ||
    mcq.source !== next.source ||
    mcq.bookReference !== next.bookReference ||
    !sameList(mcq.tags, next.tags)
  ) {
    parts.push("অন্যান্য তথ্য বদল");
  }

  // কিছুই বদলায়নি
  if (parts.length === 0) return { ok: true, state };

  return {
    ok: true,
    state: log(
      { ...state, mcqs: state.mcqs.map((m) => (m.id === id ? next : m)) },
      "mcq",
      id,
      `MCQ হালনাগাদ (${parts.join(" · ")}): ${snippet(next.text)}`,
    ),
  };
}

export function setMcqStatus(state: AdminContent, id: string, status: ContentStatus): StoreResult {
  const mcq = state.mcqs.find((m) => m.id === id && !m.deletedAt);
  if (!mcq) return fail("MCQ পাওয়া যায়নি");
  if (mcq.status === status) return fail("MCQ আগে থেকেই এই অবস্থায় আছে");

  const next: AdminMcq = { ...mcq, status, closedWithTopic: undefined, updatedAt: Date.now() };

  let text: string;
  if (status === "closed") text = `MCQ বন্ধ করা হয়েছে: ${snippet(mcq.text)}`;
  else if (mcq.status === "closed") text = `MCQ আবার চালু করা হয়েছে (${mcqStatusText[status]}): ${snippet(mcq.text)}`;
  else if (status === "published") text = `MCQ প্রকাশ করা হয়েছে: ${snippet(mcq.text)}`;
  else text = `MCQ Draft-এ ফেরানো হয়েছে: ${snippet(mcq.text)}`;

  return {
    ok: true,
    state: log({ ...state, mcqs: state.mcqs.map((m) => (m.id === id ? next : m)) }, "mcq", id, text),
  };
}

export function bulkSetMcqStatus(state: AdminContent, ids: string[], status: ContentStatus): StoreResult {
  const idSet = new Set(ids);
  const now = Date.now();
  let count = 0;

  const mcqs = state.mcqs.map((m) => {
    if (m.deletedAt || !idSet.has(m.id) || m.status === status) return m;
    count += 1;
    return { ...m, status, closedWithTopic: undefined, updatedAt: now };
  });
  if (count === 0) return fail("নির্বাচিত MCQ-গুলো আগে থেকেই এই অবস্থায় আছে");

  return {
    ok: true,
    count,
    state: log(
      { ...state, mcqs },
      "mcq",
      "bulk",
      `${toBanglaNumber(count)}টি MCQ একসাথে ${mcqStatusText[status]} করা হয়েছে`,
    ),
  };
}

// একসাথে অনেক MCQ-তে একটি টপিক যুক্ত করা
export function bulkAddTopic(state: AdminContent, ids: string[], topicSlug: string): StoreResult {
  const topic = state.topics.find((t) => t.slug === topicSlug && !t.deletedAt);
  if (!topic) return fail("টপিক পাওয়া যায়নি");

  const idSet = new Set(ids);
  const now = Date.now();
  let count = 0;

  const mcqs = state.mcqs.map((m) => {
    if (m.deletedAt || !idSet.has(m.id) || m.topicSlugs.includes(topicSlug)) return m;
    count += 1;
    return { ...m, topicSlugs: [...m.topicSlugs, topicSlug], updatedAt: now };
  });
  if (count === 0) return fail("নির্বাচিত MCQ-গুলো আগে থেকেই এই টপিকে যুক্ত");

  return {
    ok: true,
    count,
    state: log(
      { ...state, mcqs },
      "mcq",
      "bulk",
      `${toBanglaNumber(count)}টি MCQ "${topic.name}" টপিকে যুক্ত করা হয়েছে`,
    ),
  };
}

// মোছা (soft delete): বিগত পরীক্ষায় যুক্ত MCQ মোছা যায় না
export function deleteMcq(state: AdminContent, id: string): StoreResult {
  const mcq = state.mcqs.find((m) => m.id === id && !m.deletedAt);
  if (!mcq) return fail("MCQ পাওয়া যায়নি");

  if (mcq.examLinks.length > 0) {
    return fail(
      `MCQ-টি ${toBanglaNumber(mcq.examLinks.length)}টি বিগত পরীক্ষায় যুক্ত। আগে পরীক্ষার সংযোগ সরান, অথবা মোছার বদলে বন্ধ করুন`,
    );
  }

  return {
    ok: true,
    state: log(
      {
        ...state,
        mcqs: state.mcqs.map((m) => (m.id === id ? { ...m, deletedAt: Date.now() } : m)),
      },
      "mcq",
      id,
      `MCQ মোছা হয়েছে (রিসাইকেল বিনে): ${snippet(mcq.text)}`,
    ),
  };
}

// CSV ইমপোর্ট: প্রতিটি সারি আলাদাভাবে যাচাই হয়; বৈধ ও নতুনগুলো যোগ হয়, বাকিগুলো বাদ যায়
export function importMcqs(state: AdminContent, inputs: McqInput[]): StoreResult {
  let working = state;
  let added = 0;
  let skipped = 0;

  for (const raw of inputs) {
    if (validateMcqInput(working, raw)) {
      skipped += 1;
      continue;
    }
    const mcq = buildMcq(cleanMcqInput(raw));
    working = { ...working, mcqs: [...working.mcqs, mcq] };
    added += 1;
  }

  if (added === 0) return fail("কোনো বৈধ নতুন MCQ পাওয়া যায়নি");

  return {
    ok: true,
    count: added,
    skipped,
    state: log(working, "mcq", "import", `CSV থেকে ${toBanglaNumber(added)}টি MCQ যোগ করা হয়েছে`),
  };
}