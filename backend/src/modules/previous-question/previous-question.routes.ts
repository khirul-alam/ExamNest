// backend/src/modules/previous-question/previous-question.routes.ts
import { Router, type Request } from "express";
import { requireSession } from "../../middleware/require-session.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as previousQuestions from "./previous-question.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// পাবলিক রাউটার (mounted at /api/previous-questions): শুধু প্রকাশিত পরীক্ষা
export const previousQuestionPublicRouter = Router();

previousQuestionPublicRouter.use(requireSession);

previousQuestionPublicRouter.get("/", async (req, res) => {
  const organization =
    typeof req.query.organization === "string" ? req.query.organization : undefined;
  res.json({ items: await previousQuestions.listPreviousQuestions({ status: "published", organization }) });
});

previousQuestionPublicRouter.get("/:slug", async (req, res) => {
  res.json({ item: await previousQuestions.getPreviousQuestion(param(req, "slug")) });
});

// অ্যাডমিন রাউটার (mounted at /api/admin/previous-questions, requireAdmin আগে বসানো থাকে)
export const previousQuestionAdminRouter = Router();

previousQuestionAdminRouter.get("/", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const organization =
    typeof req.query.organization === "string" ? req.query.organization : undefined;
  res.json({
    items: await previousQuestions.listPreviousQuestions({ status, organization }),
  });
});

previousQuestionAdminRouter.post("/", async (req, res) => {
  res.status(201).json({ item: await previousQuestions.createPreviousQuestion(ctxOf(req), req.body) });
});

previousQuestionAdminRouter.patch("/:slug", async (req, res) => {
  res.json({
    item: await previousQuestions.updatePreviousQuestion(ctxOf(req), param(req, "slug"), req.body),
  });
});

previousQuestionAdminRouter.delete("/:slug", async (req, res) => {
  await previousQuestions.deletePreviousQuestion(ctxOf(req), param(req, "slug"));
  res.status(204).end();
});
