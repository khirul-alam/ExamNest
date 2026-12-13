// backend/src/modules/admin/admin.routes.ts
import { Router } from "express";
import { requireAdmin } from "../../middleware/require-role.js";
import { contentRouter } from "../content/content.routes.js";
import { mcqRouter } from "../content/mcq.routes.js";
import { snapshotRouter } from "../content/snapshot.routes.js";

export const adminRouter = Router();

// এই রাউটারের সব পথে অ্যাডমিন যাচাই বাধ্যতামূলক
adminRouter.use(requireAdmin);

// বর্তমান অ্যাডমিনের তথ্য; ফ্রন্টএন্ড এটি দিয়ে অ্যাডমিন গেট চালায়
adminRouter.get("/me", (req, res) => {
  const user = req.sessionUser!;
  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

// অ্যাডমিন প্যানেলের পুরো কনটেন্ট একবারে (GET /api/admin/content)
adminRouter.use(snapshotRouter);

// বিষয়, অধ্যায়, টপিক ও সংযোগের API (/api/admin/subjects, /chapters, /topics ...)
adminRouter.use(contentRouter);

// MCQ ভান্ডার, ডুপ্লিকেট শনাক্তকরণ ও CSV ইমপোর্টের API (/api/admin/mcqs ...)
adminRouter.use(mcqRouter);