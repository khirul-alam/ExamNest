// backend/src/modules/current-affairs/current-affairs.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as currentAffairs from "./current-affairs.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// পাবলিক রাউটার (mounted at /api/current-affairs)
export const currentAffairsPublicRouter = Router();

currentAffairsPublicRouter.get("/", async (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  res.json({ items: await currentAffairs.listCurrentAffairs({ category, status: "published" }) });
});

currentAffairsPublicRouter.get("/:slug", async (req, res) => {
  res.json({ item: await currentAffairs.getCurrentAffairsItem(param(req, "slug")) });
});

// অ্যাডমিন রাউটার (mounted at /api/admin/current-affairs, requireAdmin আগে বসানো থাকে)
export const currentAffairsAdminRouter = Router();

currentAffairsAdminRouter.get("/", async (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  res.json({ items: await currentAffairs.listCurrentAffairs({ category }) });
});

currentAffairsAdminRouter.post("/", async (req, res) => {
  res.status(201).json({ item: await currentAffairs.createCurrentAffairs(ctxOf(req), req.body) });
});

currentAffairsAdminRouter.patch("/:slug", async (req, res) => {
  res.json({
    item: await currentAffairs.updateCurrentAffairs(ctxOf(req), param(req, "slug"), req.body),
  });
});

currentAffairsAdminRouter.delete("/:slug", async (req, res) => {
  await currentAffairs.deleteCurrentAffairs(ctxOf(req), param(req, "slug"));
  res.status(204).end();
});
