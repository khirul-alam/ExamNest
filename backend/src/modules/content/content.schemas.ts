// backend/src/modules/content/content.schemas.ts
import { z } from "zod";

// এখানে শুধু তথ্যের ধরন (string, boolean ইত্যাদি) যাচাই হয়;
// ব্যবসায়িক নিয়ম ও বাংলা বার্তা সার্ভিসে আছে।

const dir = z.union([z.literal(-1), z.literal(1)]);

export const createSubjectBody = z.object({
  name: z.string(),
  nameEn: z.string().default(""),
  slug: z.string(),
});

export const updateSubjectBody = z
  .object({
    name: z.string(),
    nameEn: z.string(),
    icon: z.string(),
    color: z.string(),
    description: z.string(),
    access: z.enum(["free", "premium"]),
    active: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "কোনো তথ্য পাঠানো হয়নি" });

export const moveBody = z.object({ dir });

export const createChapterBody = z.object({ name: z.string() });

export const updateChapterBody = z
  .object({ name: z.string(), status: z.enum(["published", "closed"]) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "কোনো তথ্য পাঠানো হয়নি" });

export const addPlacementBody = z.object({ topicSlug: z.string() });
export const placementVisibleBody = z.object({ visible: z.boolean() });

export const createTopicBody = z.object({ name: z.string(), slug: z.string() });

export const updateTopicBody = z
  .object({
    name: z.string(),
    important: z.string(),
    content: z.string(),
    shortcut: z.string(),
    bcsNote: z.string(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "কোনো তথ্য পাঠানো হয়নি" });

export const topicStatusBody = z.object({
  status: z.enum(["draft", "published", "closed"]),
  reason: z.string().optional(),
  alsoCloseMcqs: z.boolean().optional(),
});

export const listTopicsQuery = z.object({
  q: z.string().max(100).optional(),
  status: z.enum(["draft", "published", "closed"]).optional(),
});