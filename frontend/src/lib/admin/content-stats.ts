// frontend/src/lib/admin/content-stats.ts
import { currentAffairsItems } from "@/lib/current-affairs-data";
import { modelTests } from "@/lib/exam-data";
import { jobItems } from "@/lib/jobs-data";
import { pyqExams } from "@/lib/previous-questions-data";
import { MIN_MODEL_TEST_QUESTIONS } from "@/lib/subject-model-test";
import {
  getClosableMcqs,
  type AdminChapter,
  type AdminContent,
  type AdminMcq,
  type AdminPlacement,
  type AdminSubject,
  type AdminTopic,
} from "./content-store";
import { groupDuplicates } from "./mcq-utils";

// ⚠️ এখানকার সব হিসাব Admin-এর কনটেন্ট স্টোর (ডেমো) থেকে। ব্যাকএন্ড যুক্ত হলে ডাটাবেজের Count থেকে আসবে।

export const liveTopics = (state: AdminContent): AdminTopic[] =>
  state.topics.filter((t) => !t.deletedAt);

export const liveMcqs = (state: AdminContent): AdminMcq[] =>
  state.mcqs.filter((m) => !m.deletedAt);

const publishedMcqs = (state: AdminContent): AdminMcq[] =>
  liveMcqs(state).filter((m) => m.status === "published");

export type TopicPlace = {
  placement: AdminPlacement;
  chapter: AdminChapter;
  subject: AdminSubject;
};

// একটি টপিক কোন কোন বিষয়-অধ্যায়ে যুক্ত (শেয়ার্ড হলে একাধিক)
export function getTopicPlacementsIn(state: AdminContent, topicSlug: string): TopicPlace[] {
  return state.placements
    .filter((p) => p.topicSlug === topicSlug)
    .flatMap((placement) => {
      const chapter = state.chapters.find((c) => c.slug === placement.chapterSlug);
      const subject = chapter ? state.subjects.find((s) => s.slug === chapter.subjectSlug) : undefined;
      return chapter && subject ? [{ placement, chapter, subject }] : [];
    });
}

// শিক্ষার্থী দেখবে যদি: বিষয় সক্রিয় ∧ অধ্যায় প্রকাশিত ∧ সংযোগ দৃশ্যমান ∧ টপিক Published
export function isPlacementVisible(state: AdminContent, placement: AdminPlacement): boolean {
  const topic = state.topics.find((t) => t.slug === placement.topicSlug);
  const chapter = state.chapters.find((c) => c.slug === placement.chapterSlug);
  const subject = chapter ? state.subjects.find((s) => s.slug === chapter.subjectSlug) : undefined;

  return Boolean(
    topic &&
      !topic.deletedAt &&
      topic.status === "published" &&
      chapter &&
      chapter.status === "published" &&
      subject &&
      subject.active &&
      placement.visible,
  );
}

// একটি বিষয়ে শিক্ষার্থী যে টপিকগুলো দেখে
export function getVisibleTopicSlugs(state: AdminContent, subjectSlug: string): Set<string> {
  const chapterSlugs = new Set(
    state.chapters.filter((c) => c.subjectSlug === subjectSlug).map((c) => c.slug),
  );
  return new Set(
    state.placements
      .filter((p) => chapterSlugs.has(p.chapterSlug) && isPlacementVisible(state, p))
      .map((p) => p.topicSlug),
  );
}

export type TopicUsage = {
  places: TopicPlace[];
  subjectCount: number;
  mcqCount: number; // এই টপিকে যুক্ত সব MCQ (Draft ও বন্ধসহ)
  publishedMcqCount: number;
  examCount: number;
};

// "ব্যবহৃত হচ্ছে" তথ্য: কোন কোন বিষয়ে, কতটি MCQ ও কতটি বিগত পরীক্ষায়
export function getTopicUsage(state: AdminContent, topicSlug: string): TopicUsage {
  const places = getTopicPlacementsIn(state, topicSlug);
  const linked = liveMcqs(state).filter((m) => m.topicSlugs.includes(topicSlug));
  const exams = new Set(linked.flatMap((m) => m.examLinks.map((l) => l.examId)));

  return {
    places,
    subjectCount: new Set(places.map((p) => p.subject.slug)).size,
    mcqCount: linked.length,
    publishedMcqCount: linked.filter((m) => m.status === "published").length,
    examCount: exams.size,
  };
}

