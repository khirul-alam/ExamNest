// backend/src/modules/payment/payment.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

export const PAYMENT_STATUSES = ["pending", "paid", "failed", "cancelled"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

// প্রতিটি পেমেন্ট অর্ডারের রেকর্ড; paid হলে premium.service.activatePremium ডাকা হয়
const paymentOrderSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    planId: { type: String, required: true }, // "1m" | "3m" | "6m" | "12m"
    amount: { type: Number, required: true }, // taka
    provider: { type: String, default: "mock" }, // "mock" | "bkash" | "nagad"
    providerPaymentId: { type: String, default: null }, // গেটওয়ের রেফারেন্স
    checkoutUrl: { type: String, default: null }, // পেমেন্ট URL
    providerOrderId: { type: String, required: true, unique: true },
    status: { type: String, enum: PAYMENT_STATUSES, default: "pending" },
    paidAt: { type: Date, default: null },
  },
  { collection: "payment_orders", timestamps: true },
);

export type PaymentOrderDoc = InferSchemaType<typeof paymentOrderSchema> & { status: PaymentStatus };
export const PaymentOrder = model("PaymentOrder", paymentOrderSchema);
