// backend/src/modules/feedback/feedback.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// শিক্ষার্থী পাঠানো ভুল রিপোর্ট ও মতামতের অবস্থা
export type FeedbackStatus = "pending" | "reviewing" | "resolved" | "rejected";

export type FeedbackKind = "error" | "feedback";

export type FeedbackTarget = "mcq" | "topic" | "subject";

const feedbackReportSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    // error = ভুলের রিপোর্ট, feedback = সাধারণ মতামত
    kind: { type: String, enum: ["error", "feedback"], required: true, default: "feedback" },
    // কোন কনটেন্ট নিয়ে: প্রশ্ন / টপিক / বিষয়
    targetType: { type: String, enum: ["mcq", "topic", "subject"], default: null },
    targetId: { type: String, default: null },
    // তালিকায় দেখানোর জন্য লক্ষ্যের নাম (প্রশ্নের ধারা বা টপিকের শিরোনাম)
    targetLabel: { type: String, default: null },
    // বিবরণ
    description: { type: String, required: true, default: "" },
    // স্ক্রিনশটের লিংক (ছাড়ানো যায়)
    screenshot: { type: String, default: null },
    // অবস্থা: pending → reviewing → resolved/rejected
    status: {
      type: String,
      enum: ["pending", "reviewing", "resolved", "rejected"],
      required: true,
      default: "pending",
      index: true,
    },
    // resolved/rejected-এর কারণ বা টীকা
    statusNote: { type: String, default: null },
    statusChangedAt: { type: Date, default: null },
  },
  { collection: "feedback_reports", timestamps: true },
);

export type FeedbackReportDoc = InferSchemaType<typeof feedbackReportSchema>;
export const FeedbackReport = model("FeedbackReport", feedbackReportSchema);
