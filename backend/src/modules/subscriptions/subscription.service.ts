// backend/src/modules/subscriptions/subscription.service.ts
import mongoose from "mongoose";
import { getNativeDb } from "../../db/connect.js";
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { FREE_TRIAL_DAYS, PremiumStatus, planDays } from "../premium/premium.model.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export type SubscriptionStatus = "active" | "expired" | "cancelled";

export type SubscriptionItem = {
  userId: string;
  name: string | null;
  email: string | null;
  status: SubscriptionStatus;
  isTrial: boolean; // active থাকলেও trial-এ চললে true
  daysLeft: number;
  trialEndsAt: string | null;
  paidUntil: string | null;
  cancelledAt: string | null;
};

type RecordLike = {
  userId: string;
  paidUntil?: Date | null;
  cancelledAt?: Date | null;
};

type UserInfo = { name: string | null; email: string | null; createdAt: Date | null };

// Better Auth-এর নেটিভ user কালেকশন থেকে নাম/ইমেইল (premium_status-এ userId = user._id)
async function userInfos(userIds: string[]): Promise<Map<string, UserInfo>> {
  const map = new Map<string, UserInfo>();
  for (const id of userIds) map.set(id, { name: null, email: null, createdAt: null });
  const validIds = userIds.filter((id) => mongoose.isValidObjectId(id));
  if (validIds.length === 0) return map;

  const { db } = getNativeDb();
  const users = (await db
    .collection("user")
    .find(
      { _id: { $in: validIds.map((id) => new mongoose.Types.ObjectId(id)) } },
      { projection: { name: 1, email: 1, createdAt: 1 } },
    )
    .toArray()) as {
    _id: mongoose.Types.ObjectId;
    name?: string;
    email?: string;
    createdAt?: Date;
  }[];

  for (const user of users) {
    map.set(user._id.toString(), {
      name: user.name ?? null,
      email: user.email ?? null,
      createdAt: user.createdAt ?? null,
    });
  }
  return map;
}

// অবস্থা: বাতিল > চলমান (trial বা paid) > মেয়াদোত্তীর্ণ
function buildItem(record: RecordLike, user: UserInfo, now: Date): SubscriptionItem {
  const signupAt = user.createdAt ?? now;
  const trialEnd = new Date(signupAt);
  trialEnd.setDate(trialEnd.getDate() + FREE_TRIAL_DAYS);

  const cancelled = record.cancelledAt != null;
  const activeTrial = !cancelled && now < trialEnd;
  const activePaid = !cancelled && record.paidUntil != null && now < record.paidUntil;
  const status: SubscriptionStatus = cancelled
    ? "cancelled"
    : activeTrial || activePaid
      ? "active"
      : "expired";

  const end = activePaid ? new Date(record.paidUntil!) : activeTrial ? trialEnd : now;

  return {
    userId: record.userId,
    name: user.name,
    email: user.email,
    status,
    isTrial: activeTrial && !activePaid,
    daysLeft: Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS)),
    trialEndsAt: activeTrial ? trialEnd.toISOString() : null,
    paidUntil: record.paidUntil ? record.paidUntil.toISOString() : null,
    cancelledAt: record.cancelledAt ? record.cancelledAt.toISOString() : null,
  };
}

const STATUS_ORDER: Record<SubscriptionStatus, number> = { active: 0, cancelled: 1, expired: 2 };

// সাবস্ক্রাইবার তালিকা: premium_status-এ রেকর্ড থাকা সব ব্যবহারকারী
export async function listSubscriptions(
  _ctx: Ctx,
  options?: { status?: string; search?: string },
) {
  const records = await PremiumStatus.find().lean();
  const users = await userInfos(records.map((r) => r.userId));
  const now = new Date();

  let items = records.map((record) => buildItem(record, users.get(record.userId)!, now));

  if (options?.status && options.status !== "all") {
    items = items.filter((item) => item.status === (options.status as SubscriptionStatus));
  }
  const search = options?.search?.trim();
  if (search) {
    const pattern = new RegExp(
      search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
    items = items.filter(
      (item) => item.name?.match(pattern) || item.email?.match(pattern),
    );
  }
  items.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.daysLeft - a.daysLeft);
  return items;
}

