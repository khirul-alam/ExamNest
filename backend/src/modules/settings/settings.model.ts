import { Schema, model, Document } from "mongoose";

export interface IPlatformSettings extends Document {
  email: string;
  phone: string;
  address: string;
  trialDays: number;
  passingMark: number;
  negativeMarking: number;
  corporateMinSeats: number;
}

const platformSettingsSchema = new Schema<IPlatformSettings>({
  email: { type: String, required: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  trialDays: { type: Number, required: true, default: 7 },
  passingMark: { type: Number, required: true, default: 40 },
  negativeMarking: { type: Number, required: true, default: 0.25 },
  corporateMinSeats: { type: Number, required: true, default: 20 },
});

export const PlatformSettings = model<IPlatformSettings>("PlatformSettings", platformSettingsSchema);
