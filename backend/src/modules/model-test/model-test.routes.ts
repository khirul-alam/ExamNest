// backend/src/modules/model-test/model-test.routes.ts
import { Router, type Request } from "express";
import { requireSession } from "../../middleware/require-session.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as modelTests from "./model-test.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// পাবলিক রাউটার (mounted at /api/model-tests): শুধু প্রকাশিত টেস্ট
export const modelTestPublicRouter = Router();

modelTestPublicRouter.use(requireSession);

modelTestPublicRouter.get("/", async (req, res) => {
  res.json({ items: await modelTests.listModelTests({ status: "published" }) });
});

modelTestPublicRouter.get("/:slug", async (req, res) => {
  res.json({ item: await modelTests.getModelTest(param(req, "slug")) });
});

// অ্যাডমিন রাউটার (mounted at /api/admin/model-tests, requireAdmin আগে বসানো থাকে)
export const modelTestAdminRouter = Router();

modelTestAdminRouter.get("/", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  res.json({ items: await modelTests.listModelTests({ status }) });
});

modelTestAdminRouter.post("/", async (req, res) => {
  res.status(201).json({ item: await modelTests.createModelTest(ctxOf(req), req.body) });
});

modelTestAdminRouter.patch("/:slug", async (req, res) => {
  res.json({
    item: await modelTests.updateModelTest(ctxOf(req), param(req, "slug"), req.body),
  });
});

modelTestAdminRouter.delete("/:slug", async (req, res) => {
  await modelTests.deleteModelTest(ctxOf(req), param(req, "slug"));
  res.status(204).end();
});
