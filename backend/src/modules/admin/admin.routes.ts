// backend/src/modules/admin/admin.routes.ts
import { Router } from "express";
import { requireAdmin } from "../../middleware/require-role.js";
import { contentRouter } from "../content/content.routes.js";
import { mcqRouter } from "../content/mcq.routes.js";
import { snapshotRouter } from "../content/snapshot.routes.js";
import { jobAdminRouter } from "../jobs/job.routes.js";
import { currentAffairsAdminRouter } from "../current-affairs/current-affairs.routes.js";
import { modelTestAdminRouter } from "../model-test/model-test.routes.js";
import { previousQuestionAdminRouter } from "../previous-question/previous-question.routes.js";
import { userAdminRouter } from "../users/user.routes.js";
import { corporateAdminRouter } from "../corporate/corporate.routes.js";
import { plansAdminRouter } from "../plans/plan.routes.js";
import { subscriptionAdminRouter } from "../subscriptions/subscription.routes.js";
import { paymentAdminRouter } from "../payment/payment-admin.routes.js";
import { feedbackAdminRouter } from "../feedback/feedback.routes.js";
import { reportsAdminRouter } from "../reports/reports.routes.js";
import { noticesAdminRouter } from "../notices/notices.routes.js";
import { adminsAdminRouter } from "../admins/admins.routes.js";
import { auditLogAdminRouter } from "../audit/audit-log.routes.js";
import { recycleBinAdminRouter } from "../recycle/recycle.routes.js";
import { settingsAdminRouter } from "../settings/settings.routes.js";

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

// চাকরির বিজ্ঞপ্তি CRUD (/api/admin/jobs ...)
adminRouter.use("/jobs", jobAdminRouter);

// কারেন্ট অ্যাফেয়ার্স CRUD (/api/admin/current-affairs ...)
adminRouter.use("/current-affairs", currentAffairsAdminRouter);

// মডেল টেস্ট CRUD (/api/admin/model-tests ...)
adminRouter.use("/model-tests", modelTestAdminRouter);

// বিগত প্রশ্ন CRUD (/api/admin/previous-questions ...)
adminRouter.use("/previous-questions", previousQuestionAdminRouter);

// ব্যবহারকারী তালিকা, বিস্তারিত, ব্লক/আন-ব্লক ও রিসেট লিংক (/api/admin/users ...)
adminRouter.use("/users", userAdminRouter);

// কর্পোরেট অ্যাকাউন্ট CRUD, ছাত্র যোগ (ইমেইল/মোবাইল/CSV) (/api/admin/corporate ...)
adminRouter.use("/corporate", corporateAdminRouter);

// প্ল্যান ও দাম CRUD, দামের ইতিহাস, কুপন/ছাড় (/api/admin/plans, /api/admin/plans/coupons ...)
adminRouter.use("/plans", plansAdminRouter);

// সাবস্ক্রিপশন তালিকা, অবস্থা ফিল্টার, মেয়াদ বাড়ানো/বদল, বাতিল/ফেরাটানা (/api/admin/subscriptions ...)
adminRouter.use("/subscriptions", subscriptionAdminRouter);

// পেমেন্ট ওয়াইজম: অর্ডার তালিকা, ফিল্টার, পরিশোধিত করা (/api/admin/payments ...)
adminRouter.use("/payments", paymentAdminRouter);

// রিপোর্ট ও মতামত: শিক্ষার্থীদের ভুল রিপোর্ট/মতামতের তালিকা ও অবস্থা (/api/admin/feedback ...)
adminRouter.use("/feedback", feedbackAdminRouter);

// রিপোর্ট: সারাংশ, বিষয়/পরীক্ষা/পেমেন্ট/প্রতিষ্ঠানের পরিসংখ্যান (/api/admin/reports ...)
adminRouter.use("/reports", reportsAdminRouter);

// ঘোষণা: স্ক্রলিং নোটিশ, ব্যানার ও বিজ্ঞাপনের CRUD (/api/admin/notices ...)
adminRouter.use("/notices", noticesAdminRouter);

// অ্যাডমিন ও অনুমতি: ভূমিকা বদল, লগইনের ইতিহাস, সেশন বাতিল (/api/admin/admins ...)
adminRouter.use("/admins", adminsAdminRouter);

// অডিট লগ: কে কখন কী বদলেছেন, আগের ও নতুন মানসহ (/api/admin/audit-logs ...)
adminRouter.use("/audit-logs", auditLogAdminRouter);

// রিসাইকেল বিন: মুছে ফেলা টপিক ও MCQ-র তালিকা, পুনরুদ্ধার ও স্থায়ী মুছে ফেলা (/api/admin/recycle-bin ...)
adminRouter.use("/recycle-bin", recycleBinAdminRouter);

// সেটিংস: প্ল্যাটফর্মের সাধারণ তথ্য ও নিয়মের সেটিংস (/api/admin/settings ...)
adminRouter.use("/settings", settingsAdminRouter);