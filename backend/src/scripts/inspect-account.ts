// backend/src/scripts/inspect-account.ts
import { connectDb, disconnectDb, getNativeDb } from "../db/connect.js";

async function main() {
  const email = process.argv[2]?.toLowerCase();
  if (!email) {
    console.log('ব্যবহার: npx tsx src/scripts/inspect-account.ts "email"');
    return;
  }
  await connectDb();
  const { db } = getNativeDb();

  const user = await db.collection("user").findOne({ email }, { projection: { _id: 1, email: 1, name: 1, role: 1, emailVerified: 1, password: 1 } });
  console.log("=== user কালেকশন ===");
  console.log(JSON.stringify(user, null, 2));

  if (!user) {
    console.error("❌ user নেই");
    return;
  }

  const accounts = await db.collection("account").find({ accountId: String(user._id) }).toArray();
  console.log(`\n=== account কালেকশন (accountId=${user._id}) ===`);
  for (const a of accounts) {
    console.log(JSON.stringify({ ...a, password: a.password ? a.password.slice(0, 20) + "..." : "(ফাঁকা)" }, null, 2));
  }
}

main()
  .catch((e) => {
    console.error("❌", e.message);
    process.exitCode = 1;
  })
  .finally(disconnectDb);
