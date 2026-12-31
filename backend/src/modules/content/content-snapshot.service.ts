// backend/src/modules/content/content-snapshot.service.ts
import { toBanglaNumber } from "../../lib/bangla.js";
import { AuditLog } from "../audit/audit-log.model.js";
import { Chapter } from "./chapter.model.js";
import { ChapterTopic } from "./chapter-topic.model.js";
import { Mcq } from "./mcq.model.js";
import { Subject } from "./subject.model.js";
import { Topic } from "./topic.model.js";

// অ্যাডমিন প্যানেলে সাম্প্রতিক কত পরিবর্তন দেখানো হবে
const HISTORY_LIMIT = 1000;

const notDeleted = { deletedAt: { $exists: false } };

const toMs = (date: Date | undefined | null): number => (date ? new Date(date).getTime() : 0);

export type HistoryKind = "subject" | "chapter" | "topic" | "mcq";

export type HistoryEntry = {
  id: string;
  at: number;
  kind: HistoryKind;
  target: string;
  text: string;
};

type Maps = {
  subjectName: Map<string, string>;
  chapter: Map<string, { name: string; subjectSlug: string }>;
  topicName: Map<string, string>;
};

type Data = Record<string, unknown>;

const str = (value: unknown): string => (typeof value === "string" ? value : "");
const num = (value: unknown): number => (typeof value === "number" ? value : 0);
const obj = (value: unknown): Data => (value && typeof value === "object" ? (value as Data) : {});

const mcqStatusText: Record<string, string> = { draft: "Draft", published: "প্রকাশিত", closed: "বন্ধ" };

// অধ্যায়ের পূর্ণ স্থান: "বিষয় › অধ্যায়"
function placeOf(maps: Maps, chapterSlug: string): string {
  const chapter = maps.chapter.get(chapterSlug);
  if (!chapter) return chapterSlug;
  return `${maps.subjectName.get(chapter.subjectSlug) ?? chapter.subjectSlug} › ${chapter.name}`;
}

