// backend/src/modules/users/user.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as users from "./user.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// অ্যাডমিন রাউটার (mounted at /api/admin/users, requireAdmin আগে বসানো থাকে)
export const userAdminRouter = Router();

// তালিকা: ?search= (নাম বা ইমেইল), ?page=, ?pageSize=
userAdminRouter.get("/", async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const page = typeof req.query.page === "string" ? Number(req.query.page) : undefined;
  const pageSize =
    typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined;
  const result = await users.listUsers(ctxOf(req), { search, page, pageSize });
  res.json(result);
});

// বিস্তারিত: প্রোফাইল, সাবস্ক্রিপশন, পরীক্ষার ইতিহাস, সংগ্রহ
userAdminRouter.get("/:id", async (req, res) => {
  res.json({ user: await users.getUserDetail(ctxOf(req), param(req, "id")) });
});

// ব্লক করা: { banReason? } — sign-in আটকে যায়
userAdminRouter.post("/:id/block", async (req, res) => {
  const reason = typeof req.body?.banReason === "string" ? req.body.banReason : undefined;
  res.json({ user: await users.blockUser(ctxOf(req), param(req, "id"), reason) });
});

// আন-ব্লক করা: sign-in আবার খোলে
userAdminRouter.post("/:id/unblock", async (req, res) => {
  res.json({ user: await users.unblockUser(ctxOf(req), param(req, "id")) });
});

// পাসওয়ার্ড রিসেট লিংক পাঠানো: { email? } — না দিলে উক্ত ব্যবহারকারীর নিজের ইমেইলে যায়
userAdminRouter.post("/:id/reset-password", async (req, res) => {
  const id = param(req, "id");
  const ctx = ctxOf(req);
  const email =
    typeof req.body?.email === "string" && req.body.email.trim()
      ? req.body.email
      : (await users.getUserDetail(ctx, id)).email;
  res.json({ sent: await users.sendPasswordReset(ctx, email) });
});
