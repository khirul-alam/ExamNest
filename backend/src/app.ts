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
import { adminRouter } from "./modules/admin/admin.routes.js";

// ডাটাবেজ ও auth চালু হওয়ার পর এটি ডাকতে হবে
export function createApp() {
  const app = express();

  // প্রক্সির (Render, Nginx ইত্যাদি) পেছনে থাকলে আসল IP ও secure কুকির জন্য
  if (isProduction) app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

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

  // JSON বডির সীমা (CSV ইমপোর্টের জন্য আলাদা বড় সীমা পরে সেই রুটে বসবে)
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      app: "ExamNest API",
      db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    });
  });

  app.use("/api/admin", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
