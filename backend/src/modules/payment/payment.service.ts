// backend/src/modules/payment/payment.service.ts
import { randomUUID } from "node:crypto";
import { Errors } from "../../lib/errors.js";
import { activatePremium } from "../premium/premium.service.js";
import { PaymentOrder, type PaymentOrderDoc } from "./payment.model.js";

// প্ল্যানের id-র সাথে দাম (taka); ফ্রন্টএন্ডের lib/pricing.ts-এর premiumPlans-এর সাথে মিল
export const PLAN_PRICES: Record<string, number> = {
  "1m": 299,
  "3m": 499,
  "6m": 999,
  "12m": 1999,
};

export type PaymentOrderView = {
  providerOrderId: string;
  planId: string;
  amount: number;
  status: PaymentOrderDoc["status"];
  provider: string;
};

// নতুন অর্ডার তৈরি: providerOrderId জেনারেট করে DB-তে pending হিসেবে জমা
export async function createOrder(userId: string, planId: string): Promise<PaymentOrderView> {
  const price = PLAN_PRICES[planId];
  if (!price) throw Errors.badRequest(`অজানা প্ল্যান: ${planId}`);

  const order = await PaymentOrder.create({
    userId,
    planId,
    amount: price,
    providerOrderId: randomUUID(),
  });

  return {
    providerOrderId: order.providerOrderId,
    planId: order.planId,
    amount: order.amount,
    status: order.status,
    provider: order.provider,
  };
}

// mock provider: সরাসরি paid করে ফেরত দেয় (ডেমো/ডেভলপমেন্টের জন্য)
export async function mockConfirm(providerOrderId: string): Promise<PaymentOrderView> {
  return completeOrder(providerOrderId);
}

// provider-এর webhook/verify এখানে পৌঁছাবে: order paid করে premium activate
export async function completeOrder(providerOrderId: string): Promise<PaymentOrderView> {
  const order = await PaymentOrder.findOne({ providerOrderId });
  if (!order) throw Errors.missing("অর্ডারটি পাওয়া যায়নি");
  if (order.status === "paid") throw Errors.rule("এই অর্ডার আগেই পরিশোধিত");

  order.status = "paid";
  order.paidAt = new Date();
  await order.save();

  await activatePremium(order.userId, order.planId);

  return {
    providerOrderId: order.providerOrderId,
    planId: order.planId,
    amount: order.amount,
    status: order.status,
    provider: order.provider,
  };
}

// বাতিল: user বাতিল করলে
export async function cancelOrder(providerOrderId: string): Promise<PaymentOrderView> {
  const order = await PaymentOrder.findOne({ providerOrderId });
  if (!order) throw Errors.missing("অর্ডারটি পাওয়া যায়নি");
  if (order.status === "paid") throw Errors.rule("পরিশোধিত অর্ডার বাতিল করা যাবে না");

  order.status = "cancelled";
  await order.save();

  return {
    providerOrderId: order.providerOrderId,
    planId: order.planId,
    amount: order.amount,
    status: order.status,
    provider: order.provider,
  };
}

// userId-র সব অর্ডার (লগইন করা user-র নিজের তালিকা)
export async function listUserOrders(userId: string): Promise<PaymentOrderView[]> {
  const orders = await PaymentOrder.find({ userId }).sort({ createdAt: -1 }).limit(50);
  return orders.map((o) => ({
    providerOrderId: o.providerOrderId,
    planId: o.planId,
    amount: o.amount,
    status: o.status,
    provider: o.provider,
  }));
}

// অ্যাডমিন: সব অর্ডারের তালিকা
export async function listAllOrders(): Promise<(PaymentOrderView & { userId: string })[]> {
  const orders = await PaymentOrder.find().sort({ createdAt: -1 }).limit(100);
  return orders.map((o) => ({
    providerOrderId: o.providerOrderId,
    planId: o.planId,
    amount: o.amount,
    status: o.status,
    provider: o.provider,
    userId: o.userId,
  }));
}
