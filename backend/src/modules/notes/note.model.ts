// backend/src/modules/notes/note.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// ব্যবহারকারীর নিজস্ব নোট (ফ্রন্টএন্ডের Note type-এর সাথে মিল রেখে)
const noteSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, maxlength: 100 },
    body: { type: String, default: "", maxlength: 2000 },
    // "বিষয়-স্লাগ/টপিক-স্লাগ" অথবা খালি
    topicKey: { type: String, default: "" },
  },
  { timestamps: true, collection: "user_notes" },
);

export type NoteDoc = InferSchemaType<typeof noteSchema>;
export const Note = model("Note", noteSchema);
