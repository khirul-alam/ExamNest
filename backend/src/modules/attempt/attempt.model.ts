// backend/src/modules/attempt/attempt.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// একটি প্রশ্নের উত্তরের সংক্ষিপ্ত স্ন্যাপশট (রিভিউয়ের জন্য; ডাটাবেজে পুরো কনটেন্ট নেই)
const questionResultSchema = new Schema(
  {
    questionId: { type: String, required: true },
    // বেছে নেওয়া অপশনের আসল ইনডেক্স; উত্তর না দিলে null
    chosen: { type: Number, min: 0, max: 3, default: null },
    isCorrect: { type: Boolean, default: false },
  },
  { _id: false },
);

// একটি শেষ করা পরীক্ষার ফলাফল: হিসাবগুলো জমায়েতের সময় নির্ধারিত, পরে ডাটা বদলেও ফলাফল স্থির থাকে
const attemptSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    mode: { type: String, enum: ["practice", "model"], required: true },
    subjectSlug: { type: String },
    topicSlug: { type: String },

    total: { type: Number, required: true, min: 0 },
    correct: { type: Number, required: true, min: 0 },
    wrong: { type: Number, required: true, min: 0 },
    skipped: { type: Number, required: true, min: 0 },
    score: { type: Number, required: true },
    percent: { type: Number, required: true, min: 0, max: 100 },
    passed: { type: Boolean, required: true },
    durationSec: { type: Number, required: true, min: 0 },
    reason: { type: String, enum: ["manual", "time", "violation"], required: true },
    violations: { type: Number, default: 0, min: 0 },

    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, required: true },

    questions: {
      type: [questionResultSchema],
      default: [],
      validate: { validator: (v: unknown[]) => v.length <= 500, message: "সর্বোচ্চ ৫০০টি প্রশ্ন" },
    },
  },
  { timestamps: false, collection: "user_exam_attempts" },
);

attemptSchema.index({ userId: 1, finishedAt: -1 });
attemptSchema.index({ userId: 1, subjectSlug: 1 });

export type UserExamAttemptDoc = InferSchemaType<typeof attemptSchema>;
export const UserExamAttempt = model("UserExamAttempt", attemptSchema);
