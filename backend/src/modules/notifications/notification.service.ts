// backend/src/modules/notifications/notification.service.ts
import { Notification } from "./notification.model.js";

export type NotificationType = "announcement" | "job" | "exam" | "premium" | "system";

export type CreateNotificationInput = {
  type?: NotificationType;
  title: string;
  body?: string;
  link?: string;
};

export async function listNotifications(
  userId: string,
  opts: { unreadOnly?: boolean; limit?: number } = {},
) {
  const query: Record<string, unknown> = { userId };
  if (opts.unreadOnly) query.read = false;
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  return Notification.find(query).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function unreadCount(userId: string): Promise<number> {
  return Notification.countDocuments({ userId, read: false });
}

export async function markRead(userId: string, id: string): Promise<boolean> {
  const result = await Notification.updateOne({ _id: id, userId }, { $set: { read: true } });
  return result.modifiedCount > 0;
}

export async function markAllRead(userId: string): Promise<number> {
  const result = await Notification.updateMany({ userId }, { $set: { read: true } });
  return result.modifiedCount;
}

// অ্যাডমিন ব্যবহারকারীর কাছে নোটিফিকেশন পাঠানোর জন্য (single user)
export async function createNotification(userId: string, input: CreateNotificationInput) {
  const created = await Notification.create({
    userId,
    type: input.type ?? "system",
    title: input.title,
    body: input.body ?? "",
    link: input.link ?? "",
  });
  return created.toObject();
}
