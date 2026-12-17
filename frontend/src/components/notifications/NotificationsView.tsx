// frontend/src/components/notifications/NotificationsView.tsx
"use client";

import { useMemo } from "react";
import { Bell, Check, Clock, Mail, Megaphone, Shield, type LucideIcon } from "lucide-react";
import { formatBanglaDate } from "@/lib/format";
import { toBanglaNumber } from "@/lib/pricing";
import { useNotifications, type Notification } from "@/lib/useNotifications";

const typeIcons: Record<Notification["type"], LucideIcon> = {
  announcement: Megaphone,
  job: Mail,
  exam: Clock,
  premium: Shield,
  system: Bell,
};

const typeLabels: Record<Notification["type"], string> = {
  announcement: "ঘোষণা",
  job: "চাকরির সতর্কতা",
  exam: "পরীক্ষার নোটিশ",
  premium: "প্রিমিয়াম অফার",
  system: "সিস্টেম",
};

export function NotificationsView() {
  const {
    notifications,
    loading,
    error,
    unreadCount,
    markAsRead,
    markAllAsRead,
    refresh,
  } = useNotifications();

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read),
    [notifications],
  );

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-center text-red-600">
        {error}
        <button
          onClick={refresh}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          আবার চেষ্টা করুন
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">নোটিফিকেশন</h1>
          <p className="text-sm text-muted-foreground">
            ঘোষণা, চাকরির সতর্কতা, পরীক্ষার নোটিশ এবং অন্যান্য সিস্টেম বার্তা
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            সব পড়া হিসেবে চিহ্নিত ({toBanglaNumber(unreadCount)})
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          কোনো নোটিফিকেশন নেই।
        </div>
      ) : (
        <div className="space-y-3">
          {unreadNotifications.length > 0 && (
            <>
              <h2 className="font-semibold text-sm text-muted-foreground">
                অপঠিত ({toBanglaNumber(unreadNotifications.length)})
              </h2>
              {unreadNotifications.map((notification) => (
                <NotificationItem
                  key={notification._id}
                  notification={notification}
                  onMarkRead={markAsRead}
                />
              ))}
            </>
          )}
          {notifications.length > unreadNotifications.length && (
            <>
              <h2 className="mt-6 font-semibold text-sm text-muted-foreground">
                পঠিত ({toBanglaNumber(notifications.length - unreadNotifications.length)})
              </h2>
              {notifications
                .filter((n) => n.read)
                .map((notification) => (
                  <NotificationItem
                    key={notification._id}
                    notification={notification}
                    onMarkRead={markAsRead}
                  />
                ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function NotificationItem({
  notification,
  onMarkRead,
}: {
  notification: Notification;
  onMarkRead: (id: string) => Promise<boolean>;
}) {
  const Icon = typeIcons[notification.type];
  const label = typeLabels[notification.type];

  const handleClick = async () => {
    if (!notification.read) {
      await onMarkRead(notification._id);
    }
    if (notification.link) {
      window.location.href = notification.link;
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`rounded-xl border bg-card p-4 cursor-pointer transition-colors ${
        notification.read ? "border-border" : "border-primary/30 bg-primary/5"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex shrink-0 h-9 w-9 items-center justify-center rounded-lg"
          style={{ backgroundColor: notification.read ? "transparent" : "var(--primary)" }}
        >
          <Icon size={16} className={notification.read ? "text-muted-foreground" : "text-primary-foreground"} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className={`font-semibold ${!notification.read ? "" : "text-muted-foreground"}`}>
              {notification.title}
            </h3>
            <span
              className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                notification.read
                  ? "bg-muted text-muted-foreground"
                  : "bg-primary/10 text-primary"
              }`}
            >
              {label}
            </span>
          </div>

          {notification.body && (
            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
              {notification.body}
            </p>
          )}

          <div className="mt-2 flex items-center gap-3 font-mono text-xs text-muted-foreground">
            <span>{formatBanglaDate(notification.createdAt)}</span>
            {!notification.read && (
              <span className="flex items-center gap-1 text-primary">
                <Check size={10} /> ক্লিক করলে পড়া হবে
              </span>
            )}
          </div>
        </div>
      </div>

      {notification.link && (
        <div className="mt-3 pt-3 border-t border-border text-sm text-primary">
          লিংক: {notification.link}
        </div>
      )}
    </div>
  );
}