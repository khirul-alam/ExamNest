// frontend/src/components/admin/AdminContentProvider.tsx
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import type {
  AdminContent,
  ChapterPatch,
  McqInput,
  SubjectPatch,
  TopicPatch,
} from "@/lib/admin/content-store";
import type { ImportSuccess } from "@/lib/admin/mcq-import";
import { apiFetch, seg } from "@/lib/api/client";
import { announceContentChange } from "@/lib/api/content-events";
import type { ContentStatus } from "@/lib/subjects-data";

// প্রতিটি পরিবর্তনের ফল: সফল হলে (নতুন স্লাগ বা সংখ্যাসহ) ok, নইলে বাংলা বার্তা
export type Outcome =
  | { ok: true; slug?: string; count?: number; skipped?: number }
  | { ok: false; message: string };

export type ImportPreview = { ok: true; report: ImportSuccess } | { ok: false; message: string };

type Api = {
  ready: boolean;
  state: AdminContent;
  // সার্ভার থেকে কনটেন্ট আবার আনা (সাধারণত দরকার হয় না; প্রতিটি পরিবর্তনের পর নিজে হয়)
  reload: () => Promise<void>;
  createSubject: (input: { name: string; nameEn: string; slug: string }) => Promise<Outcome>;
  updateSubject: (slug: string, patch: SubjectPatch) => Promise<Outcome>;
  moveSubject: (slug: string, dir: -1 | 1) => Promise<Outcome>;
  deleteSubject: (slug: string) => Promise<Outcome>;
  addChapter: (subjectSlug: string, name: string) => Promise<Outcome>;
  updateChapter: (slug: string, patch: ChapterPatch) => Promise<Outcome>;
  moveChapter: (slug: string, dir: -1 | 1) => Promise<Outcome>;
  deleteChapter: (slug: string) => Promise<Outcome>;
  addPlacement: (chapterSlug: string, topicSlug: string) => Promise<Outcome>;
  removePlacement: (chapterSlug: string, topicSlug: string) => Promise<Outcome>;
  setPlacementVisible: (chapterSlug: string, topicSlug: string, visible: boolean) => Promise<Outcome>;
  movePlacement: (chapterSlug: string, topicSlug: string, dir: -1 | 1) => Promise<Outcome>;
  setPrimaryPlacement: (chapterSlug: string, topicSlug: string) => Promise<Outcome>;
  createTopic: (input: { name: string; slug: string }) => Promise<Outcome>;
  updateTopic: (slug: string, patch: TopicPatch) => Promise<Outcome>;
  setTopicStatus: (
    slug: string,
    status: ContentStatus,
    reason?: string,
    alsoCloseMcqs?: boolean,
  ) => Promise<Outcome>;
  duplicateTopic: (slug: string) => Promise<Outcome>;
  deleteTopic: (slug: string) => Promise<Outcome>;
  createMcq: (input: McqInput) => Promise<Outcome>;
  updateMcq: (id: string, input: McqInput) => Promise<Outcome>;
  setMcqStatus: (id: string, status: ContentStatus) => Promise<Outcome>;
  bulkSetMcqStatus: (ids: string[], status: ContentStatus) => Promise<Outcome>;
  bulkAddTopic: (ids: string[], topicSlug: string) => Promise<Outcome>;
  deleteMcq: (id: string) => Promise<Outcome>;
  // CSV ইমপোর্ট: ড্রাই-রান (কিছু সংরক্ষণ হয় না) ও নিশ্চিত করে যোগ, দুটোই সার্ভারে যাচাই হয়
  previewCsvImport: (csv: string, defaultStatus: "draft" | "published") => Promise<ImportPreview>;
  commitCsvImport: (csv: string, defaultStatus: "draft" | "published") => Promise<Outcome>;
};

const emptyContent: AdminContent = {
  subjects: [],
  chapters: [],
  topics: [],
  placements: [],
  mcqs: [],
  history: [],
};

const AdminContentContext = createContext<Api | null>(null);

const STALE_MESSAGE =
  "পরিবর্তন সংরক্ষিত হয়েছে, কিন্তু তালিকা হালনাগাদ করা যায়নি। পেজ রিফ্রেশ করুন";

