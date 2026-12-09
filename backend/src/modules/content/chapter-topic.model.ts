// backend/src/modules/content/chapter-topic.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// টপিক ↔ অধ্যায় সংযোগ: ক্রম, দৃশ্যমান কিনা, এবং এটি টপিকের মূল সংযোগ কিনা
const chapterTopicSchema = new Schema(
  {
    chapterSlug: { type: String, required: true },
    topicSlug: { type: String, required: true },
    order: { type: Number, required: true },
    visible: { type: Boolean, default: true },
    primary: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "chapterTopics" },
);

// একই অধ্যায়ে একই টপিক দুবার নয়
chapterTopicSchema.index({ chapterSlug: 1, topicSlug: 1 }, { unique: true });
chapterTopicSchema.index({ topicSlug: 1 });

export type ChapterTopicDoc = InferSchemaType<typeof chapterTopicSchema>;
export const ChapterTopic = model("ChapterTopic", chapterTopicSchema);