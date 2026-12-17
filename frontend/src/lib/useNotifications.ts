// frontend/src/lib/useNotifications.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";

export type Notification = {
  _id: string;
  userId: string;
  type: "announcement" | "job" | "exam" | "premium" | "system";
  title: string;
  body: string;
  read: boolean;
  link: string;
  createdAt: string;
  updatedAt: string;
};

export type NotificationsListResult = {
  notifications: Notification[];
};

export type UnreadCountResult = {
  count: number;
};

export type MarkReadResult = {
  ok: boolean;
};

export type MarkAllReadResult = {
  count: number;
};

// enabled=false হলে API কল হবে না (লগইন ছাড়া নেই)
export function useNotifications(enabled = true) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async (unreadOnly = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<NotificationsListResult>(
        `/notifications?unreadOnly=${unreadOnly}&limit=50`,
      );
      if (res.ok) {
        setNotifications(res.data.notifications);
      } else {
        setError(res.message || "নোটিফিকেশন লোড করতে ব্যর্থ");
      }
    } catch {
      setError("নেটওয়ার্ক ত্রুটি");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUnreadCount = useCallback(async () => {
    try {
      const res = await apiFetch<UnreadCountResult>("/notifications/unread-count");
      if (res.ok) {
        setUnreadCount(res.data.count);
      }
    } catch {
      // সাইলেন্ট
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    loadNotifications();
    loadUnreadCount();
  }, [enabled, loadNotifications, loadUnreadCount]);

  const markAsRead = useCallback(async (id: string) => {
    const res = await apiFetch<MarkReadResult>(`/notifications/${id}/read`, {
      method: "PATCH",
    });
    if (res.ok) {
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      return true;
    }
    return false;
  }, []);

  const markAllAsRead = useCallback(async () => {
    const res = await apiFetch<MarkAllReadResult>("/notifications/read-all", {
      method: "POST",
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      return res.data.count;
    }
    return 0;
  }, []);

  const refresh = useCallback(() => {
    loadNotifications();
    loadUnreadCount();
  }, [loadNotifications, loadUnreadCount]);

  return {
    notifications,
    loading,
    error,
    unreadCount,
    markAsRead,
    markAllAsRead,
    refresh,
  };
}