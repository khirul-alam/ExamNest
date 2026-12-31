// backend/src/modules/payment/payment.routes.ts
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { requireSession } from "../../middleware/require-session.js";
import {
  cancelOrder,
  completeOrder,
  createOrder,
  listUserOrders,
  mockConfirm,
  verifyAndCompleteOrder,
} from "./payment.service.js";
import { availableProviders } from "./payment-provider.js";

// এই রাউটার /api/payments-এ বসবে
export const paymentRouter = Router();

// নিজের অর্ডারের তালিকা
paymentRouter.get("/orders", requireSession, async (req: Request, res: Response) => {
  res.json(await listUserOrders(req.sessionUser!.id));
});

// নতুন অর্ডার তৈরি (লগইন-প্রোটেক্টেড)
const createOrderBody = z.object({
  planId: z.enum(["1m", "3m", "6m", "12m"]),
  provider: z.enum(["mock", "bkash", "nagad"]).optional(),
});

paymentRouter.post("/orders", requireSession, async (req: Request, res: Response) => {
  const { planId, provider } = createOrderBody.parse(req.body);
  const order = await createOrder(req.sessionUser!.id, planId, provider);
  res.status(201).json(order);
});

// গেটওয়ে তালিকা (ফ্রন্টএন্ডে বাটন দেখানোর জন্য)
paymentRouter.get("/providers", async (_req: Request, res: Response) => {
  res.json(availableProviders());
});

// গেটওয়ে থেকে ফিরে এসে যাচাই + complete (ব্যবহারকারী রিডাইরেক্টে)
paymentRouter.post(
  "/orders/:providerOrderId/verify",
  requireSession,
  async (req: Request, res: Response) => {
    const order = await verifyAndCompleteOrder(String(req.params.providerOrderId));
    res.json(order);
  },
);

// mock provider: পেমেন্ট কনফার্ম (ডেভলপমেন্টের জন্য; প্রোডে webhook-এর মাধ্যমে)
paymentRouter.post(
  "/orders/:providerOrderId/confirm-mock",
  requireSession,
  async (req: Request, res: Response) => {
    const order = await mockConfirm(String(req.params.providerOrderId));
    res.json(order);
  },
);

// অর্ডার বাতিল
paymentRouter.post("/orders/:providerOrderId/cancel", requireSession, async (req: Request, res: Response) => {
  const order = await cancelOrder(String(req.params.providerOrderId));
  res.json(order);
});

// অ্যাডমিন: হাতে অর্ডার কনফার্ম (ডেমো; webhook না আসলে)
// নোট: অ্যাডমিন তালিকা এখন /api/admin/payments-এ পাওয়া যায় (payment-admin.routes.ts)
