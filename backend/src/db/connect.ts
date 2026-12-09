// backend/src/db/connect.ts
import mongoose from "mongoose";
import { env } from "../config/env.js";

// ডাটাবেজ সংযোগ; সফল হলে mongoose-এর নিচের native client Better Auth-ও ব্যবহার করবে
export async function connectDb(): Promise<void> {
  mongoose.set("strictQuery", true);
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10_000,
  });
  console.log("✅ MongoDB কানেক্টেড");
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}

// Better Auth-এর adapter-এর জন্য native Db ও client
export function getNativeDb() {
  const client = mongoose.connection.getClient();
  return { db: client.db(), client };
}
