// backend/src/modules/content/mcq.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";
import { normalizeText } from "./mcq-utils.js";

// কেন্দ্রীয় MCQ ভান্ডারের একটি প্রশ্ন: একবার তৈরি হয়ে একাধিক টপিক ও পরীক্ষায় যুক্ত হতে পারে
const mcqSchema = new Schema(
  {
    text: { type: String, required: true },
    // তুলনা ও ডুপ্লিকেট শনাক্তের জন্য text-এর স্বাভাবিকীকৃত রূপ (সেভের সময় নিজে বসে)
    textKey: { type: String, default: "", index: true },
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
    // ডেমো ডাটা থেকে আসা MCQ-র পুরনো আইডি (seed-এর জন্য)
    legacyId: { type: String },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "mcqs" },
);

// প্রতিবার যাচাইয়ের আগে textKey হালনাগাদ (create, save, insertMany সবখানে)
mcqSchema.pre("validate", function () {
  this.textKey = normalizeText(this.text ?? "");
});

mcqSchema.index({ topicSlugs: 1 });
mcqSchema.index({ primarySubjectSlug: 1, status: 1 });
mcqSchema.index({ status: 1, deletedAt: 1 });
mcqSchema.index({ "examLinks.examId": 1, "examLinks.order": 1 });

export type McqDoc = InferSchemaType<typeof mcqSchema>;
export const Mcq = model("Mcq", mcqSchema);