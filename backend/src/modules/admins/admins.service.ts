// backend/src/modules/admins/admins.service.ts
import { fromNodeHeaders } from "better-auth/node";
import { getAuth } from "../../lib/auth.js";
import { getNativeDb } from "../../db/connect.js";
import { Errors } from "../../lib/errors.js";
import { writeAuditLog } from "../../lib/audit.js";
import { ADMIN_ROLES, ROLES, isRole } from "../../lib/roles.js";
import type { Ctx } from "../content/content.ctx.js";

// better-auth ত্রুটির কোড বের করা
function errorCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

function toAppError(error: unknown, fallback: string): never {
  const code = errorCode(error);
  if (code === "UNAUTHORIZED") throw Errors.unauthorized();
  if (code === "USER_NOT_FOUND" || code === "INVALID_ID" || code === "NO_USER") {
    throw Errors.missing(fallback);
  }
  console.error("❌ Better Auth অ্যাডমিন API ত্রুটি:", error);
  throw Errors.badRequest(fallback);
}

// তালিকার প্রতিটি অ্যাডমিন যা দেখানো হবে
export type AdminRecord = {
  id: string;
  name: string;
  email: string;
  role: string;
  emailVerified: boolean;
  banned: boolean;
  createdAt: string;
};

// ভূমিকা তালিকা: কেবল অ্যাডমিন-ভূমিকার অ্যাকাউন্ট
export async function listAdmins(
  ctx: Ctx,
  options: { search?: string; role?: string } = {},
) {
  const { db } = getNativeDb();
  const users = db.collection("user");
  const query: Record<string, unknown> = { role: { $in: [...ADMIN_ROLES] } };

  const search = options.search?.trim();
  if (search) {
    // ইমেইলে "@" থাকলে ইমেইলে খোঁজা, নাহলে নামে
    const field: "email" | "name" = search.includes("@") ? "email" : "name";
    query[field] = new RegExp(escapeRegex(search), "i");
  }
  if (isRole(options.role)) query.role = options.role;

  const [docs, total] = await Promise.all([
    users.find(query).sort({ role: 1, createdAt: -1 }).limit(200).toArray(),
    users.countDocuments(query),
  ]);

  const admins: AdminRecord[] = docs.map(mapUserDoc);
  return { admins, total };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapUserDoc(doc: Record<string, unknown>): AdminRecord {
  return {
    id: String(doc.id ?? doc._id),
    name: (doc.name as string) ?? "",
    email: (doc.email as string) ?? "",
    role: (doc.role as string) ?? "user",
    emailVerified: Boolean(doc.emailVerified),
    banned: Boolean(doc.banned),
    createdAt: (doc.createdAt instanceof Date ? doc.createdAt : new Date(doc.createdAt as string)).toISOString(),
  };
}

// ভূমিকা বদলানো: নিজে-নিজের ভূমিকা খাটানো যাবে না
export async function setUserRole(
  ctx: Ctx,
  input: { userId: string; role: string },
) {
  if (!isRole(input.role)) throw Errors.badRequest("ভূমিকাটি বৈধ নয়");
  if (input.userId === ctx.actor.id) {
    throw Errors.rule("নিজের ভূমিকা বদলানো যাবে না");
  }
  const headers = fromNodeHeaders(ctx.req.headers);
  try {
    await getAuth().api.setRole({ headers, body: { userId: input.userId, role: input.role } });
  } catch (error) {
    toAppError(error, "ভূমিকা বদলানো যায়নি");
  }
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "admin.role_change",
    entityType: "user",
    entityId: input.userId,
    after: { role: input.role },
  });
  return { userId: input.userId, role: input.role };
}

// লগইনের ইতিহাস: ব্যবহারকারীর সকল সেশন
export type AdminSession = {
  id: string;
  createdAt: string;
  expiresAt: string;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export async function getLoginHistory(
  ctx: Ctx,
  userId: string,
): Promise<{ sessions: AdminSession[] }> {
  const headers = fromNodeHeaders(ctx.req.headers);
  let result;
  try {
    result = await getAuth().api.listUserSessions({
      headers,
      body: { userId },
    });
  } catch (error) {
    toAppError(error, "সেশনের তালিকা আনা যায়নি");
  }
  const sessions: AdminSession[] = (result.sessions ?? []).map((s) => ({
    id: String(s.id),
    createdAt: new Date(s.createdAt).toISOString(),
    expiresAt: new Date(s.expiresAt).toISOString(),
    ipAddress: s.ipAddress ?? null,
    userAgent: s.userAgent ?? null,
  }));
  return { sessions };
}

// একটি নির্দিষ্ট সেশন বাতিল করা (log out)
export async function revokeSession(
  ctx: Ctx,
  input: { userId: string; sessionId: string },
) {
  const headers = fromNodeHeaders(ctx.req.headers);
  try {
    // endpoint শুধু sessionToken নেয় (Better Auth-এ সেশনের id-ই সেটা)
    await getAuth().api.revokeUserSession({
      headers,
      body: { sessionToken: input.sessionId },
    });
  } catch (error) {
    toAppError(error, "সেশন বাতিল করা যায়নি");
  }
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "admin.session_revoke",
    entityType: "user",
    entityId: input.userId,
    after: { sessionId: input.sessionId },
  });
  return { revoked: true, sessionId: input.sessionId };
}

// গুরুত্বপূর্ণ কাজের আগে পাসওয়ার্ড আবার যাচাই
export async function verifyPassword(ctx: Ctx, password: string) {
  if (!password?.trim()) throw Errors.badRequest("পাসওয়ার্ড দিতে হবে");
  const headers = fromNodeHeaders(ctx.req.headers);
  let result;
  try {
    result = await getAuth().api.verifyPassword({ headers, body: { password } });
  } catch (error) {
    toAppError(error, "পাসওয়ার্ড যাচাই করা যায়নি");
  }
  return { valid: Boolean((result as { status?: boolean }).status) };
}

export { ROLES };
