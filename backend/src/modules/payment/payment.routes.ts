// backend/src/modules/payment/payment.routes.ts
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { requireAdmin } from "../../middleware/require-role.js";
import { requireSession } from "../../middleware/require-session.js";
import {
  cancelOrder,
  completeOrder,
  createOrder,
  listAllOrders,
  listUserOrders,
  mockConfirm,
} from "./payment.service.js";

// এই রাউটার /api/payments-এ বসবে
export const paymentRouter = Router();

// নিজের অর্ডারের তালিকা
paymentRouter.get("/orders", requireSession, async (req: Request, res: Response) => {
  res.json(await listUserOrders(req.sessionUser!.id));
});

// নতুন অর্ডার তৈরি (লগইন-প্রোটেক্টেড)
const createOrderBody = z.object({
  planId: z.enum(["1m", "3m", "6m", "12m"]),
});

paymentRouter.post("/orders", requireSession, async (req: Request, res: Response) => {
  const { planId } = createOrderBody.parse(req.body);
  const order = await createOrder(req.sessionUser!.id, planId);
  res.status(201).json(order);
});

// mock provider: পেমেন্ট কনফার্ম (ডেভলপমেন্টের জন্য; প্রোডে SSLCommerz/bKash webhook-এর মাধ্যমে)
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

// অ্যাডমিন: সব অর্ডারের তালিকা
paymentRouter.get("/orders/all", ...requireAdmin, async (_req: Request, res: Response) => {
  res.json(await listAllOrders());
});

// অ্যাডমিন: হাতে অর্ডার কনফার্ম (ডেমো; webhook না আসলে)
paymentRouter.post(
  "/orders/:providerOrderId/confirm",
  ...requireAdmin,
  async (req: Request, res: Response) => {
    const order = await completeOrder(String(req.params.providerOrderId));
    res.json(order);
  },
);
