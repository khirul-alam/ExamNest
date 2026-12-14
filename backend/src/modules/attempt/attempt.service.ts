// backend/src/modules/attempt/attempt.service.ts
import { UserExamAttempt, type UserExamAttemptDoc } from "./attempt.model.js";

export type AttemptInput = {
  userId: string;
  title: string;
  mode: "practice" | "model";
  subjectSlug?: string;
  topicSlug?: string;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  score: number;
  percent: number;
  passed: boolean;
  durationSec: number;
  reason: "manual" | "time" | "violation";
  violations: number;
  startedAt: Date;
  finishedAt: Date;
  questions: Array<{ questionId: string; chosen: number | null; isCorrect: boolean }>;
};

// একজন ব্যবহারকারীর পরীক্ষার ফলাফল জমা করা (userId সবসময় সেশন থেকে আসে)
export async function saveAttempt(
  userId: string,
  input: Omit<AttemptInput, "userId">
): Promise<UserExamAttemptDoc> {
  const created = await UserExamAttempt.create({ ...input, userId });
  return created;
}

// সাম্প্রতিক পরীক্ষাগুলো (নতুন আগে)
export async function listAttempts(userId: string, limit = 50) {
  return UserExamAttempt.find({ userId }).sort({ finishedAt: -1 }).limit(limit).lean();
}

// সামগ্রিক পরিসংখ্যান (লিডারবোর্ড ও ড্যাশবোর্ডের ভিত্তি)
export async function getAttemptStats(userId: string) {
  const list = await UserExamAttempt.find({ userId }).select("total correct wrong skipped score percent passed").lean();
  const totalTests = list.length;
  const passedTests = list.filter((a) => a.passed).length;
  const answered = list.reduce((sum, a) => sum + a.correct + a.wrong, 0);
  const correct = list.reduce((sum, a) => sum + a.correct, 0);
  const wrong = list.reduce((sum, a) => sum + a.wrong, 0);
  const percents = list.map((a) => a.percent);

  return {
    totalTests,
    passedTests,
    answered,
    correct,
    wrong,
    accuracy: answered ? Math.round((correct / answered) * 1000) / 10 : null,
    averagePercent: percents.length
      ? Math.round(percents.reduce((sum, p) => sum + p, 0) / percents.length)
      : null,
    bestPercent: percents.length ? Math.max(...percents) : null,
  };
}
