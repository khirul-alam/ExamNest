// backend/src/modules/bookmarks/bookmark.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

const bookmarkSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    type: { type: String, enum: ["question", "topic", "note"], required: true },
    refId: { type: String, required: true },
    refSlug: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "bookmarks" },
);

bookmarkSchema.index({ userId: 1, type: 1, refId: 1 }, { unique: true });

export type BookmarkDoc = InferSchemaType<typeof bookmarkSchema>;
export const Bookmark = model("Bookmark", bookmarkSchema);
