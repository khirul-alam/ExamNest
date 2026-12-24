// backend/src/modules/notices/notices.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as notices from "./notices.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// অ্যাডমিন রাউটার (mounted at /api/admin/notices, requireAdmin আগে বসানো থাকে)
export const noticesAdminRouter = Router();

// তালিকা: type, active ফিল্টার
noticesAdminRouter.get("/", async (req, res) => {
  const type = typeof req.query.type === "string" ? req.query.type : undefined;
  const active = typeof req.query.active === "string" ? req.query.active : undefined;
  res.json({ items: await notices.listNotices({ type, active }) });
});

noticesAdminRouter.get("/:id", async (req, res) => {
  res.json({ item: await notices.getNotice(param(req, "id")) });
});

noticesAdminRouter.post("/", async (req, res) => {
  res.status(201).json({ item: await notices.createNotice(ctxOf(req), req.body) });
});

noticesAdminRouter.patch("/:id", async (req, res) => {
  res.json({
    item: await notices.updateNotice(ctxOf(req), param(req, "id"), req.body),
  });
});

noticesAdminRouter.delete("/:id", async (req, res) => {
  await notices.deleteNotice(ctxOf(req), param(req, "id"));
  res.status(204).end();
});
