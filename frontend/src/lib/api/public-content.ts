// frontend/src/lib/api/public-content.ts
import { apiFetch } from "./client";
import type { Subject } from "../subjects-data";
import type { Chapter } from "../subjects-data";
import type { Topic } from "../subjects-data";

export async function getSubjects() {
  return apiFetch<{ subjects: Subject[] }>("/content/subjects");
}

export async function getChapters(subjectSlug?: string) {
  const query = subjectSlug ? `?subjectSlug=${subjectSlug}` : "";
  return apiFetch<{ chapters: Chapter[] }>(`/content/chapters${query}`);
}

export async function getTopicDetail(slug: string) {
  return apiFetch<any>(`/content/topics/${slug}`);
}