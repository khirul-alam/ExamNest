// backend/src/lib/audit.ts
import type { Request } from "express";
import { AuditLog } from "../modules/audit/audit-log.model.js";
import type { SessionUser } from "../middleware/require-session.js";

type AuditInput = {
  actor: SessionUser;
  action: string;
  entityType: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  req?: Request;
};

// প্রতিটি অ্যাডমিন পরিবর্তনের পর এটি ডাকতে হবে।
// লগ লেখা ব্যর্থ হলেও মূল কাজ থামে না, তবে ত্রুটিটি সার্ভার লগে দেখা যায়।
export async function writeAuditLog(input: AuditInput): Promise<void> {
  try {
    await AuditLog.create({
      actorId: input.actor.id,
      actorEmail: input.actor.email,
      actorRole: input.actor.role,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      before: input.before,
      after: input.after,
      ip: input.req?.ip,
      userAgent: input.req?.get("user-agent") ?? undefined,
    });
  } catch (error) {
    console.error("❌ Audit Log লেখা যায়নি:", error);
  }
}
