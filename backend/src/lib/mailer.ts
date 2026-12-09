// backend/src/lib/mailer.ts
import { isProduction } from "../config/env.js";

type MailInput = { to: string; subject: string; text: string; link?: string };

// ⚠️ সাময়িক ব্যবস্থা: আসল ইমেইল সেবা (Resend/SendGrid/SMTP) এখনো বসেনি।
// ডেভেলপমেন্টে লিংকটি টার্মিনালে দেখানো হয়; প্রোডাকশনে লিংক লগে ছাপা হয় না (নিরাপত্তার জন্য)।
// পরে শুধু এই ফাংশনের ভেতরে আসল সেবার কল বসালেই হবে।
export async function sendMail(input: MailInput): Promise<void> {
  if (isProduction) {
    console.warn(`⚠️ ইমেইল সেবা সেট করা নেই; "${input.subject}" মেইলটি পাঠানো হয়নি`);
    return;
  }
  console.log("📧 [ডেভ ইমেইল]");
  console.log(`   প্রাপক : ${input.to}`);
  console.log(`   বিষয়  : ${input.subject}`);
  if (input.link) console.log(`   লিংক   : ${input.link}`);
}
