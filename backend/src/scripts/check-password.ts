// backend/src/scripts/check-password.ts
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { connectDb, disconnectDb, getNativeDb } from "../db/connect.js";

async function main() {
  const email = process.argv[2]?.toLowerCase();
  const password = process.argv[3];
  if (!email || !password) {
    console.log('ব্যবহার: npx tsx src/scripts/check-password.ts "email" "পাসওয়ার্ড"');
    return;
  }
  await connectDb();
  const { db } = getNativeDb();
  const user = await db.collection("user").findOne({ email });
  if (!user) {
    console.error("❌ এই ইমেইলে ব্যবহারকারী নেই");
    process.exitCode = 1;
    return;
  }
  console.log("সংরক্ষিত password ঘরের মান:", JSON.stringify(user.password)?.slice(0, 40), "...");
  const match = user.password ? await verifyPassword({ hash: user.password, password }) : false;
  console.log("verifyPassword(সংরক্ষিত, ইনপুট) =", match);

  // তুলনার জন্য নতুন করে hash করে দেখা যাচ্ছে
  const fresh = await hashPassword(password);
  console.log("নতুন hash:", JSON.stringify(fresh)?.slice(0, 40));
  console.log("verifyPassword(নতুন hash, ইনপুট) =", await verifyPassword({ hash: fresh, password }));
}

main()
  .catch((e) => {
    console.error("❌", e.message);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
