// backend/src/modules/content/subject.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

const subjectSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    nameEn: { type: String, default: "" },
    icon: { type: String, default: "📘" },
    color: { type: String, default: "#0d6e4f" },
    description: { type: String, default: "" },
    access: { type: String, enum: ["free", "premium"], default: "free" },
    active: { type: Boolean, default: true },
    order: { type: Number, required: true },
  },
  { timestamps: true, collection: "subjects" },
);

subjectSchema.index({ order: 1 });

export type SubjectDoc = InferSchemaType<typeof subjectSchema>;
export const Subject = model("Subject", subjectSchema);