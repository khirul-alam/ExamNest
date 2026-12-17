// frontend/src/lib/useBookmarks.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";

export type BookmarkType = "question" | "topic" | "note";

export type Bookmark = {
  _id: string;
  userId: string;
  type: BookmarkType;
  refId: string;
  refSlug?: string;
  createdAt: string;
};

export type BookmarkToggleResult = {
  bookmarked: boolean;
};

export type BookmarkIdsResult = {
  ids: string[];
};

export type BookmarksListResult = {
  bookmarks: Bookmark[];
};

export function useBookmarks() {
  const [bookmarkedQuestionIds, setBookmarkedQuestionIds] = useState<string[]>([]);
  const [bookmarkedTopicSlugs, setBookmarkedTopicSlugs] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  // সব বুকমার্ক লোড করা (শুরুতে)
  const loadAll = useCallback(async () => {
    try {
      const [questionsRes, topicsRes] = await Promise.all([
        apiFetch<BookmarkIdsResult>("/bookmarks/ids?type=question"),
        apiFetch<BookmarkIdsResult>("/bookmarks/ids?type=topic"),
      ]);
      if (questionsRes.ok) setBookmarkedQuestionIds(questionsRes.data.ids);
      if (topicsRes.ok) setBookmarkedTopicSlugs(topicsRes.data.ids);
    } catch {
      // কিছুই না করলে কাজ চলে
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // প্রশ্ন বুকমার্ক টগল
  const toggleQuestion = useCallback(async (questionId: string): Promise<boolean> => {
    const res = await apiFetch<BookmarkToggleResult>("/bookmarks/toggle", {
      method: "POST",
      body: { type: "question", refId: questionId },
    });
    if (res.ok) {
      const newState = res.data.bookmarked;
      setBookmarkedQuestionIds((prev) =>
        newState ? [...prev, questionId] : prev.filter((id) => id !== questionId),
      );
      return newState;
    }
    return bookmarkedQuestionIds.includes(questionId);
  }, [bookmarkedQuestionIds]);

  // টপিক বুকমার্ক টগল
  const toggleTopic = useCallback(async (topicSlug: string): Promise<boolean> => {
    const res = await apiFetch<BookmarkToggleResult>("/bookmarks/toggle", {
      method: "POST",
      body: { type: "topic", refId: topicSlug, refSlug: topicSlug },
    });
    if (res.ok) {
      const newState = res.data.bookmarked;
      setBookmarkedTopicSlugs((prev) =>
        newState ? [...prev, topicSlug] : prev.filter((id) => id !== topicSlug),
      );
      return newState;
    }
    return bookmarkedTopicSlugs.includes(topicSlug);
  }, [bookmarkedTopicSlugs]);

  // নোট বুকমার্ক টগল
  const toggleNote = useCallback(async (noteId: string): Promise<boolean> => {
    const res = await apiFetch<BookmarkToggleResult>("/bookmarks/toggle", {
      method: "POST",
      body: { type: "note", refId: noteId },
    });
    return res.ok ? res.data.bookmarked : false;
  }, []);

  // চেক করা
  const isQuestionBookmarked = useCallback(
    (questionId: string) => bookmarkedQuestionIds.includes(questionId),
    [bookmarkedQuestionIds],
  );

  const isTopicBookmarked = useCallback(
    (topicSlug: string) => bookmarkedTopicSlugs.includes(topicSlug),
    [bookmarkedTopicSlugs],
  );

  // রিফ্রেশ
  const refresh = useCallback(() => loadAll(), [loadAll]);

  return {
    // state
    bookmarkedQuestionIds,
    bookmarkedTopicSlugs,
    ready,
    // actions
    toggleQuestion,
    toggleTopic,
    toggleNote,
    isQuestionBookmarked,
    isTopicBookmarked,
    refresh,
  };
}