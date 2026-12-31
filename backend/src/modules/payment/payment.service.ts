// backend/src/modules/payment/payment.service.ts
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { getNativeDb } from "../../db/connect.js";
import { Errors } from "../../lib/errors.js";
import { activatePremium } from "../premium/premium.service.js";
import { Plan } from "../plans/plan.model.js";
import { PaymentOrder, type PaymentOrderDoc } from "./payment.model.js";
import { createPayment, verifyPayment, type PaymentProvider, availableProviders } from "./payment-provider.js";

// Better Auth-এর নেটিভ user কালেকশন থেকে নাম/ইমেইল (payment_orders-এ userId = user._id)
async function userInfos(userIds: string[]): Promise<Map<string, { name: string | null; email: string | null }>> {
  const map = new Map<string, { name: string | null; email: string | null }>();
  for (const id of userIds) map.set(id, { name: null, email: null });
  const validIds = userIds.filter((id) => mongoose.isValidObjectId(id));
  if (validIds.length === 0) return map;

  const { db } = getNativeDb();
  const users = (await db
    .collection("user")
    .find(
      { _id: { $in: validIds.map((id) => new mongoose.Types.ObjectId(id)) } },
      { projection: { name: 1, email: 1 } },
    )
    .toArray()) as { _id: mongoose.Types.ObjectId; name?: string; email?: string }[];

  for (const user of users) {
    map.set(user._id.toString(), {
      name: user.name ?? null,
      email: user.email ?? null,
    });
  }
  return map;
}

// ফলব্যাক দাম (ডাটাবেজে প্ল্যান না পেলে এই মান ব্যবহার হয়)
export const PLAN_PRICES: Record<string, number> = {
  "1m": 299,
  "3m": 499,
  "6m": 999,
  "12m": 1999,
};

// DB থেকে live দাম নেওয়া; সেখানে না থাকলে ফলব্যাকের দাম
async function resolvePlanPrice(planId: string): Promise<number> {
  const plan = await Plan.findOne({ id: planId, deletedAt: { $exists: false } }).lean();
  if (plan?.price != null) return plan.price;
  return PLAN_PRICES[planId];
}

export type PaymentOrderView = {
  providerOrderId: string;
  planId: string;
  amount: number;
  status: PaymentOrderDoc["status"];
  provider: string;
  createdAt: Date;
  paidAt?: Date | null;
  name?: string | null;
  email?: string | null;
};

// নতুন অর্ডার তৈরি: provider-এর সাথে পেমেন্ট সেশন/লেনদেন বানায়,
// ফ্রন্টএন্ডকে গেটওয়ে চেকআউট URL দেয়। provider না দিলে ব্যবহারিক সবচেয়ে ভালো প্রদাতা
// বা ডেভে mock ব্যবহার হয়।
export async function createOrder(
  userId: string,
  planId: string,
  requestedProvider?: string,
): Promise<PaymentOrderView & { checkoutUrl: string }> {
  const price = await resolvePlanPrice(planId);
  if (!price) throw Errors.badRequest(`অজানা প্ল্যান: ${planId}`);

  const provider: PaymentProvider =
    requestedProvider && availableProviders().some((p) => p.id === requestedProvider)
      ? (requestedProvider as PaymentProvider)
      : "mock";

  const order = await PaymentOrder.create({
    userId,
    planId,
    amount: price,
    provider,
    providerOrderId: randomUUID(),
  });

  let checkoutUrl = order.checkoutUrl;
  if (provider === "mock") {
    checkoutUrl = order.checkoutUrl ?? null;
  } else {
    const payment = await createPayment(provider, {
      amount: price,
      orderId: order.providerOrderId,
      returnUrl: `${process.env.CLIENT_URL ?? "http://localhost:3000"}/checkout/return?order=${order.providerOrderId}`,
    });
    order.providerPaymentId = payment.providerPaymentId;
    order.checkoutUrl = payment.checkoutUrl;
    await order.save();
    checkoutUrl = payment.checkoutUrl;
  }

  return {
    providerOrderId: order.providerOrderId,
    planId: order.planId,
    amount: order.amount,
    status: order.status,
    provider: order.provider,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    checkoutUrl: checkoutUrl ?? "",
  };
}

// পরিশোধ-যাচাই: গেটওয়ে থেকে ফিরে এলে বা webhook পেলে এই ফাংশন ডাকা হয়
export async function verifyAndCompleteOrder(providerOrderId: string): Promise<PaymentOrderView> {
  const order = await PaymentOrder.findOne({ providerOrderId });
  if (!order) throw Errors.missing("অর্ডারটি পাওয়া যায়নি");

  if (order.provider !== "mock") {
    const result = await verifyPayment(order.provider as PaymentProvider, order.providerPaymentId ?? "");
    if (!result.paid) throw Errors.rule("পেমেন্ট এখনও সম্পন্ন হয়নি");
  }

  return completeOrder(providerOrderId);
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
    createdAt: order.createdAt,
    paidAt: order.paidAt,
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
    createdAt: order.createdAt,
    paidAt: order.paidAt,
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
    createdAt: o.createdAt,
    paidAt: o.paidAt,
  }));
}

// অ্যাডমিন: সব অর্ডারের তালিকা (ফিল্টার + সার্চ + পেজিনেশন সহ)
export type AdminOrderFilters = {
  status?: string;
  provider?: string;
  search?: string;      // নাম/ইমেইল/অর্ডার আইডি
  from?: string;        // ISO date string
  to?: string;          // ISO date string
  page?: number;
  limit?: number;
};

export async function listAllOrdersForAdmin(filters: AdminOrderFilters = {}): Promise<{ items: (PaymentOrderView & { userId: string })[] }> {
  const {
    status,
    provider,
    search,
    from,
    to,
    page = 1,
    limit = 50,
  } = filters;

  // MongoDB কুয়েরি বানানো
  const query: Record<string, unknown> = {};

  if (status && status !== "all") {
    query.status = status;
  }

  if (provider && provider !== "all") {
    query.provider = provider;
  }

  // তারিখ ফিল্টার (createdAt-এ)
  if (from || to) {
    query.createdAt = {};
    if (from) (query.createdAt as Record<string, Date>).$gte = new Date(from);
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      (query.createdAt as Record<string, Date>).$lte = toDate;
    }
  }

  const orders = await PaymentOrder.find(query)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  // userIds সংগ্রহ করে userInfos-এ পাঠানো
  const userIds = [...new Set(orders.map((o) => o.userId))];
  const infoMap = await userInfos(userIds);

  const items = orders.map((o) => {
    const info = infoMap.get(o.userId) ?? { name: null, email: null };
    return {
      providerOrderId: o.providerOrderId,
      planId: o.planId,
      amount: o.amount,
      status: o.status,
      provider: o.provider,
      createdAt: o.createdAt,
      paidAt: o.paidAt,
      name: info.name,
      email: info.email,
      userId: o.userId,
    };
  });

  // সার্চ (নাম/ইমেইল/অর্ডার আইডি) —MongoDB-তে regex দিয়ে করা সহজ নয় কারণ join করা লাগবে,
  // তাই এখানে JS-এ ফিল্টার করা হয়েছে (limit 50 হওয়ায় পারফরম্যান্স সমস্যা নেই)
  let filteredItems = items;
  if (search && search.trim()) {
    const term = search.trim().toLowerCase();
    filteredItems = items.filter(
      (it) =>
        it.providerOrderId.toLowerCase().includes(term) ||
        (it.name && it.name.toLowerCase().includes(term)) ||
        (it.email && it.email.toLowerCase().includes(term)),
    );
  }

  return { items: filteredItems };
}