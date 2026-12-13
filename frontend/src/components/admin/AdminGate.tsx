// frontend/src/components/admin/AdminGate.tsx
"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { notFound } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api/client";

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: "super_admin" | "content_admin";
};

type AdminSession = {
  user: AdminUser;
  logout: () => Promise<void>;
};

const AdminSessionContext = createContext<AdminSession | null>(null);

type Phase =
  | { name: "loading" }
  | { name: "ok"; user: AdminUser }
  | { name: "denied" }
  | { name: "error"; message: string };

// অ্যাডমিন না হলে (বা লগইন না থাকলে) 404 দেখায়, প্যানেলের অস্তিত্বই বোঝা যায় না।
// যাচাই সার্ভারে হয় (GET /api/admin/me); প্রতিটি অ্যাডমিন API-ও সার্ভারে আলাদাভাবে যাচাই হয়।
export function AdminGate({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  // "আবার চেষ্টা" চাপলে এটি বাড়ে এবং যাচাই আবার চলে
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ user: AdminUser }>("/api/admin/me").then((result) => {
      if (cancelled) return;
      if (result.ok) setPhase({ name: "ok", user: result.data.user });
      else if (result.status === 401 || result.status === 404) setPhase({ name: "denied" });
      else setPhase({ name: "error", message: result.message });
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const session = useMemo<AdminSession | null>(() => {
    if (phase.name !== "ok") return null;
    return {
      user: phase.user,
      logout: async () => {
        await apiFetch("/api/auth/sign-out", { method: "POST", body: {} });
      },
    };
  }, [phase]);

  if (phase.name === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  if (phase.name === "denied") notFound();

  if (phase.name === "error") {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-24">
        <div className="max-w-md rounded-xl border border-border bg-card p-6 text-center">
          <p className="mb-4 text-sm">{phase.message}</p>
          <button
            onClick={() => {
              setPhase({ name: "loading" });
              setAttempt((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <RefreshCw size={14} /> আবার চেষ্টা করুন
          </button>
        </div>
      </div>
    );
  }

  return <AdminSessionContext.Provider value={session}>{children}</AdminSessionContext.Provider>;
}

export function useAdminSession(): AdminSession {
  const ctx = useContext(AdminSessionContext);
  if (!ctx) throw new Error("useAdminSession অবশ্যই AdminGate-এর ভেতরে ব্যবহার করতে হবে");
  return ctx;
}