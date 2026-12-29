// backend/src/app.ts
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import mongoose from "mongoose";
import { toNodeHandler } from "better-auth/node";
import { env, isProduction } from "./config/env.js";
import { getAuth } from "./lib/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { requireAdmin } from "./middleware/require-role.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { publicContentRouter } from "./modules/content/public.routes.js";
import { settingsAdminRouter } from "./modules/settings/settings.routes.js";
import { plansPublicRouter } from "./modules/plans/plan.routes.js";
import { revisionRouter } from "./modules/revision/revision.routes.js";
import { attemptRouter } from "./modules/attempt/attempt.routes.js";
import { jobPublicRouter } from "./modules/jobs/job.routes.js";
import { currentAffairsPublicRouter } from "./modules/current-affairs/current-affairs.routes.js";
import { modelTestPublicRouter } from "./modules/model-test/model-test.routes.js";
import { previousQuestionPublicRouter } from "./modules/previous-question/previous-question.routes.js";
import { bookmarkRouter } from "./modules/bookmarks/bookmark.routes.js";
import { noteRouter } from "./modules/notes/note.routes.js";
import { leaderboardRouter } from "./modules/leaderboard/leaderboard.routes.js";
import { notificationRouter } from "./modules/notifications/notification.routes.js";
import { premiumRouter } from "./modules/premium/premium.routes.js";
import { paymentRouter } from "./modules/payment/payment.routes.js";

// ডাটাবেজ ও auth চালু হওয়ার পর এটি ডাকতে হবে
export function createApp() {
  const app = express();

  // প্রক্সির (Render, Nginx ইত্যাদি) পেছনে থাকলে আসল IP ও secure কুকির জন্য
  if (isProduction) app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(helmet());
  // ডেভে: ব্রাউজার localhost:3000-ও 127.0.0.1:3000-এ দুটোই চলে — দুটো origin-ই গ্রহণযোগ্য
  const corsOrigins = isProduction
    ? env.CLIENT_URL
    : [env.CLIENT_URL, "http://127.0.0.1:3000"];
  app.use(cors({ origin: corsOrigins, credentials: true }));

  // সাধারণ রেট লিমিট (Better Auth-এর কড়া নিয়ম আলাদা আছে)
  app.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: { code: "RATE_LIMITED", message: "অনেক বেশি অনুরোধ; একটু পরে চেষ্টা করুন" } },
    }),
  );

  // ⚠️ Better Auth হ্যান্ডলার অবশ্যই express.json()-এর আগে; Express 5-এ ওয়াইল্ডকার্ড *splat
  app.all("/api/auth/*splat", toNodeHandler(getAuth()));

  // CSV ইমপোর্টের জন্য বড় বডির সীমা: শুধু লগইন করা অ্যাডমিনের জন্য (আগে যাচাই, তারপর বড় বডি পড়া)।
  // ⚠️ এটি অবশ্যই নিচের সাধারণ express.json()-এর আগে থাকতে হবে।
  app.use("/api/admin/mcqs/import", ...requireAdmin, express.json({ limit: "8mb" }));

  // অন্য সব রুটে JSON বডির সীমা ছোট
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      app: "ExamNest API",
      db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    });
  });

  // পাবলিক কনটেন্ট রাউটস
  app.use("/api/content", publicContentRouter);

  // রিভিশন ও AI অ্যানালিটিক্স রাউটস
  app.use("/api/revision", revisionRouter);

  // পরীক্ষার ফলাফল জমা, তালিকা ও পরিসংখ্যান
  app.use("/api/attempts", attemptRouter);

  // পাবলিক সেটিংস (শুধুমাত্র প্ল্যান দৃশ্যমানতা ফ্ল্যাগ)
  app.use("/api/public/settings", settingsAdminRouter);

  // পাবলিক প্ল্যান দাম (live প্রাইসিং)
  app.use("/api/public/plans", plansPublicRouter);

  // চাকরির বিজ্ঞপ্তি (পাবলিক)
  app.use("/api", jobPublicRouter);

  // কারেন্ট অ্যাফেয়ার্স (পাবলিক)
  app.use("/api/current-affairs", currentAffairsPublicRouter);

  // মডেল টেস্ট (লগইন-প্রোটেক্টেড, শুধু প্রকাশিত)
  app.use("/api/model-tests", modelTestPublicRouter);

  // বিগত প্রশ্ন (লগইন-প্রোটেক্টেড, শুধু প্রকাশিত)
  app.use("/api/previous-questions", previousQuestionPublicRouter);

  // বুকমার্ক (লগইন-প্রোটেক্টেড)
  app.use("/api/bookmarks", bookmarkRouter);

  // পার্সোনাল নোট (লগইন-প্রোটেক্টেড)
  app.use("/api/notes", noteRouter);

  // লিডারবোর্ড (পাবলিক)
  app.use("/api/leaderboard", leaderboardRouter);

  // নোটিফিকেশন (লগইন-প্রোটেক্টেড)
  app.use("/api/notifications", notificationRouter);

  // প্রিমিয়াম মেম্বারশিপ (লগইন-প্রোটেক্টেড; activate শুধু অ্যাডমিন)
  app.use("/api/premium", premiumRouter);

  // পেমেন্ট অর্ডার (লগইন-প্রোটেক্টেড; confirm শুধু অ্যাডমিন)
  app.use("/api/payments", paymentRouter);

  // অ্যাডমিন রাউটস
  app.use("/api/admin", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}