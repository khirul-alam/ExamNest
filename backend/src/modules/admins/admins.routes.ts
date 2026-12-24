// backend/src/modules/admins/admins.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as admins from "./admins.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// অ্যাডমিন রাউটার (mounted at /api/admin/admins, requireAdmin আগে বসানো থাকে)
export const adminsAdminRouter = Router();

// অ্যাডমিন তালিকা: ?search= (নাম বা ইমেইল), ?role=
adminsAdminRouter.get("/", async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const role = typeof req.query.role === "string" ? req.query.role : undefined;
  res.json(await admins.listAdmins(ctxOf(req), { search, role }));
});

// ভূমিকা বদলানো: { role } — নিজে-নিজের ভূমিকা খাটানো যাবে না
adminsAdminRouter.post("/:id/set-role", async (req, res) => {
  const ctx = ctxOf(req);
  const role = typeof req.body?.role === "string" ? req.body.role : "";
  res.json({ result: await admins.setUserRole(ctx, { userId: param(req, "id"), role }) });
});

// লগইনের ইতিহাস: ব্যবহারকারীর সকল সেশন
adminsAdminRouter.get("/:id/sessions", async (req, res) => {
  res.json(await admins.getLoginHistory(ctxOf(req), param(req, "id")));
});

// একটি সেশন বাতিল করা (log out)
adminsAdminRouter.post("/:id/sessions/:sessionId/revoke", async (req, res) => {
  const ctx = ctxOf(req);
  res.json({
    result: await admins.revokeSession(ctx, {
      userId: param(req, "id"),
      sessionId: param(req, "sessionId"),
    }),
  });
});

// গুরুত্বপূর্ণ কাজের আগে পাসওয়ার্ড যাচাই: { password }
adminsAdminRouter.post("/verify-password", async (req, res) => {
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  res.json(await admins.verifyPassword(ctxOf(req), password));
});
