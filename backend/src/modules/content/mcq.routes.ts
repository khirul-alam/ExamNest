// backend/src/modules/content/mcq.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import { toCsvWithBom } from "../../lib/csv.js";
import type { Ctx } from "./content.ctx.js";
import * as importer from "./mcq-import.js";
import * as schemas from "./mcq.schemas.js";
import * as mcqs from "./mcq.service.js";

// এই রাউটার /api/admin-এর ভেতরে বসে; অ্যাডমিন যাচাই বাইরে (admin.routes.ts) করা আছে।
// ⚠️ নির্দিষ্ট পথ (/duplicates, /check, /bulk-*, /import/*) অবশ্যই /:id-এর আগে থাকতে হবে।
export const mcqRouter = Router();

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// ---- তালিকা, ডুপ্লিকেট ----
mcqRouter.get("/mcqs", async (req, res) => {
  const query = schemas.listMcqsQuery.parse(req.query);
  res.json(await mcqs.listMcqs(query));
});

mcqRouter.get("/mcqs/duplicates", async (_req, res) => {
  res.json({ groups: await mcqs.listDuplicateGroups() });
});

mcqRouter.post("/mcqs/check", async (req, res) => {
  const body = schemas.checkDuplicateBody.parse(req.body);
  res.json({ matches: await mcqs.checkDuplicates(body, body.selfId) });
});

// ---- একসাথে কাজ ----
mcqRouter.post("/mcqs/bulk-status", async (req, res) => {
  const body = schemas.bulkStatusBody.parse(req.body);
  res.json(await mcqs.bulkSetMcqStatus(ctxOf(req), body.ids, body.status));
});

mcqRouter.post("/mcqs/bulk-add-topic", async (req, res) => {
  const body = schemas.bulkTopicBody.parse(req.body);
  res.json(await mcqs.bulkAddTopic(ctxOf(req), body.ids, body.topicSlug));
});

// ---- CSV ইমপোর্ট ----
mcqRouter.get("/mcqs/import/columns", (_req, res) => {
  res.json({ columns: importer.columnDocs });
});

mcqRouter.get("/mcqs/import/sample", async (_req, res) => {
  const rows = await importer.buildSampleRows();
  res
    .type("text/csv; charset=utf-8")
    .set("Content-Disposition", 'attachment; filename="mcq-sample.csv"')
    .send(toCsvWithBom(rows));
});

// ড্রাই-রান: কিছুই সংরক্ষণ হয় না, শুধু প্রতিটি সারির অবস্থা জানায়
mcqRouter.post("/mcqs/import/preview", async (req, res) => {
  const body = schemas.importBody.parse(req.body);
  const report = await importer.analyzeCsv(body.csv, body.defaultStatus);
  if (!report.ok) throw Errors.rule(report.message);

  const issueRows = importer.buildIssueRows(report);
  res.json({
    header: report.header,
    delimiter: report.delimiter,
    fileWarnings: report.fileWarnings,
    counts: report.counts,
    rows: report.rows,
    // ভুল ও ডুপ্লিকেট সারির CSV (ঠিক করে আবার আপলোডের জন্য); কিছু না থাকলে ফাঁকা
    issuesCsv: issueRows.length > 1 ? toCsvWithBom(issueRows) : "",
  });
});

// নিশ্চিত করে যোগ: সার্ভার নিজে আবার যাচাই করে শুধু বৈধ নতুন সারিগুলো যোগ করে
mcqRouter.post("/mcqs/import/commit", async (req, res) => {
  const body = schemas.importBody.parse(req.body);
  const result = await importer.commitImport(ctxOf(req), body.csv, body.defaultStatus);
  const { issueRows, ...rest } = result;
  res.status(201).json({ ...rest, issuesCsv: issueRows.length > 1 ? toCsvWithBom(issueRows) : "" });
});

// ---- একটি MCQ ----
mcqRouter.post("/mcqs", async (req, res) => {
  const body = schemas.mcqInputBody.parse(req.body);
  res.status(201).json(await mcqs.createMcq(ctxOf(req), body));
});

mcqRouter.get("/mcqs/:id", async (req, res) => {
  res.json({ mcq: await mcqs.getMcq(param(req, "id")) });
});

mcqRouter.patch("/mcqs/:id", async (req, res) => {
  const body = schemas.mcqInputBody.parse(req.body);
  res.json(await mcqs.updateMcq(ctxOf(req), param(req, "id"), body));
});

mcqRouter.post("/mcqs/:id/status", async (req, res) => {
  const body = schemas.mcqStatusBody.parse(req.body);
  res.json({ mcq: await mcqs.setMcqStatus(ctxOf(req), param(req, "id"), body.status) });
});

mcqRouter.delete("/mcqs/:id", async (req, res) => {
  await mcqs.deleteMcq(ctxOf(req), param(req, "id"));
  res.status(204).end();
});