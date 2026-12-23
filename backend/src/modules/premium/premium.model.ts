// backend/src/modules/premium/premium.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// premium-এর মেয়াদ: নতুন ক্রয়ের আগে আগের মেয়াদ শেষ হলে gap থাকে না
const PREMIUM_DAYS: Record<string, number> = {
  "1m": 30,
  "3m": 90,
  "6m": 180,
  "12m": 365,
};

// নিবন্ধনের পর ৭ দিনের ফ্রি ট্রায়াল (প্রিমিয়ামের সব সুবিধা)
export const FREE_TRIAL_DAYS = 7;

const premiumStatusSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    // শেষ ক্রয়/কম্পিউট করা সময়; trialEndAt = max(signup + 7 দিন, paidUntil + paidEndAt)
    paidUntil: { type: Date, default: null },
    // অ্যাডমিন বাতিল করলে সময় ধরে; extend/set মেয়াদ বদলে ফের চালু হয়
    cancelledAt: { type: Date, default: null },
    lastCheckedAt: { type: Date, default: Date.now },
  },
  { collection: "premium_status" },
);

export type PremiumStatusDoc = InferSchemaType<typeof premiumStatusSchema>;
export const PremiumStatus = model("PremiumStatus", premiumStatusSchema);

// প্ল্যানের id-তে মেয়াদ কত দিন (ফ্রন্টএন্ডের premiumPlans-এর id-র সাথে মিল)
export function planDays(planId: string): number | null {
  return PREMIUM_DAYS[planId] ?? null;
}
