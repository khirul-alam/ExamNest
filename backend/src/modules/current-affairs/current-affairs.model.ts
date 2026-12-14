// backend/src/modules/current-affairs/current-affairs.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// কারেন্ট অ্যাফেয়ার্স আইটেম: slug-ই স্থিতিশীল পরিচয় (URL-এ ব্যবহৃত হয়)
const currentAffairsSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true, index: true },
    title: { type: String, required: true },
    summary: { type: String, default: "" },
    detail: { type: String, default: "" },
    date: { type: String, required: true }, // YYYY-MM-DD
    source: { type: String, default: "" },
    important: { type: Boolean, default: false },
    status: { type: String, enum: ["draft", "published"], default: "published" },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "current_affairs" },
);

export type CurrentAffairsDoc = InferSchemaType<typeof currentAffairsSchema>;
export const CurrentAffairs = model("CurrentAffairs", currentAffairsSchema);
