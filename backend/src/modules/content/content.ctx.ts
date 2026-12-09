// backend/src/modules/content/content.ctx.ts
import type { Request } from "express";
import type { SessionUser } from "../../middleware/require-session.js";

// প্রতিটি সার্ভিস ফাংশনে কে কাজটি করছে (Audit Log-এর জন্য)
export type Ctx = { actor: SessionUser; req: Request };

// ক্রম (order) বদলের সহায়ক: তালিকায় index-এর আইটেম dir দিকে সরালে নতুন ক্রম কী হবে
// ফেরত দেয় [{ id, order }] (১, ২, ৩...); সরানো সম্ভব না হলে null
export function computeMove<T extends { _id: unknown }>(
  list: T[],
  index: number,
  dir: -1 | 1,
): { id: T["_id"]; order: number }[] | null {
  const target = index + dir;
  if (index < 0 || target < 0 || target >= list.length) return null;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy.map((item, i) => ({ id: item._id, order: i + 1 }));
}