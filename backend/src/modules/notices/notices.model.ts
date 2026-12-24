// backend/src/modules/notices/notices.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// কোথায় দেখাবে: স্ক্রলিং নোটিশ বার, হোম/ইনপুট ব্যানার, বা বিজ্ঞাপনের স্লট
export type NoticeType = "scrolling_notice" | "banner" | "ad";

const noticeSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["scrolling_notice", "banner", "ad"],
      required: true,
      index: true,
      default: "scrolling_notice",
    },
    // ব্যানার/বিজ্ঞাপনের শিরোনাম; স্ক্রলিং নোটিশের ক্ষেত্রে খালি থাকতে পারে
    title: { type: String, default: "" },
    // স্ক্রলিং নোটিশের লেখা / ব্যানার বা বিজ্ঞাপনের বিবরণ
    content: { type: String, required: true },
    // ক্লিক করলে যেখানে যাবে (ছাড়ানো যায়)
    linkUrl: { type: String, default: "" },
    // সক্রিয় থাকলেই সাইটে দেখাবে
    active: { type: Boolean, default: true, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "notices" },
);

export type NoticeDoc = InferSchemaType<typeof noticeSchema>;
export const Notice = model("Notice", noticeSchema);