export type TopicMcqImpact = {
  total: number; // এই টপিকে যুক্ত সব MCQ
  published: number;
  closable: number; // টপিক বন্ধের সাথে বন্ধ হবে (শুধু এই টপিকে ও কোনো পরীক্ষায় নেই)
  keptOpen: number; // প্রকাশিত, কিন্তু খোলা থাকবে
  restorable: number; // টপিক আবার চালু করলে যেগুলো চালু হবে
};

// টপিক বন্ধ বা চালু করলে MCQ-র ওপর কী প্রভাব পড়বে
export function getTopicMcqImpact(state: AdminContent, topicSlug: string): TopicMcqImpact {
  const linked = liveMcqs(state).filter((m) => m.topicSlugs.includes(topicSlug));
  const published = linked.filter((m) => m.status === "published");
  const closable = getClosableMcqs(state, topicSlug).length;

  return {
    total: linked.length,
    published: published.length,
    closable,
    keptOpen: published.length - closable,
    restorable: linked.filter((m) => m.status === "closed" && m.closedWithTopic === topicSlug).length,
  };
}

export type SubjectAdminStats = {
  chapters: number;
  placedTopics: number;
  visibleTopics: number;
};

export function getSubjectAdminStats(state: AdminContent, subjectSlug: string): SubjectAdminStats {
  const chapterSlugs = new Set(
    state.chapters.filter((c) => c.subjectSlug === subjectSlug).map((c) => c.slug),
  );
  const liveSlugs = new Set(liveTopics(state).map((t) => t.slug));
  const placed = new Set(
    state.placements
      .filter((p) => chapterSlugs.has(p.chapterSlug) && liveSlugs.has(p.topicSlug))
      .map((p) => p.topicSlug),
  );

  return {
    chapters: chapterSlugs.size,
    placedTopics: placed.size,
    visibleTopics: getVisibleTopicSlugs(state, subjectSlug).size,
  };
}

export type ContentOverview = {
  subjects: { total: number; withContent: number };
  topics: {
    total: number;
    published: number;
    draft: number;
    closed: number;
    shared: number;
    unplaced: number;
  };
  mcq: {
    total: number;
    published: number;
    draft: number;
    closed: number;
    // কোনো টপিক লাইব্রেরির টপিকে যুক্ত নয় এমন MCQ
    withoutTopic: number;
  };
  exams: number;
  modelTests: number;
  jobs: number;
  currentAffairs: number;
};

export function getContentOverview(state: AdminContent): ContentOverview {
  const topics = liveTopics(state);
  const withUsage = topics.map((topic) => ({ topic, usage: getTopicUsage(state, topic.slug) }));
  const topicSlugs = new Set(topics.map((t) => t.slug));
  const mcqs = liveMcqs(state);

  return {
    subjects: {
      total: state.subjects.length,
      withContent: state.subjects.filter((s) => getVisibleTopicSlugs(state, s.slug).size > 0).length,
    },
    topics: {
      total: topics.length,
      published: topics.filter((t) => t.status === "published").length,
      draft: topics.filter((t) => t.status === "draft").length,
      closed: topics.filter((t) => t.status === "closed").length,
      shared: withUsage.filter((x) => x.usage.subjectCount >= 2).length,
      unplaced: withUsage.filter((x) => x.usage.places.length === 0).length,
    },
    mcq: {
      total: mcqs.length,
      published: mcqs.filter((m) => m.status === "published").length,
      draft: mcqs.filter((m) => m.status === "draft").length,
      closed: mcqs.filter((m) => m.status === "closed").length,
      withoutTopic: mcqs.filter((m) => !m.topicSlugs.some((s) => topicSlugs.has(s))).length,
    },
    exams: pyqExams.length,
    modelTests: modelTests.length,
    jobs: jobItems.length,
    currentAffairs: currentAffairsItems.length,
  };
}

