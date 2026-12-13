// backend/src/modules/content/mcq.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import { toCsvWithBom } from "../../lib/csv.js";
import type { Ctx } from "./content.ctx.js";
import * as importer from "./mcq-import.js";
import * as schemas from "./mcq.schemas.js";
import * as mcqs from "./mcq.service.js";

export const mcqRouter = Router();

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

// ... (পূর্বের রুটগুলো একই থাকবে)

// রেজাল্ট সেভ করার রুট (নতুন)
mcqRouter.post("/mcqs/submit-result", async (req, res) => {
  const { topicSlug, score, total } = req.body;
  // এখানে ডাটাবেজে রেজাল্ট সেভ করার লজিক (সিম্পল ডেমো)
  console.log(`User result: ${score}/${total} for ${topicSlug}`);
  res.status(201).json({ message: "ফলাফল সংরক্ষিত হয়েছে" });
});

// ---- তালিকা, ডুপ্লিকেট ----
mcqRouter.get("/mcqs", async (req, res) => {
  const query = schemas.listMcqsQuery.parse(req.query);
  res.json(await mcqs.listMcqs(query));
});

// (বাকি অংশ একই থাকবে)
// ...