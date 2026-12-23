// backend/src/modules/plans/plan.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { Coupon } from "./coupon.model.js";
import { Plan } from "./plan.model.js";

// ---- প্ল্যান CRUD ----

export type PlanInput = {
  id: string;
  label: string;
  months: number;
  price: number;
};

export async function listPlans() {
  return Plan.find({ deletedAt: { $exists: false } })
    .sort({ months: 1 })
    .lean();
}

export async function getPlan(id: string) {
  const item = await Plan.findOne({ id, deletedAt: { $exists: false } }).lean();
  if (!item) throw Errors.missing("প্ল্যানটি পাওয়া যায়নি");
  return item;
}

export async function createPlan(ctx: Ctx, input: PlanInput) {
  if (!input.id?.trim()) throw Errors.badRequest("প্ল্যান আইডি দিতে হবে (যেমন 1m)");
  if (!input.label?.trim()) throw Errors.badRequest("প্ল্যানের নাম দিতে হবে");
  if (!Number.isInteger(input.months) || input.months < 1) {
    throw Errors.badRequest("মেয়াদ কমপক্ষে ১ মাস হতে হবে");
  }
  if (typeof input.price !== "number" || input.price < 0) {
    throw Errors.badRequest("সঠিক মূল্য দিতে হবে");
  }
  const exists = await Plan.exists({ id: input.id.trim(), deletedAt: { $exists: false } });
  if (exists) throw Errors.rule("এই আইডিওয়ালা প্ল্যান আগে থেকেই আছে");

  const created = await Plan.create({
    id: input.id.trim(),
    label: input.label.trim(),
    months: input.months,
    price: input.price,
    version: 1,
    priceHistory: [],
  });
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "plan.create",
    entityType: "plan",
    entityId: created.id,
    after: { label: created.label, months: created.months, price: created.price },
  });
  return created.toObject();
}

export type PlanUpdateInput = {
  label?: string;
  months?: number;
  price?: number;
};

// দাম বদলালে নতুন সংস্করণ: version ১ নম্বর বেড়ে, priceHistory-তে পুরনো ও নতুন দাম জমে।
// আগে থেকে চালু সাবস্ক্রিপশন activatedAt-সময়কার দামেই থাকে — এখানকার পাল্টে তার প্রভাব পড়ে না।
export async function updatePlan(ctx: Ctx, planId: string, input: PlanUpdateInput) {
  const item = await Plan.findOne({ id: planId, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("প্ল্যানটি পাওয়া যায়নি");

  if (input.label !== undefined) item.label = input.label.trim() || item.label;
  if (input.months !== undefined) {
    if (!Number.isInteger(input.months) || input.months < 1) {
      throw Errors.badRequest("মেয়াদ কমপক্ষে ১ মাস হতে হবে");
    }
    item.months = input.months;
  }
  let priceChanged = false;
  if (input.price !== undefined) {
    if (typeof input.price !== "number" || input.price < 0) {
      throw Errors.badRequest("সঠিক মূল্য দিতে হবে");
    }
    if (input.price !== item.price) {
      item.priceHistory.push({
        fromPrice: item.price,
        toPrice: input.price,
        changedBy: ctx.actor.name || ctx.actor.email,
        changedAt: new Date(),
      });
      item.price = input.price;
      item.version += 1;
      priceChanged = true;
    }
  }

  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: priceChanged ? "plan.price_change" : "plan.update",
    entityType: "plan",
    entityId: item.id,
    before: priceChanged ? { price: item.priceHistory[item.priceHistory.length - 1].fromPrice } : undefined,
    after: { label: item.label, months: item.months, price: item.price, version: item.version },
  });
  return item.toObject();
}

export async function deletePlan(ctx: Ctx, planId: string) {
  const item = await Plan.findOne({ id: planId, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("প্ল্যানটি পাওয়া যায়নি");
  item.deletedAt = new Date();
  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "plan.delete",
    entityType: "plan",
    entityId: item.id,
    before: { label: item.label, price: item.price },
  });
}

