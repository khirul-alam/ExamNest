// frontend/src/lib/api/subjects-store.tsx
// বিষয়-অধ্যায়-টপিকের লাইভ ডাটা: ব্যাকএন্ড API থেকে একবার ফেচ করে React context দিয়ে
// পুরো অ্যাপে সরবরাহ করে। এটি ডেমো ডাটার (subjects-data.ts) বদলে আসল সোর্স হবে।
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getApiSubjectCards,
  getApiTopicDetail,
  type ApiSubjectCard,
} from "./public-content";
import { subscribeToContentChanges } from "./content-events";
import { subjects as baseSubjects } from "@/lib/landing-data";
import type {
  Chapter,
  ContentStatus,
  Placement,
  Subject,
  TopicContent,
  TopicRecord,
} from "@/lib/subjects-data";

// ---- Live cards → শিক্ষার্থী-দৃশ্যমান Subject রূপান্তর ----

export function cardsToSubjects(cards: ApiSubjectCard[]): Subject[] {
  return cards
    .filter((card) => card.active)
    .sort((a, b) => a.order - b.order)
    .map((card) => ({
      slug: card.slug,
      name: card.name,
      icon: card.icon,
      color: card.color,
      chapters: card.chapters
        .sort((a, b) => a.order - b.order)
        .map((chapter) => ({
          slug: chapter.slug,
          name: chapter.name,
          topics: [...chapter.topics]
            .sort((a, b) => a.order - b.order)
            .map((topic) => ({
              slug: topic.slug,
              name: topic.name,
              questionCount: topic.questionCount,
            })),
        })),
    }));
}

// ---- Context value ----

type TopicRef = {
  subject: Subject;
  chapter: Chapter;
  topic: { slug: string; name: string; questionCount: number };
} | null;

export type SubjectsData = {
  allSubjects: Subject[];
  getSubject(slug: string): Subject | undefined;
  getTopicRef(subjectSlug: string, topicSlug: string): TopicRef;
  countTopics(subject: Subject): number;
  topicKey(subjectSlug: string, topicSlug: string): string;
  // টপিকের লাইভ কনটেন্ট (একবার ফেচ করে ক্যাশে করে)
  getTopicContent(subjectSlug: string, topicSlug: string): Promise<TopicContent | null>;
  // Admin-র জন্য টপিক রেকর্ড (status, placements) — live fetch
  getTopicRecord(slug: string): Promise<TopicRecord | undefined>;
  getTopicPlacements(topicSlug: string): Promise<Placement[]>;
  isReady: boolean;
  reload(): void;
};

const SubjectsDataContext = createContext<SubjectsData | null>(null);

export function SubjectsDataProvider({ children }: { children: ReactNode }) {
  const [cards, setCards] = useState<ApiSubjectCard[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    const result = await getApiSubjectCards();
    if (result.ok && result.data) {
      setCards(result.data.cards);
    } else {
      setCards(null);
      setError(true);
    }
  }, []);

  useEffect(() => {
    load();
    const unsubscribe = subscribeToContentChanges(() => {
      load();
    });
    return unsubscribe;
  }, [load]);

  const allSubjects = useMemo<Subject[]>(() => {
    if (cards && cards.length > 0) return cardsToSubjects(cards);
    // ব্যাকএন্ড থেকে কিছু না পেলে base subject list দিয়ে অধ্যায়-বিহীন Subject ধরা হবে
    return baseSubjects.map((subject) => ({ ...subject, chapters: [] }));
  }, [cards]);

  const getSubject = useCallback(
    (slug: string) => allSubjects.find((s) => s.slug === slug),
    [allSubjects],
  );

  const getTopicRef = useCallback(
    (subjectSlug: string, topicSlug: string): TopicRef => {
      const subject = allSubjects.find((s) => s.slug === subjectSlug);
      if (!subject) return null;
      for (const chapter of subject.chapters) {
        const topic = chapter.topics.find((t) => t.slug === topicSlug);
        if (topic) return { subject, chapter, topic };
      }
      return null;
    },
    [allSubjects],
  );

  const countTopics = useCallback(
    (subject: Subject) => subject.chapters.reduce((sum, c) => sum + c.topics.length, 0),
    [],
  );

  // শেয়ার্ড টপিকের জন্য চাবি টপিকের নিজস্ব স্লাগ (বিষয়ের স্লাগ মিল রাখতে রাখা)
  const topicKey = useCallback((_subjectSlug: string, topicSlug: string) => topicSlug, []);

  // ---- লাইভ টপিক কনটেন্ট (ক্যাশ করা) ----
  const [contentCache, setContentCache] = useState<Record<string, TopicContent | null>>({});

  const getTopicContent = useCallback(
    async (_subjectSlug: string, topicSlug: string) => {
      if (contentCache[topicSlug] !== undefined) return contentCache[topicSlug];
      const result = await getApiTopicDetail(topicSlug);
      if (!result.ok || !result.data) {
        const value: TopicContent | null = null;
        setContentCache((cache) => ({ ...cache, [topicSlug]: value }));
        return value;
      }
      const detail = result.data;
      const topic = detail.topic;
      const value: TopicContent = {
        important: topic.important ?? "",
        content: topic.content ?? "",
        shortcut: topic.shortcut ?? "",
        bcsNote: topic.bcsNote ?? "",
        previousQuestions: [],
        practiceQuestions: [],
      };
      setContentCache((cache) => ({ ...cache, [topicSlug]: value }));
      return value;
    },
    [contentCache],
  );

  // ---- Admin টুলস: টপিক রেকর্ড + placements (লাইভ) ----
  const getTopicRecord = useCallback(async (slug: string) => {
    const result = await getApiTopicDetail(slug);
    if (!result.ok || !result.data) return undefined;
    const status = result.data.topic.status as ContentStatus;
    return {
      slug: result.data.topic.slug,
      name: result.data.topic.name,
      status,
    };
  }, []);

  const getTopicPlacements = useCallback(async (topicSlug: string) => {
    const result = await getApiTopicDetail(topicSlug);
    if (!result.ok || !result.data) return [];
    return result.data.placements.map((placement) => ({
      chapterSlug: placement.chapterSlug,
      topicSlug: placement.topicSlug,
      order: placement.order,
      visible: placement.visible,
      primary: placement.primary,
    }));
  }, []);

  const value = useMemo<SubjectsData>(
    () => ({
      allSubjects,
      getSubject,
      getTopicRef,
      countTopics,
      topicKey,
      getTopicContent,
      getTopicRecord,
      getTopicPlacements,
      isReady: cards !== null && !error,
      reload: load,
    }),
    [
      allSubjects,
      getSubject,
      getTopicRef,
      countTopics,
      topicKey,
      getTopicContent,
      getTopicRecord,
      getTopicPlacements,
      cards,
      error,
      load,
    ],
  );

  return <SubjectsDataContext.Provider value={value}>{children}</SubjectsDataContext.Provider>;
}

export function useSubjectsData(): SubjectsData {
  const context = useContext(SubjectsDataContext);
  if (!context) {
    throw new Error("useSubjectsData must be used within <SubjectsDataProvider>");
  }
  return context;
}
