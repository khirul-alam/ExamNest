// backend/src/modules/content/mcq.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// কেন্দ্রীয় MCQ ভান্ডারের একটি প্রশ্ন (API ও নিয়ম B১-গ ধাপে আসবে; টপিকের নিয়মে এই মডেল লাগে)
const mcqSchema = new Schema(
  {
    text: { type: String, required: true },
    // ঠিক ৪টি অপশন
    options: {
      type: [String],
      required: true,
      validate: { validator: (v: string[]) => v.length === 4, message: "ঠিক ৪টি অপশন দিতে হবে" },
    },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, default: "" },
    bookReference: { type: String, default: "" },
    // বিশ্লেষণ ও গণনায় এই বিষয়ই ধরা হয়
    primarySubjectSlug: { type: String, required: true },
    topicSlugs: { type: [String], default: [] },
    difficulty: { type: String, enum: ["", "easy", "medium", "hard"], default: "" },
    source: { type: String, default: "" },
    tags: { type: [String], default: [] },
    // কোন বিগত পরীক্ষায় মূল প্রশ্নপত্রের কত নম্বরে ছিল
    examLinks: {
      type: [{ examId: { type: String, required: true }, order: { type: Number, required: true }, _id: false }],
      default: [],
    },
    status: { type: String, enum: ["draft", "published", "closed"], default: "draft" },
    // টপিক বন্ধ করার সাথে নিজে বন্ধ হলে সেই টপিকের স্লাগ (টপিক চালু হলে এটিও চালু হয়)
    closedWithTopic: { type: String },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "mcqs" },
);

mcqSchema.index({ topicSlugs: 1 });
mcqSchema.index({ primarySubjectSlug: 1, status: 1 });
mcqSchema.index({ status: 1, deletedAt: 1 });

export type McqDoc = InferSchemaType<typeof mcqSchema>;
export const Mcq = model("Mcq", mcqSchema);