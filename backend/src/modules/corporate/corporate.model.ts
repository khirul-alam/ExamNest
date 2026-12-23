// backend/src/modules/corporate/corporate.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// কর্পোরেট অ্যাকাউন্ট: প্রতিষ্ঠানের নাম, আসন, মেয়াদ, পেমেন্টের অবস্থা ও ছাত্র তালিকা
const corporateMemberSchema = new Schema(
  {
    name: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    // ছাত্রটি কীভাবে যোগ হয়েছে: সরাসরি ইমেইল, মোবাইল নম্বর নাকি CSV থেকে
    source: { type: String, enum: ["email", "phone", "csv"], default: "email" },
    addedAt: { type: Date, default: () => new Date() },
  },
  { _id: true },
);

const corporateSchema = new Schema(
  {
    institutionName: { type: String, required: true },
    institutionType: { type: String, default: "" },
    contactName: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    contactEmail: { type: String, default: "" },
    // বিল করা আসন (ন্যূনতম ২০); ছাত্র যোগ করলে seats বাড়ানো হবে
    seats: { type: Number, required: true, min: 20 },
    months: { type: Number, required: true, min: 1 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    subtotal: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    invoiceNo: { type: String, required: true, unique: true },
    paymentStatus: { type: String, enum: ["pending", "paid", "expired"], default: "pending" },
    paidUntil: { type: Date, default: null },
    notes: { type: String, default: "" },
    members: { type: [corporateMemberSchema], default: [] },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "corporate_accounts" },
);

corporateSchema.index({ paymentStatus: 1, deletedAt: 1 });

export type CorporateDoc = InferSchemaType<typeof corporateSchema>;
export const Corporate = model("Corporate", corporateSchema);
