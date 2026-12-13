// backend/src/modules/revision/user-mcq-progress.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

const userMcqProgressSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    mcqId: { type: Schema.Types.ObjectId, ref: "Mcq", required: true },
    topicSlug: { type: String, required: true, index: true },
    subjectSlug: { type: String, required: true, index: true },

    // Spaced Repetition (SuperMemo SM-2 variation) fields
    totalAttempts: { type: Number, default: 0 },
    correctAttempts: { type: Number, default: 0 },
    wrongAttempts: { type: Number, default: 0 },
    consecutiveCorrect: { type: Number, default: 0 },

    intervalDays: { type: Number, default: 1 }, // Days until next review
    easeFactor: { type: Number, default: 2.5 },
    nextReviewDate: { type: Date, default: Date.now, index: true },

    lastAnsweredAt: { type: Date, default: Date.now },
    lastIsCorrect: { type: Boolean, required: true },
  },
  { timestamps: true, collection: "user_mcq_progress" }
);

userMcqProgressSchema.index({ userId: 1, mcqId: 1 }, { unique: true });
userMcqProgressSchema.index({ userId: 1, nextReviewDate: 1 });
userMcqProgressSchema.index({ userId: 1, subjectSlug: 1 });

export type UserMcqProgressDoc = InferSchemaType<typeof userMcqProgressSchema>;
export const UserMcqProgress = model("UserMcqProgress", userMcqProgressSchema);
