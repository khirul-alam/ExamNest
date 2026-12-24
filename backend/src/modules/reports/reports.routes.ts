// backend/src/modules/reports/reports.routes.ts
// অ্যাডমিন রিপোর্ট রাউট: GET /api/admin/reports — সারাংশ + বিষয়/পরীক্ষা/পেমেন্ট/প্রতিষ্ঠানের তালিকা
import { Router } from "express";
import { AppError } from "../../lib/errors.js";
import { getReports } from "./reports.service.js";

export const reportsAdminRouter = Router();

// সব অ্যাডমিন রাউটে requireAdmin আগেই লাগানো আছে (admin.routes.ts-এ)
reportsAdminRouter.get("/", (req, res) => {
  const filters = {
    from: typeof req.query.from === "string" ? req.query.from : undefined,
    to: typeof req.query.to === "string" ? req.query.to : undefined,
    subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
    exam: typeof req.query.exam === "string" ? req.query.exam : undefined,
    institution: typeof req.query.institution === "string" ? req.query.institution : undefined,
  };
  getReports(filters)
    .then((data) => res.json(data))
    .catch((err: unknown) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
        return;
      }
      console.error("রিপোর্ট আনাতে সমস্যা:", err);
      res.status(500).json({
        ok: false,
        status: 500,
        code: "INTERNAL_ERROR",
        message: "রিপোর্ট আনাতে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
      });
    });
});

export default reportsAdminRouter;
