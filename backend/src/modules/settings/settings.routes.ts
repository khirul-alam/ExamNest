// backend/src/modules/settings/settings.routes.ts
import { Router, type Request } from "express";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import * as settingsService from "./settings.service.js";

function ctxOf(req: Request): Ctx {
  if (!req.sessionUser) throw Errors.unauthorized();
  return { actor: req.sessionUser, req };
}

export const settingsAdminRouter = Router();

// পাবলিক সেটিংস — শুধুমাত্র প্ল্যান দৃশ্যমানতা ফ্ল্যাগ পাবলিক পেজের জন্য
settingsAdminRouter.get("/public", async (_req, res) => {
  const settings = await settingsService.getPlatformSettings();
  res.json({
    showFreePlan: settings.showFreePlan,
    showPremiumPlan: settings.showPremiumPlan,
    showCorporatePlan: settings.showCorporatePlan,
  });
});

settingsAdminRouter.get("/", async (req, res) => {
  const settings = await settingsService.getPlatformSettings();
  res.json(settings);
});

settingsAdminRouter.put("/", async (req, res) => {
  const updated = await settingsService.updatePlatformSettings(ctxOf(req), req.body);
  res.json(updated);
});
