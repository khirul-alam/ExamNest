// backend/src/modules/previous-question/previous-question.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// বিগত প্রশ্ন: একটি আসল পরীক্ষা (প্রতিষ্ঠান, পদ, সাল, ধরন) ও তার প্রশ্নের তালিকা
const previousQuestionSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    // পরীক্ষার পূর্ণ নাম (যেমন "BCS প্রিলিমিনারি ২০২২ — প্রশাসন ক্যাডার")
    name: { type: String, required: true },
    // কোন প্রতিষ্ঠানের পরীক্ষা
    organization: { type: String, required: true },
    // কোন পদের
    post: { type: String, default: "" },
    // পরীক্ষার সাল
    year: { type: Number, required: true, min: 1980, max: 2100 },
    // পরীক্ষার ধরন (MCQ, লিখিত, প্রিলিমিনারি ...)
    kind: { type: String, default: "MCQ পরীক্ষা" },
    // এই পরীক্ষার প্রশ্নগুলো (MCQ ভান্ডারের আইডি, মূল প্রশ্নপত্রের ক্রম অনুসারে)
    questionIds: { type: [String], default: [] },
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "previous_questions" },
);

previousQuestionSchema.index({ organization: 1, year: -1, deletedAt: 1 });

export type PreviousQuestionDoc = InferSchemaType<typeof previousQuestionSchema>;
export const PreviousQuestion = model("PreviousQuestion", previousQuestionSchema);
