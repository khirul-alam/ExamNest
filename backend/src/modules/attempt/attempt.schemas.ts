// backend/src/modules/attempt/attempt.schemas.ts
import { z } from "zod";

// এখানে শুধু তথ্যের ধরন যাচাই হয়; ব্যবসায়িক নিয়ম attempt.service.ts-এ আছে।

const questionResult = z.object({
  questionId: z.string(),
  // বেছে নেওয়া অপশনের আসল ইনডেক্স; উত্তর না দিলে null
  chosen: z.number().int().min(0).max(3).nullable(),
  isCorrect: z.boolean().default(false),
});

export const submitAttemptBody = z.object({
  title: z.string().max(200),
  mode: z.enum(["practice", "model"]),
  subjectSlug: z.string().max(100).optional(),
  topicSlug: z.string().max(100).optional(),

  total: z.number().int().min(0).max(500),
  correct: z.number().int().min(0),
  wrong: z.number().int().min(0),
  skipped: z.number().int().min(0),
  score: z.number(),
  percent: z.number().min(0).max(100),
  passed: z.boolean(),
  durationSec: z.number().int().min(0),
  reason: z.enum(["manual", "time", "violation"]),
  violations: z.number().int().min(0).default(0),
  startedAt: z.string().datetime().or(z.coerce.date()),
  finishedAt: z.string().datetime().or(z.coerce.date()),

  questions: z.array(questionResult).max(500).default([]),
});

export const listAttemptsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
