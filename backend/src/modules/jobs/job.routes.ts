// backend/src/modules/jobs/job.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as jobs from "./job.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// পাবলিক রাউটার (mounted at /api/jobs)
export const jobPublicRouter = Router();

jobPublicRouter.get("/jobs", async (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  res.json({ jobs: await jobs.listJobs({ category, status: "published" }) });
});

jobPublicRouter.get("/jobs/:slug", async (req, res) => {
  res.json({ job: await jobs.getJob(param(req, "slug")) });
});

// অ্যাডমিন রাউটার (mounted at /api/admin/jobs, requireAdmin আগে বসানো থাকে)
// ⚠️ mount prefix-এ /jobs আগে থেকেই আছে, তাই internal routes-এ আবার /jobs নেই (current-affairs-এর মতো)
export const jobAdminRouter = Router();

jobAdminRouter.get("/", async (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  res.json({ jobs: await jobs.listJobs({ category }) });
});

jobAdminRouter.post("/", async (req, res) => {
  res.status(201).json({ job: await jobs.createJob(ctxOf(req), req.body) });
});

jobAdminRouter.patch("/:slug", async (req, res) => {
  res.json({ job: await jobs.updateJob(ctxOf(req), param(req, "slug"), req.body) });
});

jobAdminRouter.delete("/:slug", async (req, res) => {
  await jobs.deleteJob(ctxOf(req), param(req, "slug"));
  res.status(204).end();
});
