import { Schema, model, Document } from "mongoose";

export interface IPlatformSettings extends Document {
  email: string;
  phone: string;
  address: string;
  trialDays: number;
  passingMark: number;
  negativeMarking: number;
  corporateMinSeats: number;
  showFreePlan: boolean;
  showPremiumPlan: boolean;
  showCorporatePlan: boolean;
}

const platformSettingsSchema = new Schema<IPlatformSettings>({
  email: { type: String, required: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  trialDays: { type: Number, required: true, default: 7 },
  passingMark: { type: Number, required: true, default: 40 },
  negativeMarking: { type: Number, required: true, default: 0.25 },
  corporateMinSeats: { type: Number, required: true, default: 20 },
  showFreePlan: { type: Boolean, required: true, default: true },
  showPremiumPlan: { type: Boolean, required: true, default: true },
  showCorporatePlan: { type: Boolean, required: true, default: true },
});

export const PlatformSettings = model<IPlatformSettings>("PlatformSettings", platformSettingsSchema);
