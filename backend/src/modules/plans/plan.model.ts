// backend/src/modules/plans/plan.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// প্ল্যানের দাম বদলালে পুরনো সংস্করণ মুছে যায় না —
// priceHistory-তে কে, কখন, পুরনো ও নতুন দাম সব জমে থাকে
const planPriceChangeSchema = new Schema(
  {
    fromPrice: { type: Number, required: true },
    toPrice: { type: Number, required: true },
    changedBy: { type: String, default: "super_admin" },
    changedAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const planSchema = new Schema(
  {
    // 1m / 3m / 6m / 12m — premium.model.ts-এর planDays-এর সঙ্গে মিলে থাকবে
    id: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    months: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    // চলমান সাবস্ক্রিপশনের দাম এটায় না — সেটা ইউজারের activatedAt থেকে আলাদা হিসাব
    version: { type: Number, default: 1 },
    priceHistory: { type: [planPriceChangeSchema], default: [] },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "plans" },
);

planSchema.index({ deletedAt: 1 });

export type PlanDoc = InferSchemaType<typeof planSchema>;
export const Plan = model("Plan", planSchema);
