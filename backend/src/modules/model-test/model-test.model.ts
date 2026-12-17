// backend/src/modules/model-test/model-test.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// মডেল টেস্ট: প্রশ্ন বাছাই (ম্যানুয়াল বা নিয়মভিত্তিক), সময়, পাস মার্ক ও প্রকাশের সময়
const modelTestSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    // প্রশ্ন বাছাইয়ের পদ্ধতি: নির্দিষ্ট MCQ নাকি বিষয়-নিয়ম অনুসারে
    questionMode: { type: String, enum: ["manual", "rule"], required: true },
    // ম্যানুয়াল পদ্ধতিতে নির্বাচিত MCQ-গুলোর আইডি
    questionIds: { type: [String], default: [] },
    // নিয়মভিত্তিক পদ্ধতি: কোন বিষয়/টপিক থেকে কতটি ও কী কঠিনত্বের
    rule: {
      subjectSlug: { type: String, default: "" },
      topicSlug: { type: String, default: "" },
      count: { type: Number, default: 0, min: 0 },
      difficulty: { type: String, enum: ["", "easy", "medium", "hard"], default: "" },
    },
    durationMin: { type: Number, required: true, min: 1 },
    passPercent: { type: Number, default: 40, min: 0, max: 100 },
    isPremium: { type: Boolean, default: false },
    startsAt: { type: Date },
    endsAt: { type: Date },
    shuffleQuestions: { type: Boolean, default: false },
    shuffleOptions: { type: Boolean, default: false },
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "model_tests" },
);

modelTestSchema.index({ status: 1, deletedAt: 1 });

export type ModelTestDoc = InferSchemaType<typeof modelTestSchema>;
export const ModelTest = model("ModelTest", modelTestSchema);
