// বিষয়, অধ্যায়, টপিক ও MCQ — ব্যাকএন্ড API থেকে ফেচ করার টাইপ ও ফাংশন।
import { apiFetch } from "./client";
import type { Chapter, Subject } from "@/lib/subjects-data";

// ---- ব্যাকএন্ডের আসল DTO ----

export type ApiSubject = {
  _id: string;
  slug: string;
  name: string;
  nameEn: string;
  icon: string;
  color: string;
  description: string;
  access: string;
  active: boolean;
  order: number;
};

export type ApiChapter = {
  _id: string;
  slug: string;
  subjectSlug: string;
  name: string;
  order: number;
  status: string;
};

export type ApiTopicPlacement = {
  _id: string;
  chapterSlug: string;
  topicSlug: string;
  order: number;
  visible: boolean;
  primary: boolean;
  chapterName?: string;
  subjectSlug?: string;
  subjectName?: string;
};

export type ApiTopic = {
  _id: string;
  slug: string;
  name: string;
  status: string;
  important?: string;
  content?: string;
  shortcut?: string;
  bcsNote?: string;
};

export type ApiTopicDetail = {
  topic: ApiTopic;
  mcqCount: number;
  placements: ApiTopicPlacement[];
};

export type ApiSubjectCard = {
  slug: string;
  name: string;
  nameEn: string;
  icon: string;
  color: string;
  description: string;
  access: string;
  active: boolean;
  order: number;
  mcqCount: number;
  chapters: {
    slug: string;
    name: string;
    order: number;
    topics: { slug: string; name: string; order: number; questionCount: number }[];
  }[];
};

export type ApiSubjectDetail = {
  subject: ApiSubject;
  chapters: (ApiChapter & {
    topics: { slug: string; name: string; questionCount: number; order: number; primary: boolean; visible: boolean }[];
  })[];
};

export type ApiMcq = {
  _id: string;
  text: string;
  textKey: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  bookReference: string;
  primarySubjectSlug: string;
  topicSlugs: string[];
  difficulty: number;
  source: string;
  tags: string[];
  examLinks: { examId: string; order: number }[];
  status: string;
  legacyId: string;
};

// ---- পাবলিক ফেচ ----

export async function getApiSubjects() {
  return apiFetch<{ subjects: ApiSubject[] }>("/content/subjects");
}

export async function getApiSubjectCards() {
  return apiFetch<{ cards: ApiSubjectCard[] }>("/content/subjects/cards");
}

export async function getApiSubjectDetail(slug: string) {
  return apiFetch<ApiSubjectDetail>(`/content/subjects/${slug}`);
}

export async function getApiChapters(subjectSlug?: string) {
  const query = subjectSlug ? `?subjectSlug=${encodeURIComponent(subjectSlug)}` : "";
  return apiFetch<{ chapters: ApiChapter[] }>(`/content/chapters${query}`);
}

export async function getApiTopicDetail(slug: string) {
  return apiFetch<ApiTopicDetail>(`/content/topics/${slug}`);
}

export async function getApiTopicMcqs(slug: string) {
  return apiFetch<{ mcqs: ApiMcq[] }>(`/content/topics/${slug}/mcqs`);
}

// ---- Live cards → Subject রূপান্তর (server component-এও ব্যবহারযোগ্য) ----

export function subjectsFromCards(cards: ApiSubjectCard[]): Subject[] {
  return cards
    .filter((card) => card.active)
    .sort((a, b) => a.order - b.order)
    .map((card): Subject => ({
      slug: card.slug,
      name: card.name,
      icon: card.icon,
      color: card.color,
      chapters: card.chapters
        .filter((chapter) => chapter.topics.length > 0)
        .sort((a, b) => a.order - b.order)
        .map((chapter): Chapter => ({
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
