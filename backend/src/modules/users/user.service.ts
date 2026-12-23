// backend/src/modules/users/user.service.ts
import { fromNodeHeaders } from "better-auth/node";
import { getAuth } from "../../lib/auth.js";
import { Errors } from "../../lib/errors.js";
import { writeAuditLog } from "../../lib/audit.js";
import type { Ctx } from "../content/content.ctx.js";
import { getPremiumStatus, type PremiumStatusView } from "../premium/premium.service.js";
import { UserExamAttempt } from "../attempt/attempt.model.js";
import { Bookmark } from "../bookmarks/bookmark.model.js";

// Better Auth-এর ত্রুটির কোড
function errorCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

// Better Auth-এর ত্রুটিকে অ্যাপের ত্রুটিতে বদলানো
function toAppError(error: unknown, fallback: string): never {
  const code = errorCode(error);
  if (code === "YOU_CANNOT_BAN_YOURSELF") {
    throw Errors.rule("নিজেকে ব্লক করা যাবে না");
  }
  if (code === "UNAUTHORIZED") {
    throw Errors.unauthorized();
  }
  if (code === "USER_NOT_FOUND" || code === "INVALID_ID" || code === "NO_USER") {
    throw Errors.missing(fallback);
  }
  console.error("❌ Better Auth অ্যাডমিন API ত্রুটি:", error);
  throw Errors.badRequest(fallback);
}

// তালিকা: নাম বা ইমেইলে খোঁজা, ক্রম = নতুন থেকে পুরোনো
export async function listUsers(
  ctx: Ctx,
  options: { search?: string; page?: number; pageSize?: number },
) {
  const headers = fromNodeHeaders(ctx.req.headers);
  const search = options.search?.trim();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 10));
  const baseQuery = {
    limit: pageSize,
    offset: (page - 1) * pageSize,
    sortBy: "createdAt",
    sortDirection: "desc" as const,
  };

  try {
    // খোঁজা থাকলে ইমেইল ( "@" চিহ্ন থাকলে) বা নাম অনুসারে
    const searchField = search ? (search.includes("@") ? "email" : "name") : undefined;
    const result = await getAuth().api.listUsers({
      headers,
      query: {
        ...(search && searchField ? { searchValue: search, searchField } : {}),
        ...baseQuery,
      },
    });
    return { users: result.users, total: result.total, page, pageSize };
  } catch (error) {
    toAppError(error, "ব্যবহারকারী তালিকা আনা যায়নি");
  }
}

export type UserDetail = {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  banned: boolean;
  banReason: string | null;
  premium: PremiumStatusView;
  attempts: {
    total: number;
    averagePercent: number | null;
    bestPercent: number | null;
    lastFinishedAt: string | null;
  };
  bookmarks: { total: number; byType: Record<string, number> };
};

// বিস্তারিত: প্রোফাইল + সাবস্ক্রিপশন + পরীক্ষার ইতিহাস + সংগ্রহ
export async function getUserDetail(ctx: Ctx, id: string): Promise<UserDetail> {
  const headers = fromNodeHeaders(ctx.req.headers);
  let user;
  try {
    user = await getAuth().api.getUser({ headers, query: { id } });
  } catch (error) {
    toAppError(error, "ব্যবহারকারীটি পাওয়া যায়নি");
  }

  const [premium, [attemptAgg, lastAttempt], bookmarkAgg] = await Promise.all([
    getPremiumStatus(id),
    Promise.all([
      UserExamAttempt.aggregate([
        { $match: { userId: id } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            averagePercent: { $avg: "$percent" },
            bestPercent: { $max: "$percent" },
          },
        },
      ]),
      UserExamAttempt.findOne({ userId: id }).sort({ finishedAt: -1 }).lean(),
    ]),
    Bookmark.aggregate([
      { $match: { userId: id } },
      { $group: { _id: "$type", count: { $sum: 1 } } },
    ]),
  ]);

  const byType: Record<string, number> = {};
  let bookmarksTotal = 0;
  for (const row of bookmarkAgg) {
    byType[row._id] = row.count;
    bookmarksTotal += row.count;
  }

  const banned = Boolean((user as { banned?: boolean }).banned);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ?? "user",
    createdAt: new Date(user.createdAt).toISOString(),
    banned,
    banReason: (user as { banReason?: string | null }).banReason ?? null,
    premium,
    attempts: {
      total: attemptAgg[0]?.total ?? 0,
      averagePercent:
        attemptAgg[0]?.averagePercent != null
          ? Math.round(attemptAgg[0].averagePercent * 10) / 10
          : null,
      bestPercent: attemptAgg[0]?.bestPercent ?? null,
      lastFinishedAt: lastAttempt?.finishedAt?.toISOString() ?? null,
    },
    bookmarks: { total: bookmarksTotal, byType },
  };
}

// ব্লক করা: sign-in আটকে যায়; কারণ সঙ্গে থাকলে বার্তাটি দেখায়
export async function blockUser(ctx: Ctx, id: string, reason?: string) {
  const headers = fromNodeHeaders(ctx.req.headers);
  try {
    const result = await getAuth().api.banUser({
      headers,
      body: { userId: id, ...(reason?.trim() ? { banReason: reason.trim() } : {}) },
    });
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "user.block",
      entityType: "user",
      entityId: id,
      after: { banned: true, banReason: reason?.trim() ?? null },
    });
    return result;
  } catch (error) {
    toAppError(error, "ব্যবহারকারীকে ব্লক করা যায়নি");
  }
}

// আন-ব্লক করা: sign-in আবার খোলে
export async function unblockUser(ctx: Ctx, id: string) {
  const headers = fromNodeHeaders(ctx.req.headers);
  try {
    const result = await getAuth().api.unbanUser({ headers, body: { userId: id } });
    await writeAuditLog({
      actor: ctx.actor,
      req: ctx.req,
      action: "user.unblock",
      entityType: "user",
      entityId: id,
      after: { banned: false },
    });
    return result;
  } catch (error) {
    toAppError(error, "ব্যবহারকারীকে আন-ব্লক করা যায়নি");
  }
}

// পাসওয়ার্ড রিসেট লিংক পাঠানো: Better Auth-এর requestPasswordReset হুক থেকে ইমেইল যায়
export async function sendPasswordReset(ctx: Ctx, email: string) {
  const target = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
    throw Errors.badRequest("ইমেইল ঠিকানাটি সঠিক নয়");
  }
  try {
    await getAuth().api.requestPasswordReset({ body: { email: target } });
  } catch (error) {
    toAppError(error, "রিসেট লিংক পাঠানো যায়নি");
  }
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "user.reset_password_requested",
    entityType: "user",
    after: { email: target },
  });
  // ইমেইল সেবা না থাকলেও "পাঠানো হয়েছে" বলে — ডেভ স্টাবে লিংক কনসোলে দেখায়
  return { sent: true, email: target };
}
