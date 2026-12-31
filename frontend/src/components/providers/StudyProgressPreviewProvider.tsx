// frontend/src/components/providers/StudyProgressPreviewProvider.tsx
"use client";

import { createContext, useContext, useState } from "react";
import { useSubjectsData } from "@/lib/api/subjects-store";

type StudyProgressValue = {
  isCompleted: (subjectSlug: string, topicSlug: string) => boolean;
  isBookmarked: (subjectSlug: string, topicSlug: string) => boolean;
  toggleCompleted: (subjectSlug: string, topicSlug: string) => void;
  toggleBookmarked: (subjectSlug: string, topicSlug: string) => void;
  bookmarkedSlugs: string[];
  toggleBookmarkedSlug: (topicSlug: string) => void;
};

const StudyProgressContext = createContext<StudyProgressValue | null>(null);

function toggleInList(list: string[], key: string): string[] {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}

export function StudyProgressPreviewProvider({ children }: { children: React.ReactNode }) {
  const { topicKey } = useSubjectsData();
  const [completed, setCompleted] = useState<string[]>([]);
  const [bookmarked, setBookmarked] = useState<string[]>([]);

  const value: StudyProgressValue = {
    isCompleted: (s, t) => completed.includes(topicKey(s, t)),
    isBookmarked: (s, t) => bookmarked.includes(topicKey(s, t)),
    toggleCompleted: (s, t) => setCompleted((prev) => toggleInList(prev, topicKey(s, t))),
    toggleBookmarked: (s, t) => setBookmarked((prev) => toggleInList(prev, topicKey(s, t))),
    bookmarkedSlugs: bookmarked,
    toggleBookmarkedSlug: (slug) => setBookmarked((prev) => toggleInList(prev, slug)),
  };

  return (
    <StudyProgressContext.Provider value={value}>{children}</StudyProgressContext.Provider>
  );
}

export function useStudyProgress() {
  const ctx = useContext(StudyProgressContext);
  if (!ctx) {
    throw new Error("useStudyProgress অবশ্যই StudyProgressPreviewProvider-এর ভেতরে ব্যবহার করতে হবে");
  }
  return ctx;
}