// ---- কুপন CRUD ----

export type CouponInput = {
  code: string;
  planId?: string;
  type?: "percentage" | "amount";
  value: number;
  maxUses?: number;
  expiresAt?: string | null;
  notes?: string;
};

export async function listCoupons(filter?: { active?: string; search?: string }) {
  const query: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (filter?.active === "expired") query.expiresAt = { $lt: new Date() };
  else if (filter?.active === "active") query.$or = [{ expiresAt: null }, { expiresAt: { $gte: new Date() } }];
  if (filter?.search?.trim()) {
    query.code = new RegExp(filter.search.trim(), "i");
  }
  return Coupon.find(query).sort({ createdAt: -1 }).lean();
}

export async function getCoupon(id: string) {
  const item = await Coupon.findOne({ _id: id, deletedAt: { $exists: false } }).lean();
  if (!item) throw Errors.missing("কুপনটি পাওয়া যায়নি");
  return item;
}

function validateCoupon(input: CouponInput) {
  if (!input.code?.trim()) throw Errors.badRequest("কুপন কোড দিতে হবে");
  const type = input.type ?? "percentage";
  if (typeof input.value !== "number" || input.value < 0) {
    throw Errors.badRequest("সঠিক ছাড়ের পরিমাণ দিতে হবে");
  }
  if (type === "percentage" && (input.value < 1 || input.value > 100)) {
    throw Errors.badRequest("প্রতিশত ছাড় ১–১০০-এর মধ্যে হতে হবে");
  }
}

export async function createCoupon(ctx: Ctx, input: CouponInput) {
  validateCoupon(input);
  const code = input.code.trim().toUpperCase();
  const exists = await Coupon.exists({ code, deletedAt: { $exists: false } });
  if (exists) throw Errors.rule("এই কোডওয়ালা কুপন আগে থেকেই আছে");

  const created = await Coupon.create({
    code,
    planId: input.planId?.trim() ?? "",
    type: input.type ?? "percentage",
    value: input.value,
    maxUses: input.maxUses ?? 0,
    useCount: 0,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    notes: input.notes?.trim() ?? "",
  });
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "coupon.create",
    entityType: "coupon",
    entityId: String(created._id),
    after: { code: created.code, type: created.type, value: created.value },
  });
  return created.toObject();
}

export type CouponUpdateInput = Omit<CouponInput, "code">;

export async function updateCoupon(ctx: Ctx, id: string, input: CouponUpdateInput) {
  const item = await Coupon.findOne({ _id: id, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("কুপনটি পাওয়া যায়নি");

  if (input.planId !== undefined) item.planId = input.planId.trim();
  if (input.type !== undefined) item.type = input.type;
  if (input.value !== undefined) {
    validateCoupon({ code: item.code, type: item.type, value: input.value });
    item.value = input.value;
  }
  if (input.maxUses !== undefined) {
    if (!Number.isInteger(input.maxUses) || input.maxUses < 0) {
      throw Errors.badRequest("সর্বোচ্চ ব্যবহার ০ বা তার বেশি পূর্ণসংখ্যা হতে হবে");
    }
    item.maxUses = input.maxUses;
  }
  if (input.expiresAt !== undefined) item.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  if (input.notes !== undefined) item.notes = input.notes.trim();

  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "coupon.update",
    entityType: "coupon",
    entityId: id,
    after: { code: item.code, type: item.type, value: item.value, planId: item.planId },
  });
  return item.toObject();
}

export async function deleteCoupon(ctx: Ctx, id: string) {
  const item = await Coupon.findOne({ _id: id, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("কুপনটি পাওয়া যায়নি");
  item.deletedAt = new Date();
  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "coupon.delete",
    entityType: "coupon",
    entityId: id,
    before: { code: item.code },
  });
}
