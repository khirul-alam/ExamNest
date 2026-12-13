// backend/src/modules/content/snapshot.routes.ts
import { Router } from "express";
import { getContentSnapshot } from "./content-snapshot.service.js";

// এই রাউটার /api/admin-এর ভেতরে বসে; অ্যাডমিন যাচাই বাইরে (admin.routes.ts) করা আছে।
export const snapshotRouter = Router();

// অ্যাডমিন প্যানেল খুললে একবারে পুরো কনটেন্ট (বিষয়, অধ্যায়, টপিক, সংযোগ, MCQ, ইতিহাস)
snapshotRouter.get("/content", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await getContentSnapshot());
});