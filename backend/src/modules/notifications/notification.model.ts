// backend/src/modules/notifications/notification.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// প্রতিটি ব্যবহারকারীর নোটিফিকেশন (Admin পাঠানো অথবা সিস্টেম-জেনারেটেড)
const notificationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    // ঘোষণা, চাকরির সতর্কতা, পরীক্ষার নোটিশ, প্রিমিয়াম অফার ইত্যাদি
    type: {
      type: String,
      enum: ["announcement", "job", "exam", "premium", "system"],
      default: "system",
      index: true,
    },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    read: { type: Boolean, default: false },
    link: { type: String, default: "" },
  },
  { timestamps: true, collection: "notifications" },
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export type NotificationDoc = InferSchemaType<typeof notificationSchema>;
export const Notification = model("Notification", notificationSchema);
