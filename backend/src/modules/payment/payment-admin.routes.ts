// backend/src/modules/payment/payment-admin.routes.ts
import { Router } from "express";
import { requireAdmin } from "../../middleware/require-role.js";
import { listAllOrdersForAdmin, completeOrder } from "./payment.service.js";

const paymentAdminRouter = Router();

paymentAdminRouter.use(...requireAdmin);

paymentAdminRouter.get("/", async (req, res) => {
  try {
    const filters: { status?: string; provider?: string; search?: string; from?: string; to?: string; page?: number; limit?: number } = {};

    if (req.query.status) filters.status = String(req.query.status);
    if (req.query.provider) filters.provider = String(req.query.provider);
    if (req.query.search) filters.search = String(req.query.search);
    if (req.query.from) filters.from = String(req.query.from);
    if (req.query.to) filters.to = String(req.query.to);
    if (req.query.page) filters.page = Number(req.query.page);
    if (req.query.limit) filters.limit = Number(req.query.limit);

    const result = await listAllOrdersForAdmin(filters);
    res.json(result);
  } catch (err) {
    console.error("Admin payment orders error:", err);
    res.status(500).json({ ok: false, status: 500, code: "INTERNAL_ERROR", message: "অভ্যাবহার তালিকা দেখতে সমস্যা হয়েছে" });
  }
});

paymentAdminRouter.post("/orders/:providerOrderId/confirm", async (req, res) => {
  try {
    const { providerOrderId } = req.params;
    const result = await completeOrder(providerOrderId);
    res.json({ ok: true, data: result });
  } catch (err) {
    console.error("Admin confirm payment error:", err);
    res.status(500).json({ ok: false, status: 500, code: "INTERNAL_ERROR", message: "অর্ডার পরিশোধ করতে সমস্যা হয়েছে" });
  }
});

export { paymentAdminRouter };
