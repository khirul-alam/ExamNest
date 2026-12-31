// backend/src/config/env.ts
import "dotenv/config";
import { z } from "zod";

// .env ফাইলের সব মান এখানে একবারই যাচাই হয়; ভুল থাকলে সার্ভার চালুই হবে না
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),

  // ফ্রন্টএন্ডের ঠিকানা (CORS ও Better Auth-এর trusted origin)
  CLIENT_URL: z.url().default("http://localhost:3000"),
  // ব্যাকএন্ডের নিজের ঠিকানা (Better Auth baseURL)
  SERVER_URL: z.url().default("http://localhost:5000"),

  MONGODB_URI: z.string().min(1, "MONGODB_URI দেওয়া হয়নি"),

  // সেশন ও টোকেন সই করার গোপন চাবি (ন্যূনতম ৩২ অক্ষর)
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET কমপক্ষে ৩২ অক্ষরের হতে হবে"),

  // প্রোডাকশনে ফ্রন্টএন্ড ও ব্যাকএন্ড সাবডোমেইনে থাকলে কুকির ডোমেইন (যেমন .examnest.com)
  COOKIE_DOMAIN: z.string().optional(),

  // প্রথম Super Admin তৈরির স্ক্রিপ্টের জন্য (শুধু স্ক্রিপ্ট চালানোর সময় লাগে)
  SUPER_ADMIN_EMAIL: z.email().optional(),
  SUPER_ADMIN_PASSWORD: z.string().optional(),
  SUPER_ADMIN_NAME: z.string().default("Super Admin"),

  // Google OAuth (social login)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // bKash (sandbox/production)
  BKASH_BASE_URL: z.string().optional(),
  BKASH_APP_KEY: z.string().optional(),
  BKASH_APP_SECRET: z.string().optional(),
  BKASH_USERNAME: z.string().optional(),
  BKASH_PASSWORD: z.string().optional(),

  // Nagad (sandbox/production)
  NAGAD_BASE_URL: z.string().optional(),
  NAGAD_MERCHANT_ID: z.string().optional(),
  NAGAD_MERCHANT_PRIVATE_KEY: z.string().optional(),
  NAGAD_MERCHANT_PUBLIC_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ .env ফাইলে সমস্যা আছে:");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
