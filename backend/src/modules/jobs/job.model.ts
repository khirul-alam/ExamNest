// backend/src/modules/jobs/job.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// চাকরির বিজ্ঞপ্তি: slug-ই স্থিতিশীল পরিচয় (URL-এ ব্যবহৃত হয়)
const jobSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    org: { type: String, required: true },
    category: { type: String, required: true, index: true },
    summary: { type: String, default: "" },
    posts: { type: String, default: "" },
    salary: { type: String, default: "" },
    deadline: { type: String, required: true }, // YYYY-MM-DD
    publishedAt: { type: String, required: true }, // YYYY-MM-DD
    qualification: { type: String, default: "" },
    applyInfo: { type: String, default: "" },
    applyUrl: { type: String, default: "" },
    status: { type: String, enum: ["draft", "published"], default: "published" },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "jobs" },
);

export type JobDoc = InferSchemaType<typeof jobSchema>;
export const Job = model("Job", jobSchema);
