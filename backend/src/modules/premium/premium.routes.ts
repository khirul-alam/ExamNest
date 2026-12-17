// backend/src/modules/premium/premium.routes.ts
import { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "../../middleware/require-role.js";
import { requireSession } from "../../middleware/require-session.js";
import { activatePremium, getPremiumStatus } from "./premium.service.js";

// এই রাউটার /api/premium-এ বসবে
export const premiumRouter = Router();

// নিজের প্রিমিয়াম স্ট্যাটাস (trial/paid, বাকি দিন)
premiumRouter.get("/status", requireSession, async (req, res) => {
  res.json(await getPremiumStatus(req.sessionUser!.id));
});

// অ্যাডমিন হাতে premium চালু করা (ডেমো; পেমেন্ট গেটওয়ে না বসা পর্যন্ত)
// ভুল প্ল্যান id-তে service throw করবে — Express 5 এরর হ্যান্ডলারে পৌঁছাবে
premiumRouter.post(
  "/activate",
  ...requireAdmin,
  async (req, res) => {
    const body = z
      .object({ userId: z.string().min(1), planId: z.enum(["1m", "3m", "6m", "12m"]) })
      .parse(req.body);
    res.status(201).json(await activatePremium(body.userId, body.planId));
  },
);
