// backend/src/modules/corporate/corporate.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as corporates from "./corporate.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// অ্যাডমিন রাউটার (mounted at /api/admin/corporate, requireAdmin আগে বসানো থাকে)
export const corporateAdminRouter = Router();

corporateAdminRouter.get("/", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  res.json({ items: await corporates.listCorporates({ status, search }) });
});

corporateAdminRouter.get("/:id", async (req, res) => {
  res.json({ item: await corporates.getCorporate(param(req, "id")) });
});

corporateAdminRouter.post("/", async (req, res) => {
  res.status(201).json({ item: await corporates.createCorporate(ctxOf(req), req.body) });
});

corporateAdminRouter.patch("/:id", async (req, res) => {
  res.json({
    item: await corporates.updateCorporate(ctxOf(req), param(req, "id"), req.body),
  });
});

corporateAdminRouter.delete("/:id", async (req, res) => {
  await corporates.deleteCorporate(ctxOf(req), param(req, "id"));
  res.status(204).end();
});

// ইমেইল বা মোবাইল নম্বরে একজন ছাত্র যোগ
corporateAdminRouter.post("/:id/students", async (req, res) => {
  res.status(201).json(await corporates.addStudent(ctxOf(req), param(req, "id"), req.body));
});

// CSV থেকে বাল্ক ছাত্র যোগ (body: { csv })
corporateAdminRouter.post("/:id/students/csv", async (req, res) => {
  const csv = typeof req.body?.csv === "string" ? req.body.csv : "";
  if (!csv.trim()) throw Errors.badRequest("CSV টেক্সট পাওয়া যায়নি");
  res.json(await corporates.addStudentsCsv(ctxOf(req), param(req, "id"), csv));
});
