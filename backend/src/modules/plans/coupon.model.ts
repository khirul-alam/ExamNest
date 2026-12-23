// backend/src/modules/plans/coupon.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// ছাড় ও কুপন: নির্দিষ্ট প্ল্যানে বা সর্বোচ্চ-পরিমাণ ছাড় সহ কুপন কোড
const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    // planId ঠিক আছে → শুধু ওই প্ল্যানে; না থাকলে সব প্ল্যানে
    planId: { type: String, default: "" },
    // percentage: ১–১০০; amount: টাকায় সরাসরি ছাড়
    type: { type: String, enum: ["percentage", "amount"], default: "percentage" },
    value: { type: Number, required: true, min: 0 },
    // সর্বোচ্চ ব্যবহার; 0 = অসীম
    maxUses: { type: Number, default: 0, min: 0 },
    useCount: { type: Number, default: 0 },
    expiresAt: { type: Date, default: null },
    notes: { type: String, default: "" },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "coupons" },
);

couponSchema.index({ deletedAt: 1 });

export type CouponDoc = InferSchemaType<typeof couponSchema>;
export const Coupon = model("Coupon", couponSchema);
