// frontend/src/components/providers/StudyProgressPreviewProvider.tsx
"use client";

import { createContext, useContext, useState } from "react";
import { demoUserState, topicKey } from "@/lib/subjects-data";

// ⚠️ ডিজাইন দেখার জন্য সাময়িক ব্যবস্থা। ব্যাকএন্ড যুক্ত হলে আসল API দিয়ে বদলানো হবে।
type StudyProgressValue = {
  isCompleted: (subjectSlug: string, topicSlug: string) => boolean;
  isBookmarked: (subjectSlug: string, topicSlug: string) => boolean;
  toggleCompleted: (subjectSlug: string, topicSlug: string) => void;
  toggleBookmarked: (subjectSlug: string, topicSlug: string) => void;
  // সংরক্ষিত টপিকের স্লাগের তালিকা (সংরক্ষণের ক্রমে, শেষেরটি সবচেয়ে নতুন)।
  // এতে বন্ধ বা লুকানো টপিকও থাকে, তাই বুকমার্ক পেজ সেগুলো "বন্ধ আছে" দেখাতে পারে।
  bookmarkedSlugs: string[];
  toggleBookmarkedSlug: (topicSlug: string) => void;
};

const StudyProgressContext = createContext<StudyProgressValue | null>(null);

// ডেমো: "বাংলাদেশের নদ-নদী" টপিকটি বন্ধ হওয়ার আগে শিক্ষার্থী বুকমার্ক করে রেখেছিলেন,
// যাতে বন্ধ টপিকের বুকমার্ক কেমন দেখায় তা দেখা যায়
const initialBookmarks = ["bd-rivers", ...demoUserState.bookmarked];

// তালিকায় চাবি থাকলে বাদ দেয়, না থাকলে যোগ করে
function toggleInList(list: string[], key: string): string[] {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}

export function StudyProgressPreviewProvider({ children }: { children: React.ReactNode }) {
  const [completed, setCompleted] = useState<string[]>(demoUserState.completed);
  const [bookmarked, setBookmarked] = useState<string[]>(initialBookmarks);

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