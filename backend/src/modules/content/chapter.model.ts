// backend/src/modules/content/chapter.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

const chapterSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    subjectSlug: { type: String, required: true },
    name: { type: String, required: true },
    order: { type: Number, required: true },
    status: { type: String, enum: ["published", "closed"], default: "published" },
    // সফট ডিলিট: মুছে ফেললে এই ফিল্ডে তারিখ বসে, রিসাইকেল বিন থেকে পুনরুদ্ধার করা যাবে
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "chapters" },
);

chapterSchema.index({ subjectSlug: 1, order: 1 });

export type ChapterDoc = InferSchemaType<typeof chapterSchema>;
export const Chapter = model("Chapter", chapterSchema);