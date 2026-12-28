// backend/src/scripts/seed-plans.ts
// ৪টি মানসম্মত প্রিমিয়াম প্ল্যান (1m/3m/6m/12m) ডাটাবেজে ঢোকাও।
// idempotent: আগে থেকে থাকলে কিছু করে না; না থাকলে তৈরি করে।
// চালানো: npx tsx src/scripts/seed-plans.ts
import { connectDb, disconnectDb } from "../db/connect.js";
import { Plan } from "../modules/plans/plan.model.js";

const plans = [
  { id: "1m", label: "১ মাস", months: 1, price: 299 },
  { id: "3m", label: "৩ মাস", months: 3, price: 499 },
  { id: "6m", label: "৬ মাস", months: 6, price: 999 },
  { id: "12m", label: "১ বছর", months: 12, price: 1999 },
];

async function main() {
  await connectDb();
  for (const p of plans) {
    const exists = await Plan.exists({ id: p.id, deletedAt: { $exists: false } });
    if (exists) {
      console.log(`= আছে: ${p.id} (${p.label}, ৳${p.price})`);
      continue;
    }
    await Plan.create({
      id: p.id,
      label: p.label,
      months: p.months,
      price: p.price,
      version: 1,
      priceHistory: [],
    });
    console.log(`+ তৈরি হলো: ${p.id} (${p.label}, ৳${p.price})`);
  }
  console.log("✅ প্ল্যান seeding শেষ।");
}

main()
  .catch((error) => {
    console.error("❌", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDb();
  });
