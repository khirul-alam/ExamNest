// backend/src/modules/audit/audit-log.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as auditLog from "./audit-log.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

// অ্যাডমিন রাউটার (mounted at /api/admin/audit-logs, requireAdmin আগে বসানো থাকে)
export const auditLogAdminRouter = Router();

// লগের তালিকা: ?action=, ?entityType=, ?search=, ?from=, ?to=, ?page=, ?pageSize=
auditLogAdminRouter.get("/", async (req, res) => {
  const q = req.query;
  const result = await auditLog.listAuditLogs(ctxOf(req), {
    action: typeof q.action === "string" ? q.action : undefined,
    entityType: typeof q.entityType === "string" ? q.entityType : undefined,
    search: typeof q.search === "string" ? q.search : undefined,
    from: typeof q.from === "string" ? q.from : undefined,
    to: typeof q.to === "string" ? q.to : undefined,
    page: typeof q.page === "string" ? Number(q.page) : undefined,
    pageSize: typeof q.pageSize === "string" ? Number(q.pageSize) : undefined,
  });
  res.json(result);
});
