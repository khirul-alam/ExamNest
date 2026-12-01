// frontend/src/lib/admin/content-stats.ts
import { currentAffairsItems } from "@/lib/current-affairs-data";
import { modelTests, questionPool } from "@/lib/exam-data";
import { jobItems } from "@/lib/jobs-data";
import { getQuestionSources, pyqExams } from "@/lib/previous-questions-data";
import { getSubjectModelTest } from "@/lib/subject-model-test";
import { getTopicMcqCount } from "@/lib/subjects-data";
import type {
  AdminChapter,
  AdminContent,
  AdminPlacement,
  AdminSubject,
  AdminTopic,
} from "./content-store";

// ⚠️ এখানকার সব হিসাব Admin-এর কনটেন্ট স্টোর (ডেমো) থেকে। ব্যাকএন্ড যুক্ত হলে ডাটাবেজের Count থেকে আসবে।

export const liveTopics = (state: AdminContent): AdminTopic[] =>
  state.topics.filter((t) => !t.deletedAt);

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
  mcqCount: number;
  examCount: number;
};

// "ব্যবহৃত হচ্ছে" তথ্য: কোন কোন বিষয়ে, কতটি MCQ ও কতটি বিগত পরীক্ষায়
export function getTopicUsage(state: AdminContent, topicSlug: string): TopicUsage {
  const places = getTopicPlacementsIn(state, topicSlug);
  const questions = questionPool.filter((q) => q.topicSlug === topicSlug);
  const exams = new Set(questions.flatMap((q) => getQuestionSources(q.id).map((s) => s.exam.id)));

  return {
    places,
    subjectCount: new Set(places.map((p) => p.subject.slug)).size,
    mcqCount: getTopicMcqCount(topicSlug),
    examCount: exams.size,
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
  mcq: { total: number; withoutTopic: number };
  exams: number;
  modelTests: number;
  jobs: number;
  currentAffairs: number;
};

export function getContentOverview(state: AdminContent): ContentOverview {
  const topics = liveTopics(state);
  const withUsage = topics.map((topic) => ({ topic, usage: getTopicUsage(state, topic.slug) }));
  const topicSlugs = new Set(topics.map((t) => t.slug));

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
      total: questionPool.length,
      // যেসব MCQ-র টপিক টপিক লাইব্রেরিতে নেই
      withoutTopic: questionPool.filter((q) => !topicSlugs.has(q.topicSlug)).length,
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
  // শিক্ষার্থীর দেখা টপিকের মাধ্যমে পাওয়া MCQ (শেয়ার্ড টপিকের MCQ দুই বিষয়েই গোনা হয়)
  mcqViaTopics: number;
  // মূল বিষয় এই বিষয় এমন MCQ (বিশ্লেষণ ও মডেল টেস্টে এটাই ধরা হয়)
  mcqPrimary: number;
  modelTestReady: boolean;
};

export function getSubjectContentRows(state: AdminContent): SubjectContentRow[] {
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

      return {
        slug: subject.slug,
        name: subject.name,
        icon: subject.icon,
        color: subject.color,
        chapters,
        topics: visible.size,
        mcqViaTopics: questionPool.filter((q) => visible.has(q.topicSlug)).length,
        mcqPrimary: questionPool.filter((q) => q.subjectSlug === subject.slug).length,
        modelTestReady: getSubjectModelTest(subject.slug).available,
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
      label: "MCQ-র টপিক টপিক লাইব্রেরিতে নেই",
      count: overview.mcq.withoutTopic,
      tone: "warn",
      href: "/admin/mcq",
    },
    {
      id: "draft",
      label: "টপিক Draft অবস্থায় প্রকাশের অপেক্ষায়",
      count: overview.topics.draft,
      tone: "info",
      href: "/admin/topics",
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