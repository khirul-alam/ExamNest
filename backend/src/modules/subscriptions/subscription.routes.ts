// backend/src/modules/subscriptions/subscription.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as subs from "./subscription.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// অ্যাডমিন রাউটার (mounted at /api/admin/subscriptions, requireAdmin আগে বসানো থাকে)
export const subscriptionAdminRouter = Router();

// তালিকা: status = all | active | expired | cancelled; search = নাম/ইমেইল
subscriptionAdminRouter.get("/", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  res.json({ items: await subs.listSubscriptions(ctxOf(req), { status, search }) });
});

// মেয়াদ বাড়ানো: প্ল্যান (planId = 1m|3m|6m|12m) বা কাস্টম দিন (days)
subscriptionAdminRouter.post("/:userId/extend", async (req, res) => {
  const body = req.body ?? {};
  if (body.planId != null) {
    res.json({ item: await subs.extendSubscription(ctxOf(req), param(req, "userId"), String(body.planId)) });
  } else {
    res.json({ item: await subs.setValidity(ctxOf(req), param(req, "userId"), { days: body.days }) });
  }
});

// মেয়াদ বদল: days (যোগ) বা paidUntil (সরাসরি তারিখ)
subscriptionAdminRouter.post("/:userId/validity", async (req, res) => {
  res.json({
    item: await subs.setValidity(ctxOf(req), param(req, "userId"), req.body ?? {}),
  });
});

// বাতিল করা
subscriptionAdminRouter.post("/:userId/cancel", async (req, res) => {
  res.json({ item: await subs.cancelSubscription(ctxOf(req), param(req, "userId")) });
});

// ফেরাটানা করা
subscriptionAdminRouter.post("/:userId/restore", async (req, res) => {
  res.json({ item: await subs.restoreSubscription(ctxOf(req), param(req, "userId")) });
});
