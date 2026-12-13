// backend/src/modules/revision/revision.service.ts
import { UserMcqProgress } from "./user-mcq-progress.model.js";

// Spaced Repetition Logic (SM-2 Interval Calculation)
export function calculateNextReview(
  isCorrect: boolean,
  currentConsecutive: number,
  currentInterval: number,
  currentEase: number
) {
  let consecutiveCorrect = isCorrect ? currentConsecutive + 1 : 0;
  let easeFactor = currentEase;
  let intervalDays = 1;

  if (isCorrect) {
    if (consecutiveCorrect === 1) {
      intervalDays = 1;
    } else if (consecutiveCorrect === 2) {
      intervalDays = 3;
    } else if (consecutiveCorrect === 3) {
      intervalDays = 7;
    } else {
      intervalDays = Math.round(currentInterval * easeFactor);
    }
    easeFactor = Math.max(1.3, easeFactor + 0.1);
  } else {
    intervalDays = 1; // ভুল উত্তর দিলে পরের দিন আবার আসবে
    easeFactor = Math.max(1.3, easeFactor - 0.2);
  }

  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + intervalDays);

  return { consecutiveCorrect, intervalDays, easeFactor, nextReviewDate };
}

// পরীক্ষার বা প্র্যাকটিসের MCQ উত্তর সংরক্ষণ করা
export async function recordMcqAnswers(
  userId: string,
  answers: Array<{ mcqId: string; topicSlug: string; subjectSlug: string; isCorrect: boolean }>
) {
  const operations = [];

  for (const item of answers) {
    const existing = await UserMcqProgress.findOne({ userId, mcqId: item.mcqId });

    const currentConsecutive = existing ? existing.consecutiveCorrect : 0;
    const currentInterval = existing ? existing.intervalDays : 1;
    const currentEase = existing ? existing.easeFactor : 2.5;

    const updated = calculateNextReview(
      item.isCorrect,
      currentConsecutive,
      currentInterval,
      currentEase
    );

    operations.push(
      UserMcqProgress.updateOne(
        { userId, mcqId: item.mcqId },
        {
          $set: {
            topicSlug: item.topicSlug,
            subjectSlug: item.subjectSlug,
            lastIsCorrect: item.isCorrect,
            lastAnsweredAt: new Date(),
            consecutiveCorrect: updated.consecutiveCorrect,
            intervalDays: updated.intervalDays,
            easeFactor: updated.easeFactor,
            nextReviewDate: updated.nextReviewDate,
          },
          $inc: {
            totalAttempts: 1,
            correctAttempts: item.isCorrect ? 1 : 0,
            wrongAttempts: item.isCorrect ? 0 : 1,
          },
        },
        { upsert: true }
      )
    );
  }

  await Promise.all(operations);
  return { success: true, count: answers.length };
}

// আজ রিভিশন দেওয়ার মতো MCQ ফেচ করা
export async function getDueRevisionMcqs(userId: string, limit: number = 20) {
  const now = new Date();
  const progressList = await UserMcqProgress.find({
    userId,
    nextReviewDate: { $lte: now },
  })
    .sort({ nextReviewDate: 1 })
    .limit(limit)
    .populate("mcqId");

  const mcqs = progressList
    .map((p) => p.mcqId as any)
    .filter(Boolean);

  return { count: mcqs.length, mcqs };
}

// AI অ্যানালাইসিস এবং দুর্বলতা শনাক্তকরণ
export async function getAiRecommendations(userId: string) {
  const progress = await UserMcqProgress.find({ userId });

  if (progress.length === 0) {
    return {
      hasData: false,
      message: "আপনার কোনো প্র্যাকটিস ডাটা পাওয়া যায়নি। প্র্যাকটিস শুরু করলে AI পার্সোনালাইজড রেকমেন্ডেশন দেখতে পাবেন।",
      weakSubjects: [],
      weakTopics: [],
      recommendedActions: ["বাংলা ভাষা ও সাহিত্য প্র্যাকটিস শুরু করুন", "বাংলাদেশ বিষয়াবলি টপিক রিড শুরু করুন"],
      predictedScore: 0,
    };
  }

  const subjectStats: Record<string, { total: number; correct: number }> = {};
  const topicStats: Record<string, { total: number; correct: number; subjectSlug: string }> = {};

  let totalAttemptsAll = 0;
  let totalCorrectAll = 0;

  for (const item of progress) {
    totalAttemptsAll += item.totalAttempts;
    totalCorrectAll += item.correctAttempts;

    if (!subjectStats[item.subjectSlug]) {
      subjectStats[item.subjectSlug] = { total: 0, correct: 0 };
    }
    subjectStats[item.subjectSlug].total += item.totalAttempts;
    subjectStats[item.subjectSlug].correct += item.correctAttempts;

    if (!topicStats[item.topicSlug]) {
      topicStats[item.topicSlug] = { total: 0, correct: 0, subjectSlug: item.subjectSlug };
    }
    topicStats[item.topicSlug].total += item.totalAttempts;
    topicStats[item.topicSlug].correct += item.correctAttempts;
  }

  const weakSubjects = Object.entries(subjectStats)
    .map(([slug, data]) => ({
      subjectSlug: slug,
      accuracy: Math.round((data.correct / data.total) * 100),
      total: data.total,
    }))
    .sort((a, b) => a.accuracy - b.accuracy)
    .filter((s) => s.accuracy < 70);

  const weakTopics = Object.entries(topicStats)
    .map(([slug, data]) => ({
      topicSlug: slug,
      subjectSlug: data.subjectSlug,
      accuracy: Math.round((data.correct / data.total) * 100),
      total: data.total,
    }))
    .sort((a, b) => a.accuracy - b.accuracy)
    .filter((t) => t.accuracy < 60)
    .slice(0, 5);

  const overallAccuracy = Math.round((totalCorrectAll / totalAttemptsAll) * 100);
  // ২০০ নম্বরের বিসিএস প্রিলিতে সম্ভাব্য স্কোর প্রেডিকশন
  const predictedScore = Math.round((overallAccuracy / 100) * 200 * 0.75);

  const recommendedActions = [];
  if (weakSubjects.length > 0) {
    recommendedActions.push(`আপনার দুর্বল বিষয় '${weakSubjects[0].subjectSlug}'-তে বেশি নজর দিন।`);
  }
  if (weakTopics.length > 0) {
    recommendedActions.push(`টপিক '${weakTopics[0].topicSlug}' পুনরায় রিভিশন করুন।`);
  }
  recommendedActions.push("আজকের ২০টি স্পেসড রিপিটিশন রিভিশন MCQ প্র্যাকটিস সম্পন্ন করুন।");

  return {
    hasData: true,
    overallAccuracy,
    predictedScore,
    weakSubjects,
    weakTopics,
    recommendedActions,
    totalPracticed: progress.length,
  };
}
