// backend/src/modules/feedback/feedback.service.ts
import mongoose from "mongoose";
import { getNativeDb } from "../../db/connect.js";
import { writeAuditLog } from "../../lib/audit.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import {
  FeedbackReport,
  type FeedbackStatus,
  type FeedbackKind,
  type FeedbackTarget,
} from "./feedback.model.js";

export type FeedbackItem = {
  id: string;
  userId: string;
  name: string | null;
  email: string | null;
  kind: FeedbackKind;
  targetType: FeedbackTarget | null;
  targetId: string | null;
  targetLabel: string | null;
  description: string;
  screenshot: string | null;
  status: FeedbackStatus;
  statusNote: string | null;
  statusChangedAt: string | null;
  createdAt: string;
};

type RecordLike = {
  _id: string;
  userId: string;
  kind: FeedbackKind;
  targetType: FeedbackTarget | null;
  targetId: string | null;
  targetLabel: string | null;
  description: string;
  screenshot: string | null;
  status: FeedbackStatus;
  statusNote: string | null;
  statusChangedAt: Date | null;
  createdAt: Date;
};

type UserInfo = { name: string | null; email: string | null };

// Better Auth-এর নেটিভ user কালেকশন থেকে নাম/ইমেইল
async function userInfos(userIds: string[]): Promise<Map<string, UserInfo>> {
  const map = new Map<string, UserInfo>();
  for (const id of userIds) map.set(id, { name: null, email: null });
  const validIds = userIds.filter((id) => mongoose.isValidObjectId(id));
  if (validIds.length === 0) return map;

  const { db } = getNativeDb();
  const users = (await db
    .collection("user")
    .find(
      { _id: { $in: validIds.map((id) => new mongoose.Types.ObjectId(id)) } },
      { projection: { name: 1, email: 1 } },
    )
    .toArray()) as { _id: mongoose.Types.ObjectId; name?: string; email?: string }[];

  for (const user of users) {
    map.set(user._id.toString(), {
      name: user.name ?? null,
      email: user.email ?? null,
    });
  }
  return map;
}

function toItem(record: RecordLike, user: UserInfo): FeedbackItem {
  return {
    id: record._id,
    userId: record.userId,
    name: user.name,
    email: user.email,
    kind: record.kind,
    targetType: record.targetType,
    targetId: record.targetId,
    targetLabel: record.targetLabel,
    description: record.description,
    screenshot: record.screenshot,
    status: record.status,
    statusNote: record.statusNote,
    statusChangedAt: record.statusChangedAt ? record.statusChangedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  };
}

export type AdminFeedbackFilters = {
  status?: string;
  kind?: string;
  search?: string;
};

const STATUS_ORDER: Record<FeedbackStatus, number> = {
  pending: 0,
  reviewing: 1,
  resolved: 2,
  rejected: 3,
};

// অ্যাডমিন তালিকা: status, kind ফিল্টার + নাম/ইমেইল/বিবরণ খোঁজা
export async function listFeedback(
  _ctx: Ctx,
  filters: AdminFeedbackFilters = {},
): Promise<FeedbackItem[]> {
  const records = (await FeedbackReport.find().sort({ createdAt: -1 }).lean()) as unknown as RecordLike[];
  const users = await userInfos(records.map((r) => r.userId));

  let items = records.map((r) => toItem(r, users.get(r.userId) ?? { name: null, email: null }));

  if (filters.status && filters.status !== "all") {
    items = items.filter((i) => i.status === filters.status);
  }
  if (filters.kind && filters.kind !== "all") {
    items = items.filter((i) => i.kind === filters.kind);
  }
  const search = filters.search?.trim();
  if (search) {
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    items = items.filter(
      (i) =>
        i.name?.match(pattern) ||
        i.email?.match(pattern) ||
        i.description.match(pattern) ||
        i.targetLabel?.match(pattern),
    );
  }

  items.sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  return items;
}

const ALLOWED_STATUS: FeedbackStatus[] = ["pending", "reviewing", "resolved", "rejected"];

// অবস্থা বদলাতে (pending → reviewing → resolved/rejected) + টীকা
export async function setFeedbackStatus(
  ctx: Ctx,
  id: string,
  status: string,
  statusNote?: string,
): Promise<FeedbackItem> {
  if (!ALLOWED_STATUS.includes(status as FeedbackStatus)) {
    throw Errors.badRequest("অবস্থাটি বৈধ নয়");
  }

  const record = await FeedbackReport.findById(id);
  if (!record) throw Errors.missing("এই রিপোর্টটি পাওয়া যায়নি");

  const before = { status: record.status, statusNote: record.statusNote };
  record.status = status as FeedbackStatus;
  record.statusNote = statusNote ?? record.statusNote;
  record.statusChangedAt = new Date();
  await record.save();

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "feedback.setStatus",
    entityType: "feedback",
    entityId: id,
    before,
    after: { status, statusNote: record.statusNote },
  });

  const doc = (await FeedbackReport.findById(id).lean()) as unknown as RecordLike;
  const users = await userInfos([doc.userId]);
  return toItem(doc, users.get(doc.userId) ?? { name: null, email: null });
}