// মেয়াদ বাড়ানো: প্ল্যানের দিন যোগ; বাকি মেয়াদ থাকলে তারপর থেকে, নাহলে এখন থেকে
export async function extendSubscription(
  ctx: Ctx,
  userId: string,
  planId: string,
): Promise<SubscriptionItem> {
  const days = planDays(planId);
  if (!days) throw Errors.badRequest(`অজানা প্ল্যান: ${planId}`);

  const record = await PremiumStatus.findOne({ userId });
  if (!record) throw Errors.missing("এই ব্যবহারকারীর সাবস্ক্রিপশনটি পাওয়া যায়নি");

  const before = {
    paidUntil: record.paidUntil?.toISOString() ?? null,
    cancelledAt: record.cancelledAt?.toISOString() ?? null,
  };
  const base = record.paidUntil && record.paidUntil > new Date() ? record.paidUntil : new Date();
  record.paidUntil = new Date(base.getTime() + days * DAY_MS);
  record.cancelledAt = null;
  record.lastCheckedAt = new Date();
  await record.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "subscription.extend",
    entityType: "subscription",
    entityId: userId,
    before,
    after: { planId, days, paidUntil: record.paidUntil },
  });
  return buildItem(record, (await userInfos([userId])).get(userId)!, new Date());
}

// মেয়াদ বদল: নির্দিষ্ট দিন যোগ, বা সরাসরি নতুন তারিখ ধরা
export type SetValidityInput = { days?: number; paidUntil?: string };

export async function setValidity(
  ctx: Ctx,
  userId: string,
  input: SetValidityInput,
): Promise<SubscriptionItem> {
  const record = await PremiumStatus.findOne({ userId });
  if (!record) throw Errors.missing("এই ব্যবহারকারীর সাবস্ক্রিপশনটি পাওয়া যায়নি");

  if (input.days != null) {
    if (!Number.isInteger(input.days) || input.days < 1) {
      throw Errors.badRequest("দিন সংখ্যা ১ বা তার বেশি পূর্ণসংখ্যা হতে হবে");
    }
  } else if (input.paidUntil != null) {
    const parsed = new Date(input.paidUntil);
    if (Number.isNaN(parsed.getTime())) throw Errors.badRequest("সঠিক তারিখ দিতে হবে");
  } else {
    throw Errors.badRequest("দিন সংখ্যা বা নতুন তারিখ দিতে হবে");
  }

  const before = { paidUntil: record.paidUntil?.toISOString() ?? null };
  if (input.days != null) {
    const now = new Date();
    const base = record.paidUntil && record.paidUntil > now ? record.paidUntil : now;
    record.paidUntil = new Date(base.getTime() + input.days * DAY_MS);
  } else {
    record.paidUntil = new Date(input.paidUntil!);
  }
  record.cancelledAt = null;
  record.lastCheckedAt = new Date();
  await record.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "subscription.update",
    entityType: "subscription",
    entityId: userId,
    before,
    after: { paidUntil: record.paidUntil },
  });
  return buildItem(record, (await userInfos([userId])).get(userId)!, new Date());
}

// বাতিল করা: মেয়াদ থাকাতেও অবস্থা "cancelled" হবে; ফেরাটানা করলে আবার গণনা শুরু
export async function cancelSubscription(ctx: Ctx, userId: string): Promise<SubscriptionItem> {
  const record = await PremiumStatus.findOne({ userId });
  if (!record) throw Errors.missing("এই ব্যবহারকারীর সাবস্ক্রিপশনটি পাওয়া যায়নি");

  const before = { cancelledAt: record.cancelledAt?.toISOString() ?? null };
  record.cancelledAt = new Date();
  record.lastCheckedAt = new Date();
  await record.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "subscription.cancel",
    entityType: "subscription",
    entityId: userId,
    before,
    after: { cancelledAt: record.cancelledAt },
  });
  return buildItem(record, (await userInfos([userId])).get(userId)!, new Date());
}

// ফেরাটানা করা: cancelledAt মুছে দিলে trial/paid অনুযায়ী আগের মতো অবস্থা
export async function restoreSubscription(ctx: Ctx, userId: string): Promise<SubscriptionItem> {
  const record = await PremiumStatus.findOne({ userId });
  if (!record) throw Errors.missing("এই ব্যবহারকারীর সাবস্ক্রিপশনটি পাওয়া যায়নি");

  const before = { cancelledAt: record.cancelledAt?.toISOString() ?? null };
  record.cancelledAt = null;
  record.lastCheckedAt = new Date();
  await record.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "subscription.restore",
    entityType: "subscription",
    entityId: userId,
    before,
    after: { cancelledAt: null },
  });
  return buildItem(record, (await userInfos([userId])).get(userId)!, new Date());
}
