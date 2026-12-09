// backend/src/scripts/create-super-admin.ts
import { env } from "../config/env.js";
import { connectDb, disconnectDb, getNativeDb } from "../db/connect.js";
import { initAuth } from "../lib/auth.js";
import { validatePasswordPolicy } from "../lib/password-policy.js";

// প্রথম Super Admin তৈরি: npm run create-super-admin
// .env-এ SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD (ও ইচ্ছামতো SUPER_ADMIN_NAME) দিতে হবে।
// কাজ শেষে .env থেকে SUPER_ADMIN_PASSWORD মুছে ফেলুন।
async function main() {
  const email = env.SUPER_ADMIN_EMAIL?.toLowerCase();
  const password = env.SUPER_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error(".env-এ SUPER_ADMIN_EMAIL ও SUPER_ADMIN_PASSWORD দিন");
  }
  const policyError = validatePasswordPolicy(password);
  if (policyError) throw new Error(policyError);

  await connectDb();
  const auth = initAuth();
  const { db } = getNativeDb();
  const users = db.collection("user");

  // একই ইমেইলে আগে থেকে ব্যবহারকারী থাকলে শুধু ভূমিকা Super Admin করা হয়
  const existing = await users.findOne({ email });
  if (existing) {
    await users.updateOne({ email }, { $set: { role: "super_admin", emailVerified: true } });
    console.log(`✅ ${email} এখন Super Admin (আগের অ্যাকাউন্টের ভূমিকা বদলানো হয়েছে)`);
    return;
  }

  // নতুন অ্যাকাউন্ট: Better Auth দিয়ে তৈরি, যাতে পাসওয়ার্ড হ্যাশ সঠিক নিয়মে হয়
  await auth.api.signUpEmail({
    body: { email, password, name: env.SUPER_ADMIN_NAME },
  });
  // role ঘরে ব্যবহারকারী নিজে বসাতে পারে না, তাই সরাসরি ডাটাবেজে বসানো হচ্ছে
  await users.updateOne({ email }, { $set: { role: "super_admin", emailVerified: true } });
  console.log(`✅ Super Admin তৈরি হয়েছে: ${email}`);
}

main()
  .catch((error) => {
    console.error("❌", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
