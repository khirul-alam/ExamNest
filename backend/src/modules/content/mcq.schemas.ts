// backend/src/modules/content/mcq.schemas.ts
import { z } from "zod";

// এখানে শুধু তথ্যের ধরন যাচাই হয়; MCQ-র ব্যবসায়িক নিয়ম ও বাংলা বার্তা mcq.service.ts-এ আছে।

const examLink = z.object({ examId: z.string(), order: z.number() });
const difficulty = z.enum(["", "easy", "medium", "hard"]);
const status = z.enum(["draft", "published", "closed"]);

export const mcqInputBody = z.object({
  text: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number(),
  explanation: z.string().default(""),
  bookReference: z.string().default(""),
  primarySubjectSlug: z.string(),
  topicSlugs: z.array(z.string()).default([]),
  difficulty: difficulty.default(""),
  source: z.string().default(""),
  tags: z.array(z.string()).default([]),
  examLinks: z.array(examLink).default([]),
  status: z.enum(["draft", "published"]).optional(),
});

export const mcqStatusBody = z.object({ status });

export const bulkStatusBody = z.object({ ids: z.array(z.string()), status });

export const bulkTopicBody = z.object({ ids: z.array(z.string()), topicSlug: z.string() });

export const checkDuplicateBody = z.object({
  text: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number(),
  selfId: z.string().optional(),
});

export const listMcqsQuery = z.object({
  q: z.string().max(100).optional(),
  status: status.optional(),
  subjectSlug: z.string().optional(),
  topicSlug: z.string().optional(),
  difficulty: difficulty.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const importBody = z.object({
  csv: z.string(),
  defaultStatus: z.enum(["draft", "published"]).default("draft"),
});