// একটি Audit Log-কে অ্যাডমিন প্যানেলের "ইতিহাস"-এর বাংলা বাক্যে রূপান্তর
// (Audit Log-এ কোড-ভিত্তিক action ও ডাটা থাকে; বাক্য এখানে পড়ার সময় বানানো হয়)
function describe(
  action: string,
  entityId: string,
  before: Data,
  after: Data,
  maps: Maps,
): string | null {
  const topicLabel = (slug: string) => maps.topicName.get(slug) ?? slug;

  switch (action) {
    // বিষয়
    case "subject.create":
      return `নতুন বিষয় তৈরি: ${str(after.name)}`;
    case "subject.update":
      return `বিষয়ের তথ্য হালনাগাদ: ${str(after.name) || maps.subjectName.get(entityId) || entityId}`;
    case "subject.activate":
      return `বিষয় চালু করা হয়েছে: ${str(after.name) || maps.subjectName.get(entityId) || entityId}`;
    case "subject.deactivate":
      return `বিষয় বন্ধ করা হয়েছে: ${str(after.name) || maps.subjectName.get(entityId) || entityId}`;
    case "subject.move":
      return "বিষয়ের ক্রম বদলানো হয়েছে";

    // অধ্যায়
    case "chapter.create":
      return `অধ্যায় যোগ: ${str(after.name)} (${maps.subjectName.get(str(after.subjectSlug)) ?? str(after.subjectSlug)})`;
    case "chapter.rename":
      return `অধ্যায়ের নাম বদল: ${str(after.name)}`;
    case "chapter.close":
      return `অধ্যায় বন্ধ করা হয়েছে: ${str(after.name)}`;
    case "chapter.open":
      return `অধ্যায় আবার চালু করা হয়েছে: ${str(after.name)}`;
    case "chapter.move":
      return `অধ্যায়ের ক্রম বদলানো হয়েছে: ${maps.chapter.get(entityId)?.name ?? entityId}`;
    case "chapter.delete":
      return `অধ্যায় মোছা হয়েছে: ${str(before.name)}`;

    // টপিক-অধ্যায় সংযোগ (ইতিহাসে টপিকের নামে জমা হয়)
    case "placement.add":
      return `"${topicLabel(entityId)}" যুক্ত হয়েছে: ${str(after.place) || placeOf(maps, str(after.chapterSlug))}`;
    case "placement.remove":
      return `"${topicLabel(entityId)}" সরানো হয়েছে: ${str(before.place) || placeOf(maps, str(before.chapterSlug))}`;
    case "placement.show":
    case "placement.hide":
      return `"${topicLabel(entityId)}" ${action === "placement.show" ? "দেখানো হচ্ছে" : "লুকানো হয়েছে"}: ${placeOf(maps, str(after.chapterSlug))}`;
    case "placement.set_primary":
      return `"${topicLabel(entityId)}"-এর মূল সংযোগ: ${str(after.place) || placeOf(maps, str(after.chapterSlug))}`;

    // টপিক
    case "topic.create":
      return `নতুন টপিক তৈরি (Draft): ${str(after.name)}`;
    case "topic.update":
      return `টপিকের বিষয়বস্তু হালনাগাদ: ${str(after.name) || topicLabel(entityId)}`;
    case "topic.publish":
      return `টপিক প্রকাশ করা হয়েছে: ${topicLabel(entityId)}`;
    case "topic.close": {
      const reason = str(after.reason);
      const closed = num(after.closedMcqs);
      return `টপিক বন্ধ করা হয়েছে: ${topicLabel(entityId)}${reason ? ` (কারণ: ${reason})` : ""}${
        closed ? `, ${toBanglaNumber(closed)}টি MCQ-ও বন্ধ হয়েছে` : ""
      }`;
    }
    case "topic.reopen": {
      const restored = num(after.restoredMcqs);
      return `টপিক আবার চালু করা হয়েছে: ${topicLabel(entityId)}${
        restored ? `, ${toBanglaNumber(restored)}টি MCQ-ও চালু হয়েছে` : ""
      }`;
    }
    case "topic.duplicate":
      return `"${topicLabel(str(after.copiedFrom))}" থেকে কপি করে নতুন টপিক (Draft)`;
    case "topic.delete":
      return `টপিক মোছা হয়েছে (রিসাইকেল বিনে): ${str(before.name)}`;

    // MCQ
    case "mcq.create":
      return `নতুন MCQ তৈরি (${mcqStatusText[str(after.status)] ?? "Draft"}): ${str(after.text)}`;
    case "mcq.update": {
      const changes = Array.isArray(after.changes) ? (after.changes as unknown[]).map(String) : [];
      return `MCQ হালনাগাদ (${changes.join(" · ")}): ${str(after.text)}`;
    }
    case "mcq.publish":
      return `MCQ প্রকাশ করা হয়েছে: ${str(after.text)}`;
    case "mcq.draft":
      return `MCQ Draft-এ ফেরানো হয়েছে: ${str(after.text)}`;
    case "mcq.close":
      return `MCQ বন্ধ করা হয়েছে: ${str(after.text)}`;
    case "mcq.reopen":
      return `MCQ আবার চালু করা হয়েছে (${mcqStatusText[str(after.status)] ?? ""}): ${str(after.text)}`;
    case "mcq.bulk_status":
      return `${toBanglaNumber(num(after.count))}টি MCQ একসাথে ${mcqStatusText[str(after.status)] ?? ""} করা হয়েছে`;
    case "mcq.bulk_add_topic":
      return `${toBanglaNumber(num(after.count))}টি MCQ "${topicLabel(str(after.topicSlug))}" টপিকে যুক্ত করা হয়েছে`;
    case "mcq.delete":
      return `MCQ মোছা হয়েছে (রিসাইকেল বিনে): ${str(before.text)}`;
    case "mcq.import":
      return `CSV থেকে ${toBanglaNumber(num(after.added))}টি MCQ যোগ করা হয়েছে`;

    default:
      return null;
  }
}

