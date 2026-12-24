// backend/src/modules/audit/audit-log.service.ts
import { AuditLog } from "./audit-log.model.js";
import type { Ctx } from "../content/content.ctx.js";

// এক লগ এন্ট্রি যা ফ্রন্টএন্ডে দেখানো হবে
export type AuditLogEntry = {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
};

type RecordLike = {
  _id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
  createdAt: Date;
};

export type AuditLogFilters = {
  action?: string;
  entityType?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toEntry(record: RecordLike): AuditLogEntry {
  return {
    id: record._id,
    actorId: record.actorId,
    actorEmail: record.actorEmail,
    actorRole: record.actorRole,
    action: record.action,
    entityType: record.entityType,
    entityId: record.entityId ?? null,
    before: record.before,
    after: record.after,
    ip: record.ip ?? null,
    userAgent: record.userAgent ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

// লগের তালিকা: ক্যাকশন/এন্টিটি ফিল্টার, খোঁজা, তারিখ পরিসর + পেজিনেশন (আগের হলে আগে)
export async function listAuditLogs(
  _ctx: Ctx,
  filters: AuditLogFilters = {},
): Promise<{ logs: AuditLogEntry[]; total: number; page: number; pageSize: number }> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));

  const query: Record<string, unknown> = {};
  if (filters.action && filters.action !== "all") query.action = filters.action;
  if (filters.entityType && filters.entityType !== "all") query.entityType = filters.entityType;

  const search = filters.search?.trim();
  if (search) {
    // ইমেইলে "@" থাকলে ইমেইলে খোঁজা, নাহলে অ্যাকশন/এন্টিটিতে
    const field: "actorEmail" | "action" | "entityType" = search.includes("@")
      ? "actorEmail"
      : search.includes(".")
        ? "action"
        : "entityType";
    query[field] = new RegExp(escapeRegex(search), "i");
  }

  const range: Record<string, Date> = {};
  if (filters.from) {
    const from = new Date(filters.from);
    if (!Number.isNaN(from.getTime())) range.$gte = from;
  }
  if (filters.to) {
    const to = new Date(filters.to);
    if (!Number.isNaN(to.getTime())) range.$lte = to;
  }
  if (Object.keys(range).length > 0) query.createdAt = range;

  const [records, total] = await Promise.all([
    AuditLog.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    AuditLog.countDocuments(query),
  ]);

  return {
    logs: (records as unknown as RecordLike[]).map(toEntry),
    total,
    page,
    pageSize,
  };
}
