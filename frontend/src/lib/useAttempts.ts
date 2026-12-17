// frontend/src/lib/useAttempts.ts
"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import { loadAttempts, type Attempt, type AttemptReason } from "@/lib/attempts";
import { type ExamSession } from "@/lib/exam-utils";

// ব্যাকএন্ডের /api/attempts-এ জমা থাকা একটি ডক (Mongoose lean)
type ServerQuestionSnapshot = {
  questionId: string;
  chosen: number | null;
  isCorrect: boolean;
};

type ServerAttempt = {
  _id: string;
  title: string;
  mode: "practice" | "model";
  total: number;
  durationSec: number;
  reason: AttemptReason;
  violations: number;
  startedAt: string | Date;
  finishedAt: string | Date;
  questions: ServerQuestionSnapshot[];
};

// সার্ভার ডক → ব্রাউজারের Attempt আকারে রূপান্তর।
// উত্তরসহ পুরো ExamSession পুনরায় গড়া হয়: প্রশ্নের আইডি + বেছে নেওয়া আসল
// অপশনের ইনডেক্স থেকে। অপশনের ক্রম (optionOrder) সার্ভারে নেই, তাই
// হুবহু মূল ক্রম ধরা হয় — ফলাফল ও সমাধান দেখানোর জন্য এটিই যথেষ্ট।
function toMs(value: string | Date): number {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

function mapServerAttempt(doc: ServerAttempt): Attempt {
  const startedAt = toMs(doc.startedAt);
  const durationSec = doc.durationSec ?? 0;
  const answers: Record<string, number> = {};
  const questions = (Array.isArray(doc.questions) ? doc.questions : []).map((q) => ({
    id: q.questionId,
    optionOrder: [0, 1, 2, 3],
  }));

  for (const q of doc.questions ?? []) {
    if (typeof q.questionId === "string" && typeof q.chosen === "number") {
      answers[q.questionId] = q.chosen;
    }
  }

  const session: ExamSession = {
    title: doc.title,
    mode: doc.mode,
    durationSec,
    startedAt,
    endsAt: startedAt + durationSec * 1000,
    questions,
    answers,
    flags: [],
    current: 0,
    violations: doc.violations ?? 0,
  };

  return {
    id: doc._id,
    finishedAt: toMs(doc.finishedAt),
    reason: doc.reason,
    session,
  };
}

// লগইন করা অবস্থায় ব্যাকএন্ডের ডাটা, না পেলে ব্রাউজারের লোকাল ডাটা
// (অতিথি, সার্ভার বন্ধ, নেটওয়ার্ক সমস্যা — তখন আগের অবস্থা অপরিবর্তিত)।
export function useAttempts() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const res = await apiFetch<{ attempts: ServerAttempt[] }>("/attempts");
      if (cancelled) return;

      const list = res.ok && Array.isArray(res.data.attempts) ? res.data.attempts : [];
      setAttempts(list.length > 0 ? list.map(mapServerAttempt) : loadAttempts());
      setReady(true);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { attempts, ready };
}
