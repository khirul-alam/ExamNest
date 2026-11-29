// frontend/src/lib/admin/content-stats.ts
import { currentAffairsItems } from "@/lib/current-affairs-data";
import { modelTests, questionPool } from "@/lib/exam-data";
import { jobItems } from "@/lib/jobs-data";
import { pyqExams } from "@/lib/previous-questions-data";
import { getSubjectModelTest } from "@/lib/subject-model-test";
import { allSubjects, getTopicPlacements, topicLibrary, type TopicRecord } from "@/lib/subjects-data";

// ⚠️ এখানকার সব হিসাব ডেমো ডেটা ফাইল থেকে। ব্যাকএন্ড যুক্ত হলে ডাটাবেজের Count থেকে আসবে।

const topicSlugs = new Set(topicLibrary.map((topic) => topic.slug));

function subjectCount(places: ReturnType<typeof getTopicPlacements>): number {
  return new Set(places.map((p) => p.subject.slug)).size;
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

export function getContentOverview(): ContentOverview {
  const withPlaces = topicLibrary.map((topic) => ({ topic, places: getTopicPlacements(topic.slug) }));

  return {
    subjects: {
      total: allSubjects.length,
      withContent: allSubjects.filter((s) => s.chapters.length > 0).length,
    },
    topics: {
      total: topicLibrary.length,
      published: topicLibrary.filter((t) => t.status === "published").length,
      draft: topicLibrary.filter((t) => t.status === "draft").length,
      closed: topicLibrary.filter((t) => t.status === "closed").length,
      shared: withPlaces.filter((x) => subjectCount(x.places) >= 2).length,
      unplaced: withPlaces.filter((x) => x.places.length === 0).length,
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

export function getSubjectContentRows(): SubjectContentRow[] {
  return allSubjects.map((subject) => {
    const visibleTopicSlugs = new Set(subject.chapters.flatMap((c) => c.topics.map((t) => t.slug)));
    return {
      slug: subject.slug,
      name: subject.name,
      icon: subject.icon,
      color: subject.color,
      chapters: subject.chapters.length,
      topics: visibleTopicSlugs.size,
      mcqViaTopics: questionPool.filter((q) => visibleTopicSlugs.has(q.topicSlug)).length,
      mcqPrimary: questionPool.filter((q) => q.subjectSlug === subject.slug).length,
      modelTestReady: getSubjectModelTest(subject.slug).available,
    };
  });
}

export function getSharedTopics(): { topic: TopicRecord; subjects: string[] }[] {
  return topicLibrary
    .map((topic) => ({ topic, places: getTopicPlacements(topic.slug) }))
    .filter((x) => subjectCount(x.places) >= 2)
    .map((x) => ({
      topic: x.topic,
      subjects: Array.from(new Set(x.places.map((p) => p.subject.name))),
    }));
}

export function getUnplacedTopics(): TopicRecord[] {
  return topicLibrary.filter((topic) => getTopicPlacements(topic.slug).length === 0);
}

export type AttentionItem = {
  id: string;
  // সংখ্যার পরে বসবে, যেমন "৩টি" + label
  label: string;
  count: number;
  tone: "warn" | "info";
  href: string;
};

// "আজকের কাজ": মনোযোগ দরকার এমন বিষয়, শুধু যেগুলোর সংখ্যা ০-এর বেশি
export function getAttentionItems(): AttentionItem[] {
  const overview = getContentOverview();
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