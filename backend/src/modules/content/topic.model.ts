// backend/src/modules/content/topic.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// কেন্দ্রীয় টপিক লাইব্রেরি: একটি টপিক একবারই তৈরি হয়, একাধিক অধ্যায়ে যুক্ত হতে পারে
const topicSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    status: { type: String, enum: ["draft", "published", "closed"], default: "draft" },
    // বন্ধের কারণ (শুধু অ্যাডমিন দেখে)
    closedReason: { type: String },
    important: { type: String, default: "" },
    content: { type: String, default: "" },
    shortcut: { type: String, default: "" },
    bcsNote: { type: String, default: "" },
    // soft delete: মুছলে এটি বসে, রিসাইকেল বিন থেকে পুনরুদ্ধার হবে
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "topics" },
);

topicSchema.index({ status: 1, deletedAt: 1 });

export type TopicDoc = InferSchemaType<typeof topicSchema>;
export const Topic = model("Topic", topicSchema);