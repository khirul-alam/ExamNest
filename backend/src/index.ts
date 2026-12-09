// backend/src/index.ts
import { env } from "./config/env.js";
import { connectDb, disconnectDb } from "./db/connect.js";
import { initAuth } from "./lib/auth.js";
import { createApp } from "./app.js";

async function start() {
  // ১) আগে ডাটাবেজ, ২) তারপর auth, ৩) তারপর সার্ভার
  await connectDb();
  initAuth();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 ExamNest API চলছে: http://localhost:${env.PORT}`);
  });

  // সুন্দরভাবে বন্ধ করা (graceful shutdown)
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n${signal} পাওয়া গেছে; সার্ভার বন্ধ হচ্ছে...`);
    server.close(async () => {
      await disconnectDb();
      console.log("✅ নিরাপদে বন্ধ হয়েছে");
      process.exit(0);
    });
    // ১০ সেকেন্ডে না থামলে জোর করে বন্ধ
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((error) => {
  console.error("❌ সার্ভার চালু করা যায়নি:", error);
  process.exit(1);
});
