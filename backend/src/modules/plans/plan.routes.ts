// backend/src/modules/plans/plan.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as plans from "./plan.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// অ্যাডমিন রাউটার (mounted at /api/admin/plans, requireAdmin আগে বসানো থাকে)
export const plansAdminRouter = Router();

// কুপনের রাউটগুলো আগে বসানো হবে — /:id আগে থাকলে /coupons তার ভেতর ঢুকে যাবে
plansAdminRouter.get("/coupons", async (req, res) => {
  const active = typeof req.query.active === "string" ? req.query.active : undefined;
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  res.json({ items: await plans.listCoupons({ active, search }) });
});

plansAdminRouter.post("/coupons", async (req, res) => {
  res.status(201).json({ item: await plans.createCoupon(ctxOf(req), req.body) });
});

plansAdminRouter.patch("/coupons/:id", async (req, res) => {
  res.json({
    item: await plans.updateCoupon(ctxOf(req), param(req, "id"), req.body),
  });
});

plansAdminRouter.delete("/coupons/:id", async (req, res) => {
  await plans.deleteCoupon(ctxOf(req), param(req, "id"));
  res.status(204).end();
});

// ---- প্ল্যান ----

plansAdminRouter.get("/", async (_req, res) => {
  res.json({ items: await plans.listPlans() });
});

plansAdminRouter.get("/:id", async (req, res) => {
  res.json({ item: await plans.getPlan(param(req, "id")) });
});

plansAdminRouter.post("/", async (req, res) => {
  res.status(201).json({ item: await plans.createPlan(ctxOf(req), req.body) });
});

plansAdminRouter.patch("/:id", async (req, res) => {
  res.json({
    item: await plans.updatePlan(ctxOf(req), param(req, "id"), req.body),
  });
});

plansAdminRouter.delete("/:id", async (req, res) => {
  await plans.deletePlan(ctxOf(req), param(req, "id"));
  res.status(204).end();
});

// দামের পরিবর্তনের ইতিহাস (কে, কখন, আগের ও নতুন মূল্য)
plansAdminRouter.get("/:id/price-history", async (req, res) => {
  const item = await plans.getPlan(param(req, "id"));
  res.json({
    items: [...item.priceHistory].reverse(),
  });
});

// ---- পাবলিক রোটার (mounted at /api/public/plans, auth লাগে না) ----
// ইউজার সাইডের প্রাইসিং পেজের জন্য সক্রিয় প্ল্যানের live দাম
export const plansPublicRouter = Router();

plansPublicRouter.get("/", async (_req, res) => {
  const items = await plans.listPlans();
  res.json({
    items: items.map((p) => ({ id: p.id, label: p.label, months: p.months, price: p.price })),
  });
});
