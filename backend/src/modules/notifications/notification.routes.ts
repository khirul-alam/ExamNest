// backend/src/modules/notifications/notification.routes.ts
import { Router } from "express";
import { z } from "zod";
import { requireSession } from "../../middleware/require-session.js";
import * as notifications from "./notification.service.js";
import { Errors } from "../../lib/errors.js";

export const notificationRouter = Router();

notificationRouter.use(requireSession);

const typeSchema = z.enum(["announcement", "job", "exam", "premium", "system"]);

// GET /api/notifications?unreadOnly=true&limit=50
notificationRouter.get("/", async (req, res) => {
  const userId = req.sessionUser!.id;
  const unreadOnly = req.query.unreadOnly === "true";
  const limitRaw = typeof req.query.limit === "string" ? parseInt(req.query.limit, 10) : 50;
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 200) : 50;

  const data = await notifications.listNotifications(userId, { unreadOnly, limit });
  res.json({ notifications: data });
});

// GET /api/notifications/unread-count
notificationRouter.get("/unread-count", async (req, res) => {
  const userId = req.sessionUser!.id;
  const count = await notifications.unreadCount(userId);
  res.json({ count });
});

// PATCH /api/notifications/:id/read
notificationRouter.patch("/:id/read", async (req, res) => {
  const userId = req.sessionUser!.id;
  const ok = await notifications.markRead(userId, req.params.id);
  if (!ok) throw Errors.missing("নোটিফিকেশনটি পাওয়া যায়নি");
  res.json({ ok: true });
});

// POST /api/notifications/read-all
notificationRouter.post("/read-all", async (req, res) => {
  const userId = req.sessionUser!.id;
  const count = await notifications.markAllRead(userId);
  res.json({ count });
});