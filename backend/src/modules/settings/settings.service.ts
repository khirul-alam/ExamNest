// backend/src/modules/settings/settings.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { PlatformSettings, type IPlatformSettings } from "./settings.model.js";

const DEFAULT_SETTINGS = {
  email: "support@examnest.com",
  phone: "+8801700000000",
  address: "ঢাকা, বাংলাদেশ",
  trialDays: 7,
  passingMark: 40,
  negativeMarking: 0.25,
  corporateMinSeats: 20,
};

export async function getPlatformSettings(): Promise<IPlatformSettings> {
  let settings = await PlatformSettings.findOne();
  if (!settings) {
    settings = await PlatformSettings.create(DEFAULT_SETTINGS);
  }
  return settings;
}

export type SettingsPatch = Partial<{
  email: string;
  phone: string;
  address: string;
  trialDays: number;
  passingMark: number;
  negativeMarking: number;
  corporateMinSeats: number;
}>;

export async function updatePlatformSettings(ctx: Ctx, patch: SettingsPatch) {
  let settings = await PlatformSettings.findOne();
  if (!settings) {
    settings = await PlatformSettings.create(DEFAULT_SETTINGS);
  }

  const before = settings.toObject();

  if (patch.email !== undefined) settings.email = patch.email.trim();
  if (patch.phone !== undefined) settings.phone = patch.phone.trim();
  if (patch.address !== undefined) settings.address = patch.address.trim();
  if (patch.trialDays !== undefined) settings.trialDays = Number(patch.trialDays);
  if (patch.passingMark !== undefined) settings.passingMark = Number(patch.passingMark);
  if (patch.negativeMarking !== undefined) settings.negativeMarking = Number(patch.negativeMarking);
  if (patch.corporateMinSeats !== undefined) settings.corporateMinSeats = Number(patch.corporateMinSeats);

  await settings.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "settings.update",
    entityType: "settings",
    entityId: "platform",
    before: { email: before.email, trialDays: before.trialDays, passingMark: before.passingMark },
    after: { email: settings.email, trialDays: settings.trialDays, passingMark: settings.passingMark, changedFields: Object.keys(patch) },
  });

  return settings.toObject();
}
