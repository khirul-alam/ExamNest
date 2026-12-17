// backend/src/modules/premium/premium.service.ts
import mongoose from "mongoose";
import { getNativeDb } from "../../db/connect.js";
import { FREE_TRIAL_DAYS, PremiumStatus, planDays } from "./premium.model.js";

export type PremiumStatusView = {
  isPremium: boolean; // trial বা paid, এখন active থাকলে true
  isTrial: boolean; // সক্রিয় থাকলেও paid না হয়ে trial-এ চললে true
  daysLeft: number; // active থাকলে বাকি দিন (পূর্ণ দিনের ন্যূনতম), নয়তো 0
  trialEndsAt: string | null; // ISO; trial না থাকলে null
  paidUntil: string | null; // ISO; paid membership না থাকলে null
};

const DAY_MS = 24 * 60 * 60 * 1000;

// নিবন্ধনের সময়: Better Auth-এর user কালেকশন থেকে আনা হয়
async function getSignupAt(userId: string): Promise<Date> {
  const { db } = getNativeDb();
  const user = (await db
    .collection("user")
    .findOne({ _id: new mongoose.Types.ObjectId(userId) }, { projection: { createdAt: 1 } })) as {
    createdAt?: Date;
  } | null;
  return user?.createdAt ?? new Date();
}

// trial মেয়াদ: নিবন্ধনের পর ৭ দিন
function trialEndsAt(signupAt: Date): Date {
  const end = new Date(signupAt);
  end.setDate(end.getDate() + FREE_TRIAL_DAYS);
  return end;
}

export async function getPremiumStatus(userId: string): Promise<PremiumStatusView> {
  const signupAt = await getSignupAt(userId);
  const trialEnd = trialEndsAt(signupAt);

  const record = await PremiumStatus.findOne({ userId });
  const paidUntil = record?.paidUntil ?? null;

  const now = new Date();
  const activeTrial = now < trialEnd;
  const activePaid = paidUntil !== null && now < paidUntil;

  const end = activePaid ? new Date(paidUntil!) : activeTrial ? trialEnd : now;
  const daysLeft = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS));

  return {
    isPremium: activeTrial || activePaid,
    isTrial: activeTrial && !activePaid,
    daysLeft,
    trialEndsAt: activeTrial ? trialEnd.toISOString() : null,
    paidUntil: activePaid ? paidUntil!.toISOString() : null,
  };
}

// পেমেন্ট সফল হলে (webhook) বা অ্যাডমিনের হাতে: মেয়াদ বাড়ানো
// আগের paidUntil-এর পরে বাকি মেয়াদ থাকলে তার ওপর যোগ হয়, নাহলে এখন থেকে
export async function activatePremium(userId: string, planId: string): Promise<PremiumStatusView> {
  const days = planDays(planId);
  if (!days) throw new Error(`অজানা প্ল্যান: ${planId}`);

  const record = await PremiumStatus.findOne({ userId });
  const base =
    record?.paidUntil && record.paidUntil > new Date() ? record.paidUntil : new Date();
  const paidUntil = new Date(base.getTime() + days * DAY_MS);

  await PremiumStatus.updateOne(
    { userId },
    { $set: { paidUntil, lastCheckedAt: new Date() } },
    { upsert: true },
  );

  return getPremiumStatus(userId);
}
