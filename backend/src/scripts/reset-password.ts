// backend/src/scripts/reset-password.ts
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { connectDb, disconnectDb, getNativeDb } from "../db/connect.js";
import { validatePasswordPolicy } from "../lib/password-policy.js";

// একটি ব্যবহারকারীর পাসওয়ার্ড রিসেট:
//   npx tsx src/scripts/reset-password.ts "khairul1700@gmail.com" "NewPass@123"
// ⚠️ Better Auth-এ credential password `account` কালেকশনে থাকে (providerId: "credential"),
//    user.password নয় — সেখানেই লেখা হচ্ছে।
async function main() {
  const email = process.argv[2]?.toLowerCase();
  const password = process.argv[3];

  if (!email || !password) {
    console.log('ব্যবহার: npx tsx src/scripts/reset-password.ts "email" "নতুনপাসওয়ার্ড"');
    process.exitCode = 1;
    return;
  }

  const policyError = validatePasswordPolicy(password);
  if (policyError) throw new Error(policyError);

  await connectDb();
  const { db } = getNativeDb();
  const users = db.collection("user");
  const accounts = db.collection("account");

  const user = await users.findOne({ email });
  if (!user) {
    console.error(`❌ এই ইমেইলে ব্যবহারকারী পাওয়া যায়নি: ${email}`);
    process.exitCode = 1;
    return;
  }

  const newHash = await hashPassword(password);

  // credential account খুঁজে বদল; না থাকলে নতুন করে তৈরি
  let credential = await accounts.findOne({ accountId: String(user._id), providerId: "credential" });
  if (credential) {
    credential.password = newHash;
    await accounts.updateOne({ _id: credential._id }, { $set: { password: newHash } });
  } else {
    await accounts.insertOne({
      accountId: String(user._id),
      providerId: "credential",
      userId: String(user._id),
      password: newHash,
    });
  }

  // নিশ্চিতকরণ: নতুন হ্যাশ দিয়ে পাসওয়ার্ড মিলছে কিনা
  const ok = await verifyPassword({ hash: newHash, password });
  if (!ok) throw new Error("হ্যাশ যাচাই ব্যর্থ — রিসেট সম্পন্ন হয়নি");
  console.log(`✅ পাসওয়ার্ড রিসেট হয়েছে: ${email} (যাচাই সম্পন্ন)`);
}

main()
  .catch((error) => {
    console.error("❌", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
