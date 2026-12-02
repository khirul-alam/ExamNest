// frontend/src/components/admin/AdminContentProvider.tsx
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as store from "@/lib/admin/content-store";
import type { ContentStatus } from "@/lib/subjects-data";

// প্রতিটি পরিবর্তনের ফল: সফল হলে (নতুন স্লাগ বা সংখ্যাসহ) ok, নইলে বাংলা বার্তা
export type Outcome =
  | { ok: true; slug?: string; count?: number; skipped?: number }
  | { ok: false; message: string };

type Api = {
  ready: boolean;
  state: store.AdminContent;
  createSubject: (input: { name: string; nameEn: string; slug: string }) => Outcome;
  updateSubject: (slug: string, patch: store.SubjectPatch) => Outcome;
  moveSubject: (slug: string, dir: -1 | 1) => Outcome;
  addChapter: (subjectSlug: string, name: string) => Outcome;
  updateChapter: (slug: string, patch: store.ChapterPatch) => Outcome;
  moveChapter: (slug: string, dir: -1 | 1) => Outcome;
  deleteChapter: (slug: string) => Outcome;
  addPlacement: (chapterSlug: string, topicSlug: string) => Outcome;
  removePlacement: (chapterSlug: string, topicSlug: string) => Outcome;
  setPlacementVisible: (chapterSlug: string, topicSlug: string, visible: boolean) => Outcome;
  movePlacement: (chapterSlug: string, topicSlug: string, dir: -1 | 1) => Outcome;
  setPrimaryPlacement: (chapterSlug: string, topicSlug: string) => Outcome;
  createTopic: (input: { name: string; slug: string }) => Outcome;
  updateTopic: (slug: string, patch: store.TopicPatch) => Outcome;
  setTopicStatus: (
    slug: string,
    status: ContentStatus,
    reason?: string,
    alsoCloseMcqs?: boolean,
  ) => Outcome;
  duplicateTopic: (slug: string) => Outcome;
  deleteTopic: (slug: string) => Outcome;
  createMcq: (input: store.McqInput) => Outcome;
  updateMcq: (id: string, input: store.McqInput) => Outcome;
  setMcqStatus: (id: string, status: ContentStatus) => Outcome;
  bulkSetMcqStatus: (ids: string[], status: ContentStatus) => Outcome;
  bulkAddTopic: (ids: string[], topicSlug: string) => Outcome;
  deleteMcq: (id: string) => Outcome;
  importMcqs: (inputs: store.McqInput[]) => Outcome;
  resetDemo: () => void;
};

const AdminContentContext = createContext<Api | null>(null);

export function AdminContentProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<store.AdminContent>(store.createSeed);
  const [ready, setReady] = useState(false);
  // সর্বশেষ অবস্থা (পরপর দুটি পরিবর্তনে পুরনো মান ধরা এড়াতে)
  const latest = useRef(state);

  // পেজ খুললে ব্রাউজারে সংরক্ষিত কনটেন্ট পড়া; না থাকলে প্রাথমিক ডেমো ডাটা
  useEffect(() => {
    const initial = store.loadContent() ?? store.createSeed();
    latest.current = initial;
    setState(initial);
    setReady(true);
  }, []);

  // একটি পরিবর্তন চালানো: সফল হলে অবস্থা বদলায় ও সংরক্ষিত হয়
  const run = useCallback((change: (current: store.AdminContent) => store.StoreResult): Outcome => {
    const result = change(latest.current);
    if (!result.ok) return { ok: false, message: result.message };
    latest.current = result.state;
    setState(result.state);
    store.saveContent(result.state);
    return { ok: true, slug: result.slug, count: result.count, skipped: result.skipped };
  }, []);

  const actions = useMemo(
    () => ({
      createSubject: (input: { name: string; nameEn: string; slug: string }) =>
        run((s) => store.createSubject(s, input)),
      updateSubject: (slug: string, patch: store.SubjectPatch) =>
        run((s) => store.updateSubject(s, slug, patch)),
      moveSubject: (slug: string, dir: -1 | 1) => run((s) => store.moveSubject(s, slug, dir)),
      addChapter: (subjectSlug: string, name: string) =>
        run((s) => store.addChapter(s, subjectSlug, name)),
      updateChapter: (slug: string, patch: store.ChapterPatch) =>
        run((s) => store.updateChapter(s, slug, patch)),
      moveChapter: (slug: string, dir: -1 | 1) => run((s) => store.moveChapter(s, slug, dir)),
      deleteChapter: (slug: string) => run((s) => store.deleteChapter(s, slug)),
      addPlacement: (chapterSlug: string, topicSlug: string) =>
        run((s) => store.addPlacement(s, chapterSlug, topicSlug)),
      removePlacement: (chapterSlug: string, topicSlug: string) =>
        run((s) => store.removePlacement(s, chapterSlug, topicSlug)),
      setPlacementVisible: (chapterSlug: string, topicSlug: string, visible: boolean) =>
        run((s) => store.setPlacementVisible(s, chapterSlug, topicSlug, visible)),
      movePlacement: (chapterSlug: string, topicSlug: string, dir: -1 | 1) =>
        run((s) => store.movePlacement(s, chapterSlug, topicSlug, dir)),
      setPrimaryPlacement: (chapterSlug: string, topicSlug: string) =>
        run((s) => store.setPrimaryPlacement(s, chapterSlug, topicSlug)),
      createTopic: (input: { name: string; slug: string }) =>
        run((s) => store.createTopic(s, input)),
      updateTopic: (slug: string, patch: store.TopicPatch) =>
        run((s) => store.updateTopic(s, slug, patch)),
      setTopicStatus: (
        slug: string,
        status: ContentStatus,
        reason?: string,
        alsoCloseMcqs?: boolean,
      ) => run((s) => store.setTopicStatus(s, slug, status, reason, alsoCloseMcqs)),
      duplicateTopic: (slug: string) => run((s) => store.duplicateTopic(s, slug)),
      deleteTopic: (slug: string) => run((s) => store.deleteTopic(s, slug)),
      createMcq: (input: store.McqInput) => run((s) => store.createMcq(s, input)),
      updateMcq: (id: string, input: store.McqInput) => run((s) => store.updateMcq(s, id, input)),
      setMcqStatus: (id: string, status: ContentStatus) =>
        run((s) => store.setMcqStatus(s, id, status)),
      bulkSetMcqStatus: (ids: string[], status: ContentStatus) =>
        run((s) => store.bulkSetMcqStatus(s, ids, status)),
      bulkAddTopic: (ids: string[], topicSlug: string) =>
        run((s) => store.bulkAddTopic(s, ids, topicSlug)),
      deleteMcq: (id: string) => run((s) => store.deleteMcq(s, id)),
      importMcqs: (inputs: store.McqInput[]) => run((s) => store.importMcqs(s, inputs)),
      resetDemo: () => {
        const seed = store.createSeed();
        latest.current = seed;
        setState(seed);
        store.saveContent(seed);
      },
    }),
    [run],
  );

  const value = useMemo<Api>(() => ({ ready, state, ...actions }), [ready, state, actions]);

  return <AdminContentContext.Provider value={value}>{children}</AdminContentContext.Provider>;
}

export function useAdminContent(): Api {
  const ctx = useContext(AdminContentContext);
  if (!ctx) throw new Error("useAdminContent অবশ্যই AdminContentProvider-এর ভেতরে ব্যবহার করতে হবে");
  return ctx;
}