export type SubjectContentRow = {
  slug: string;
  name: string;
  icon: string;
  color: string;
  chapters: number;
  topics: number;
  // শিক্ষার্থীর দেখা টপিকের মাধ্যমে পাওয়া প্রকাশিত MCQ (শেয়ার্ড টপিকের MCQ দুই বিষয়েই গোনা হয়)
  mcqViaTopics: number;
  // মূল বিষয় এই বিষয় এমন প্রকাশিত MCQ (বিশ্লেষণ ও মডেল টেস্টে এটাই ধরা হয়)
  mcqPrimary: number;
  modelTestReady: boolean;
};

export function getSubjectContentRows(state: AdminContent): SubjectContentRow[] {
  const published = publishedMcqs(state);

  return [...state.subjects]
    .sort((a, b) => a.order - b.order)
    .map((subject) => {
      const visible = getVisibleTopicSlugs(state, subject.slug);
      // শিক্ষার্থীর দেখা অধ্যায়: প্রকাশিত এবং অন্তত একটি দৃশ্যমান টপিক আছে
      const chapters = state.chapters.filter(
        (c) =>
          c.subjectSlug === subject.slug &&
          c.status === "published" &&
          state.placements.some((p) => p.chapterSlug === c.slug && isPlacementVisible(state, p)),
      ).length;
      const mcqPrimary = published.filter((m) => m.primarySubjectSlug === subject.slug).length;

      return {
        slug: subject.slug,
        name: subject.name,
        icon: subject.icon,
        color: subject.color,
        chapters,
        topics: visible.size,
        mcqViaTopics: published.filter((m) => m.topicSlugs.some((s) => visible.has(s))).length,
        mcqPrimary,
        modelTestReady: mcqPrimary >= MIN_MODEL_TEST_QUESTIONS,
      };
    });
}

export function getSharedTopics(state: AdminContent): { topic: AdminTopic; subjects: string[] }[] {
  return liveTopics(state)
    .map((topic) => ({ topic, usage: getTopicUsage(state, topic.slug) }))
    .filter((x) => x.usage.subjectCount >= 2)
    .map((x) => ({
      topic: x.topic,
      subjects: Array.from(new Set(x.usage.places.map((p) => p.subject.name))),
    }));
}

export function getUnplacedTopics(state: AdminContent): AdminTopic[] {
  return liveTopics(state).filter((topic) => getTopicPlacementsIn(state, topic.slug).length === 0);
}

export type AttentionItem = {
  id: string;
  label: string;
  count: number;
  tone: "warn" | "info";
  href: string;
};

// "আজকের কাজ": মনোযোগ দরকার এমন বিষয়, শুধু যেগুলোর সংখ্যা ০-এর বেশি
export function getAttentionItems(state: AdminContent): AttentionItem[] {
  const overview = getContentOverview(state);
  const duplicateGroups = groupDuplicates(liveMcqs(state)).length;

  const items: AttentionItem[] = [
    {
      id: "unplaced",
      label: "টপিক কোনো অধ্যায়ে যুক্ত নয়",
      count: overview.topics.unplaced,
      tone: "warn",
      href: "/admin/topics",
    },
    {
      id: "mcq-without-topic",
      label: "MCQ কোনো টপিকে যুক্ত নয়",
      count: overview.mcq.withoutTopic,
      tone: "warn",
      href: "/admin/mcq",
    },
    {
      id: "mcq-duplicates",
      label: "প্রশ্ন-গুচ্ছে ডুপ্লিকেটের সন্দেহ আছে",
      count: duplicateGroups,
      tone: "warn",
      href: "/admin/mcq/duplicates",
    },
    {
      id: "draft",
      label: "টপিক Draft অবস্থায় প্রকাশের অপেক্ষায়",
      count: overview.topics.draft,
      tone: "info",
      href: "/admin/topics",
    },
    {
      id: "mcq-draft",
      label: "MCQ Draft অবস্থায় প্রকাশের অপেক্ষায়",
      count: overview.mcq.draft,
      tone: "info",
      href: "/admin/mcq",
    },
    {
      id: "closed",
      label: "টপিক বন্ধ আছে",
      count: overview.topics.closed,
      tone: "info",
      href: "/admin/topics",
    },
    {
      id: "no-content",
      label: "বিষয়ে এখনও শিক্ষার্থীর জন্য কনটেন্ট নেই",
      count: overview.subjects.total - overview.subjects.withContent,
      tone: "info",
      href: "/admin/subjects",
    },
  ];
  return items.filter((item) => item.count > 0);
}