const historyKinds: HistoryKind[] = ["subject", "chapter", "topic", "mcq"];

async function loadHistory(maps: Maps): Promise<HistoryEntry[]> {
  const logs = await AuditLog.find({ entityType: { $in: historyKinds } })
    .sort({ createdAt: -1 })
    .limit(HISTORY_LIMIT)
    .lean();

  const entries: HistoryEntry[] = [];
  for (const log of logs) {
    const kind = log.entityType as HistoryKind;
    const text = describe(log.action, log.entityId ?? "", obj(log.before), obj(log.after), maps);
    if (!text) continue;
    entries.push({
      id: String(log._id),
      at: toMs(log.createdAt),
      kind,
      target: log.entityId ?? "",
      text,
    });
  }
  return entries;
}

// অ্যাডমিন প্যানেলের পুরো কনটেন্ট, ফ্রন্টএন্ডের AdminContent-এর ছাঁচে।
// ⚠️ MCQ অনেক হলে (হাজার হাজার) এটি ভারী হবে; তখন MCQ তালিকা সার্ভার-সাইড পেজিনেশনে আনতে হবে।
export async function getContentSnapshot() {
  const [subjects, chapters, topics, placements, mcqs, allTopics] = await Promise.all([
    Subject.find(notDeleted).sort({ order: 1 }).lean(),
    Chapter.find(notDeleted).sort({ subjectSlug: 1, order: 1 }).lean(),
    Topic.find(notDeleted).sort({ createdAt: 1 }).lean(),
    ChapterTopic.find().sort({ chapterSlug: 1, order: 1 }).lean(),
    Mcq.find(notDeleted).sort({ createdAt: 1 }).lean(),
    Topic.find({}, { slug: 1, name: 1 }).lean(),
  ]);

  const maps: Maps = {
    subjectName: new Map(subjects.map((s) => [s.slug, s.name])),
    chapter: new Map(chapters.map((c) => [c.slug, { name: c.name, subjectSlug: c.subjectSlug }])),
    topicName: new Map(allTopics.map((t) => [t.slug, t.name])),
  };
  const history = await loadHistory(maps);

  return {
    subjects: subjects.map((s) => ({
      slug: s.slug,
      name: s.name,
      nameEn: s.nameEn ?? "",
      icon: s.icon ?? "📘",
      color: s.color ?? "#0d6e4f",
      description: s.description ?? "",
      access: s.access,
      active: s.active,
      order: s.order,
    })),
    chapters: chapters.map((c) => ({
      slug: c.slug,
      subjectSlug: c.subjectSlug,
      name: c.name,
      order: c.order,
      status: c.status,
    })),
    topics: topics.map((t) => ({
      slug: t.slug,
      name: t.name,
      status: t.status,
      closedReason: t.closedReason ?? undefined,
      important: t.important ?? "",
      content: t.content ?? "",
      shortcut: t.shortcut ?? "",
      bcsNote: t.bcsNote ?? "",
      updatedAt: toMs(t.updatedAt),
    })),
    placements: placements.map((p) => ({
      chapterSlug: p.chapterSlug,
      topicSlug: p.topicSlug,
      order: p.order,
      visible: p.visible,
      primary: p.primary,
    })),
    mcqs: mcqs.map((m) => ({
      id: String(m._id),
      text: m.text,
      options: [...m.options],
      correctIndex: m.correctIndex,
      explanation: m.explanation ?? "",
      bookReference: m.bookReference ?? "",
      primarySubjectSlug: m.primarySubjectSlug,
      topicSlugs: [...m.topicSlugs],
      difficulty: m.difficulty ?? "",
      source: m.source ?? "",
      tags: [...m.tags],
      examLinks: m.examLinks.map((l) => ({ examId: l.examId, order: l.order })),
      status: m.status,
      closedWithTopic: m.closedWithTopic ?? undefined,
      createdAt: toMs(m.createdAt),
      updatedAt: toMs(m.updatedAt),
    })),
    history,
  };
}