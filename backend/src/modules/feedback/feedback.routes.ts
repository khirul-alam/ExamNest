// backend/src/modules/feedback/feedback.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as feedback from "./feedback.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// অ্যাডমিন রাউটার (mounted at /api/admin/feedback, requireAdmin আগে বসানো থাকে)
export const feedbackAdminRouter = Router();

// তালিকা: status, kind ফিল্টার ও search
feedbackAdminRouter.get("/", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const kind = typeof req.query.kind === "string" ? req.query.kind : undefined;
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  res.json({ items: await feedback.listFeedback(ctxOf(req), { status, kind, search }) });
});

// অবস্থা বদল: body { status, statusNote? }
feedbackAdminRouter.post("/:id/status", async (req, res) => {
  const body = (req.body ?? {}) as { status?: string; statusNote?: string };
  const item = await feedback.setFeedbackStatus(
    ctxOf(req),
    param(req, "id"),
    String(body.status ?? ""),
    body.statusNote != null ? String(body.statusNote) : undefined,
  );
  res.json({ item });
});
