// backend/src/modules/recycle/recycle.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as recycle from "./recycle.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

// অ্যাডমিন রাউটার (mounted at /api/admin/recycle-bin, requireAdmin আগে বসানো থাকে)
export const recycleBinAdminRouter = Router();

// মুছে ফেলা টপিক ও MCQ-র তালিকা: ?kind=, ?page=, ?pageSize=
recycleBinAdminRouter.get("/", async (req, res) => {
  const q = req.query;
  const kind =
    typeof q.kind === "string" &&
    (q.kind === "all" || q.kind === "topic" || q.kind === "mcq" || q.kind === "subject" || q.kind === "chapter")
      ? q.kind
      : undefined;
  const result = await recycle.listDeleted(ctxOf(req), {
    kind,
    page: typeof q.page === "string" ? Number(q.page) : undefined,
    pageSize: typeof q.pageSize === "string" ? Number(q.pageSize) : undefined,
  });
  res.json(result);
});

// পুনরুদ্ধার: POST /api/admin/recycle-bin/:kind/:id/restore
recycleBinAdminRouter.post("/:kind/:id/restore", async (req, res) => {
  const kind = req.params.kind;
  if (
    kind !== "topic" &&
    kind !== "mcq" &&
    kind !== "subject" &&
    kind !== "chapter"
  )
    throw Errors.badRequest("অস্বীকার্য প্রকার");
  const id = req.params.id;
  await recycle.restoreKind(ctxOf(req), kind, id);
  res.json({ ok: true });
});

// স্থায়ীভাবে মুছা: POST /api/admin/recycle-bin/:kind/:id/purge
recycleBinAdminRouter.post("/:kind/:id/purge", async (req, res) => {
  const kind = req.params.kind;
  if (
    kind !== "topic" &&
    kind !== "mcq" &&
    kind !== "subject" &&
    kind !== "chapter"
  )
    throw Errors.badRequest("অস্বীকার্য প্রকার");
  const id = req.params.id;
  await recycle.purgeKind(ctxOf(req), kind, id);
  res.json({ ok: true });
});
