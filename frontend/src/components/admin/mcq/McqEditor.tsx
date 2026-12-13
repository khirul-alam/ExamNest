// frontend/src/components/admin/mcq/McqEditor.tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Lock, RotateCcw, Send, Trash2 } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import {
  FlashMessage,
  Modal,
  StatusBadge,
  formatDateTime,
  useFlash,
} from "@/components/admin/shared/ui";
import { difficultyLabels } from "@/lib/admin/content-store";
import { optionLabels } from "@/lib/mcq";
import { getPyqExam } from "@/lib/previous-questions-data";
import { toBanglaNumber } from "@/lib/pricing";
import { McqForm } from "./McqForm";

const buttonBase =
  "flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-opacity";

export function McqEditor({ id }: { id: string }) {
  const content = useAdminContent();
  const router = useRouter();
  const { flash, notify } = useFlash();
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const { state } = content;
  const mcq = state.mcqs.find((m) => m.id === id && !m.deletedAt);

  if (!mcq) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-8 text-center">
        <h1 className="mb-2 font-display text-xl font-bold">MCQ পাওয়া যায়নি</h1>
        <p className="mb-4 text-sm text-muted-foreground">MCQ-টি মুছে ফেলা হয়েছে বা ঠিকানাটি ভুল।</p>
        <Link href="/admin/mcq" className="text-sm text-primary hover:underline">
          MCQ ভান্ডারে ফিরে যান
        </Link>
      </div>
    );
  }

  const history = state.history.filter((h) => h.kind === "mcq" && h.target === mcq.id);
  const closedWithTopicName = mcq.closedWithTopic
    ? (state.topics.find((t) => t.slug === mcq.closedWithTopic)?.name ?? mcq.closedWithTopic)
    : null;

  const subjectName =
    state.subjects.find((s) => s.slug === mcq.primarySubjectSlug)?.name ?? mcq.primarySubjectSlug;

  // মুছতে না পারার কারণ (ব্যাকএন্ড যুক্ত হলে সার্ভারও একই নিয়ম মানবে)
  const blocker =
    mcq.examLinks.length > 0
      ? `${toBanglaNumber(mcq.examLinks.length)}টি বিগত পরীক্ষায় যুক্ত আছে। আগে পরীক্ষার সংযোগ সরান।`
      : null;

  const handleDelete = async () => {
    const outcome = await content.deleteMcq(mcq.id);
    if (outcome.ok) {
      router.push("/admin/mcq");
      return;
    }
    notify(outcome);
    setDeleteOpen(false);
  };

  let learnerNote = "Draft: শিক্ষার্থী এই প্রশ্ন পায় না।";
  if (mcq.status === "published") learnerNote = "প্রকাশিত: শিক্ষার্থী পরীক্ষা ও অনুশীলনে এই প্রশ্ন পায়।";
  if (mcq.status === "closed") learnerNote = "বন্ধ: শিক্ষার্থী এই প্রশ্ন পায় না।";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href="/admin/mcq"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={14} /> সব MCQ
        </Link>
        <h1 className="flex flex-wrap items-center gap-3 font-display text-2xl font-bold">
          MCQ সম্পাদনা <StatusBadge status={mcq.status} />
        </h1>
        <p className="font-mono text-xs text-muted-foreground">{mcq.id}</p>
        <p className="mt-1 text-sm text-muted-foreground">{learnerNote}</p>
      </div>

      {closedWithTopicName && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-900 dark:bg-amber-950/30">
          এই MCQ &quot;{closedWithTopicName}&quot; টপিক বন্ধ করার সাথে বন্ধ হয়েছে। টপিকটি আবার চালু করলে
          এটিও নিজে চালু হবে। হাতে চালু করলে সেই সংযোগ আর থাকবে না।
        </p>
      )}

      {/* অবস্থা বদলানোর বোতাম */}
      <div>
        <FlashMessage flash={flash} />
        <div className="flex flex-wrap items-center gap-2">
          {mcq.status === "draft" && (
            <button
              onClick={() => notify(content.setMcqStatus(mcq.id, "published"), "MCQ প্রকাশ করা হয়েছে")}
              className={`${buttonBase} bg-primary text-primary-foreground hover:opacity-90`}
            >
              <Send size={14} /> প্রকাশ করুন
            </button>
          )}
          {mcq.status === "published" && (
            <>
              <button
                onClick={() => notify(content.setMcqStatus(mcq.id, "draft"), "Draft-এ ফেরানো হয়েছে")}
                className={`${buttonBase} border border-border hover:bg-muted`}
              >
                <RotateCcw size={14} /> Draft-এ ফেরান
              </button>
              <button
                onClick={() => notify(content.setMcqStatus(mcq.id, "closed"), "MCQ বন্ধ করা হয়েছে")}
                className={`${buttonBase} border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30`}
              >
                <Lock size={14} /> বন্ধ করুন
              </button>
            </>
          )}
          {mcq.status === "closed" && (
            <button
              onClick={() => notify(content.setMcqStatus(mcq.id, "published"), "MCQ আবার চালু করা হয়েছে")}
              className={`${buttonBase} bg-primary text-primary-foreground hover:opacity-90`}
            >
              <RotateCcw size={14} /> আবার চালু করুন
            </button>
          )}
          <button
            onClick={() => setDeleteOpen(true)}
            className={`${buttonBase} border border-border text-muted-foreground hover:bg-muted hover:text-red-600`}
          >
            <Trash2 size={14} /> মুছুন
          </button>
        </div>
      </div>

      <McqForm
        key={mcq.id}
        mode="edit"
        mcq={mcq}
        submitLabel="সংরক্ষণ করুন"
        onSubmit={(input) => content.updateMcq(mcq.id, input)}
      />

      {/* শিক্ষার্থী যেভাবে দেখবে */}
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-3 font-semibold">শিক্ষার্থী যেভাবে দেখবে</h2>
        <p className="mb-3 text-sm font-medium">{mcq.text}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {mcq.options.map((option, index) => {
            const isCorrect = index === mcq.correctIndex;
            return (
              <div
                key={index}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                  isCorrect
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-border text-muted-foreground"
                }`}
              >
                <span className="font-mono">{optionLabels[index]}.</span>
                {option}
                {isCorrect && <CheckCircle2 size={14} className="ml-auto" />}
              </div>
            );
          })}
        </div>
        {mcq.explanation && (
          <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            <strong className="text-foreground">ব্যাখ্যা:</strong> {mcq.explanation}
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          মূল বিষয়: {subjectName} · কঠিনতা: {difficultyLabels[mcq.difficulty]}
        </p>
      </section>

      {/* ব্যবহৃত হচ্ছে */}
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-3 font-semibold">ব্যবহৃত হচ্ছে</h2>

        <p className="mb-1.5 text-xs font-medium text-muted-foreground">টপিক</p>
        {mcq.topicSlugs.length === 0 ? (
          <p className="mb-3 text-sm text-muted-foreground">কোনো টপিকে যুক্ত নয়।</p>
        ) : (
          <ul className="mb-3 flex flex-wrap gap-1.5">
            {mcq.topicSlugs.map((slug) => {
              const topic = state.topics.find((t) => t.slug === slug && !t.deletedAt);
              return (
                <li key={slug}>
                  {topic ? (
                    <Link
                      href={`/admin/topics/${slug}`}
                      className="flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs hover:border-primary"
                    >
                      {topic.name} <StatusBadge status={topic.status} />
                    </Link>
                  ) : (
                    <span className="rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground">
                      {slug} (লাইব্রেরিতে নেই)
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <p className="mb-1.5 text-xs font-medium text-muted-foreground">বিগত পরীক্ষা</p>
        {mcq.examLinks.length === 0 ? (
          <p className="text-sm text-muted-foreground">কোনো বিগত পরীক্ষায় যুক্ত নয়।</p>
        ) : (
          <ul className="space-y-1.5">
            {mcq.examLinks.map((link) => {
              const exam = getPyqExam(link.examId);
              return (
                <li key={link.examId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                  <span>{exam?.name ?? link.examId}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    প্রশ্ন নং {toBanglaNumber(link.order)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ইতিহাস */}
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-3 font-semibold">ইতিহাস</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">এই MCQ-তে এখনও কোনো পরিবর্তন করা হয়নি।</p>
        ) : (
          <ul className="space-y-2">
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span>{entry.text}</span>
                <span className="font-mono text-xs text-muted-foreground">{formatDateTime(entry.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* মোছার জানালা */}
      <Modal open={deleteOpen} title="MCQ মুছুন" onClose={() => setDeleteOpen(false)}>
        <p className="mb-3 line-clamp-3 text-sm">{mcq.text}</p>

        {blocker ? (
          <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm dark:border-red-900 dark:bg-red-950/30">
            <p className="mb-1 font-medium text-red-700 dark:text-red-300">এই MCQ মোছা যাবে না:</p>
            <p className="text-red-700 dark:text-red-300">{blocker}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              মুছে ফেলার বদলে MCQ-টি &quot;বন্ধ&quot; করে রাখতে পারেন, এতে কিছু হারায় না।
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            MCQ-টি মুছে রিসাইকেল বিনে যাবে (পুনরুদ্ধারের পেজ ধাপ ১৪-য়ে আসবে)। সব টপিক থেকেও এটি সরে
            যাবে।
          </p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={() => setDeleteOpen(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            বাতিল
          </button>
          {!blocker && (
            <button
              onClick={handleDelete}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              হ্যাঁ, মুছুন
            </button>
          )}
        </div>
      </Modal>
    </div>
  );
}