export function AdminContentProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AdminContent>(emptyContent);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // "আবার চেষ্টা" চাপলে এটি বাড়ে এবং প্রথম লোড আবার চলে
  const [attempt, setAttempt] = useState(0);
  // পরপর কয়েকটি লোডের মধ্যে শুধু সবচেয়ে নতুনটির ফল বসে
  const loadSeq = useRef(0);

  // সার্ভার থেকে কনটেন্ট এনে বসানো; ব্যর্থ হলে বাংলা বার্তা ফেরত দেয়
  const load = useCallback(async (): Promise<string | null> => {
    const seq = ++loadSeq.current;
    const result = await apiFetch<AdminContent>("/api/admin/content");
    if (seq !== loadSeq.current) return null;
    if (!result.ok) return result.message;
    setState(result.data);
    setReady(true);
    setLoadError(null);
    return null;
  }, []);

  // প্যানেল খুললে প্রথমবার কনটেন্ট আনা
  useEffect(() => {
    let cancelled = false;
    load().then((error) => {
      if (!cancelled && error) setLoadError(error);
    });
    return () => {
      cancelled = true;
    };
  }, [load, attempt]);

  // একটি পরিবর্তন: সার্ভারে পাঠানো, সফল হলে কনটেন্ট আবার আনা
  const mutate = useCallback(
    async (
      path: string,
      method: "POST" | "PATCH" | "DELETE",
      body?: unknown,
      pick?: (data: any) => Partial<Extract<Outcome, { ok: true }>>, // eslint-disable-line @typescript-eslint/no-explicit-any
    ): Promise<Outcome> => {
      const result = await apiFetch<unknown>(path, { method, body });
      if (!result.ok) return { ok: false, message: result.message };
      const reloadError = await load();
      if (reloadError) return { ok: false, message: STALE_MESSAGE };
      // ইউজার সাইডে লাইভ ডেটা (cards, active subjects) সাথে সাথে আপডেট করতে পরিবর্তন ঘোষণা করা
      announceContentChange();
      return { ok: true, ...(pick ? pick(result.data) : {}) };
    },
    [load],
  );

  const actions = useMemo(
    () => ({
      reload: async () => {
        await load();
      },

      // ---- বিষয় ----
      createSubject: (input: { name: string; nameEn: string; slug: string }) =>
        mutate("/api/admin/subjects", "POST", input, (d) => ({ slug: d.subject?.slug })),
      updateSubject: (slug: string, patch: SubjectPatch) =>
        mutate(`/api/admin/subjects/${seg(slug)}`, "PATCH", patch),
      moveSubject: (slug: string, dir: -1 | 1) =>
        mutate(`/api/admin/subjects/${seg(slug)}/move`, "POST", { dir }),
      deleteSubject: (slug: string) => mutate(`/api/admin/subjects/${seg(slug)}`, "DELETE"),

      // ---- অধ্যায় ----
      addChapter: (subjectSlug: string, name: string) =>
        mutate(`/api/admin/subjects/${seg(subjectSlug)}/chapters`, "POST", { name }, (d) => ({
          slug: d.chapter?.slug,
        })),
      updateChapter: (slug: string, patch: ChapterPatch) =>
        mutate(`/api/admin/chapters/${seg(slug)}`, "PATCH", patch),
      moveChapter: (slug: string, dir: -1 | 1) =>
        mutate(`/api/admin/chapters/${seg(slug)}/move`, "POST", { dir }),
      deleteChapter: (slug: string) => mutate(`/api/admin/chapters/${seg(slug)}`, "DELETE"),

      // ---- টপিক ↔ অধ্যায় সংযোগ ----
      addPlacement: (chapterSlug: string, topicSlug: string) =>
        mutate(`/api/admin/chapters/${seg(chapterSlug)}/placements`, "POST", { topicSlug }),
      removePlacement: (chapterSlug: string, topicSlug: string) =>
        mutate(`/api/admin/chapters/${seg(chapterSlug)}/placements/${seg(topicSlug)}`, "DELETE"),
      setPlacementVisible: (chapterSlug: string, topicSlug: string, visible: boolean) =>
        mutate(`/api/admin/chapters/${seg(chapterSlug)}/placements/${seg(topicSlug)}`, "PATCH", { visible }),
      movePlacement: (chapterSlug: string, topicSlug: string, dir: -1 | 1) =>
        mutate(`/api/admin/chapters/${seg(chapterSlug)}/placements/${seg(topicSlug)}/move`, "POST", { dir }),
      setPrimaryPlacement: (chapterSlug: string, topicSlug: string) =>
        mutate(`/api/admin/chapters/${seg(chapterSlug)}/placements/${seg(topicSlug)}/primary`, "POST"),

      // ---- টপিক ----
      createTopic: (input: { name: string; slug: string }) =>
        mutate("/api/admin/topics", "POST", input, (d) => ({ slug: d.topic?.slug })),
      updateTopic: (slug: string, patch: TopicPatch) =>
        mutate(`/api/admin/topics/${seg(slug)}`, "PATCH", patch),
      setTopicStatus: (slug: string, status: ContentStatus, reason?: string, alsoCloseMcqs?: boolean) =>
        mutate(`/api/admin/topics/${seg(slug)}/status`, "POST", { status, reason, alsoCloseMcqs }, (d) => ({
          // বন্ধ করলে কতটি MCQ বন্ধ হলো, চালু করলে কতটি MCQ ফিরল
          count: (d.closedMcqs || d.restoredMcqs || 0) as number,
        })),
      duplicateTopic: (slug: string) =>
        mutate(`/api/admin/topics/${seg(slug)}/duplicate`, "POST", undefined, (d) => ({ slug: d.topic?.slug })),
      deleteTopic: (slug: string) => mutate(`/api/admin/topics/${seg(slug)}`, "DELETE"),

      // ---- MCQ ----
      createMcq: (input: McqInput) =>
        mutate("/api/admin/mcqs", "POST", input, (d) => ({ slug: d.mcq?._id ? String(d.mcq._id) : undefined })),
      updateMcq: (id: string, input: McqInput) => mutate(`/api/admin/mcqs/${seg(id)}`, "PATCH", input),
      setMcqStatus: (id: string, status: ContentStatus) =>
        mutate(`/api/admin/mcqs/${seg(id)}/status`, "POST", { status }),
      bulkSetMcqStatus: (ids: string[], status: ContentStatus) =>
        mutate("/api/admin/mcqs/bulk-status", "POST", { ids, status }, (d) => ({ count: d.count })),
      bulkAddTopic: (ids: string[], topicSlug: string) =>
        mutate("/api/admin/mcqs/bulk-add-topic", "POST", { ids, topicSlug }, (d) => ({ count: d.count })),
      deleteMcq: (id: string) => mutate(`/api/admin/mcqs/${seg(id)}`, "DELETE"),

      // ---- CSV ইমপোর্ট ----
      previewCsvImport: async (csv: string, defaultStatus: "draft" | "published"): Promise<ImportPreview> => {
        const result = await apiFetch<Omit<ImportSuccess, "ok">>("/api/admin/mcqs/import/preview", {
          method: "POST",
          body: { csv, defaultStatus },
        });
        if (!result.ok) return { ok: false, message: result.message };
        return { ok: true, report: { ok: true, ...result.data } };
      },
      commitCsvImport: (csv: string, defaultStatus: "draft" | "published") =>
        mutate("/api/admin/mcqs/import/commit", "POST", { csv, defaultStatus }, (d) => ({
          count: d.added,
          skipped: d.skipped,
        })),
    }),
    [load, mutate],
  );

  const value = useMemo<Api>(() => ({ ready, state, ...actions }), [ready, state, actions]);

  // প্রথমবার কনটেন্ট আনা না গেলে (সার্ভার বন্ধ ইত্যাদি) পেজ না ভেঙে বার্তা ও পুনরায় চেষ্টা
  if (!ready && loadError) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-24">
        <div className="max-w-md rounded-xl border border-border bg-card p-6 text-center">
          <p className="mb-1 font-semibold">কনটেন্ট আনা যায়নি</p>
          <p className="mb-4 text-sm text-muted-foreground">{loadError}</p>
          <button
            onClick={() => {
              setLoadError(null);
              setAttempt((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <RefreshCw size={14} /> আবার চেষ্টা করুন
          </button>
        </div>
      </div>
    );
  }

  // কনটেন্ট আসা পর্যন্ত প্রতিটি পেজ নিজের ঘূর্ণি দেখায় (content.ready দেখে), সাইডবার আগেই থাকে
  return <AdminContentContext.Provider value={value}>{children}</AdminContentContext.Provider>;
}

export function useAdminContent(): Api {
  const ctx = useContext(AdminContentContext);
  if (!ctx) throw new Error("useAdminContent অবশ্যই AdminContentProvider-এর ভেতরে ব্যবহার করতে হবে");
  return ctx;
}