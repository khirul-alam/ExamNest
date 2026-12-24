// frontend/src/components/admin/admins/AdminsAdmin.tsx
"use client";

// অ্যাডমিন ও অনুমতি পেজ: অ্যাডমিন তালিকা, ভূমিকা বদল, লগইনের ইতিহাস ও
// গুরুত্বপূর্ণ কাজের আগে পাসওয়ার্ড আবার যাচাই
import { useCallback, useEffect, useState } from "react";
import {
  KeyRound,
  Loader2,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { apiFetch, seg } from "@/lib/api/client";
import {
  Field,
  FlashMessage,
  formatDateTime,
  inputClass,
  Modal,
  useFlash,
} from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits } from "@/lib/format";

// --- API-র ধরন (backend admins.service.ts-এর সাথে মিল) ---
type Role = "user" | "super_admin" | "content_admin";

type AdminRecord = {
  id: string;
  name: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  banned: boolean;
  createdAt: string;
};

type AdminSession = {
  id: string;
  createdAt: string;
  expiresAt: string;
  ipAddress?: string | null;
  userAgent?: string | null;
};

const ROLE_LABELS: Record<Role, string> = {
  user: "সাধারণ ইউজার",
  super_admin: "Super Admin",
  content_admin: "Content Admin",
};

// অ্যাডমিন হওয়া ভূমিকাগুলোতে বদলানো যাবে
const ADMIN_ROLES: Role[] = ["super_admin", "content_admin"];

export function AdminsAdmin() {
  const { ready: contentReady } = useAdminContent();
  const { flash, notify } = useFlash();

  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  // প্রতিটি অ্যাডমিনের সেশন ইতিহাস (id -> sessions)
  const [sessions, setSessions] = useState<Record<string, AdminSession[]>>({});
  const [openAdmin, setOpenAdmin] = useState<string | null>(null);
  const [loadingSessions, setLoadingSessions] = useState(false);

  // ভূমিকা বদলের মোডাল
  const [roleTarget, setRoleTarget] = useState<AdminRecord | null>(null);
  const [newRole, setNewRole] = useState<Role>("content_admin");
  const [savingRole, setSavingRole] = useState(false);

  // গুরুত্বপূর্ণ কাজের আগে পাসওয়ার্ড আবার যাচাই
  const [pendingAction, setPendingAction] = useState<{
    label: string;
    run: (password: string) => Promise<void>;
  } | null>(null);
  const [password, setPassword] = useState("");
  const [checkingPassword, setCheckingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const fetchAdmins = useCallback(async () => {
    const res = await apiFetch<{ admins: AdminRecord[]; total: number }>("/api/admin/admins");
    if (res.ok) {
      setAdmins(res.data.admins);
      setLoadError("");
    } else {
      setLoadError(res.message);
    }
  }, []);

  useEffect(() => {
    if (!contentReady) return;
    void fetchAdmins();
  }, [contentReady, fetchAdmins]);

  if (!contentReady) {
    return (
      <div className="flex flex-1 justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  // লগইনের ইতিহাস আনা
  const toggleSessions = async (admin: AdminRecord) => {
    if (openAdmin === admin.id) {
      setOpenAdmin(null);
      return;
    }
    setOpenAdmin(admin.id);
    if (sessions[admin.id]) return;
    setLoadingSessions(true);
    const res = await apiFetch<{ sessions: AdminSession[] }>(
      `/api/admin/admins/${seg(admin.id)}/sessions`,
    );
    if (res.ok) {
      setSessions((prev) => ({ ...prev, [admin.id]: res.data.sessions }));
    }
    setLoadingSessions(false);
  };

  // পাসওয়ার্ড যাচাই করে তারপর গুরুত্বপূর্ণ কাজ চালা
  const requirePasswordThen = (label: string, run: (password: string) => Promise<void>) => {
    setPassword("");
    setPasswordError("");
    setPendingAction({ label, run });
  };

  // ভূমিকা বদল (গুরুত্বপূর্ণ কাজ)
  const openChangeRole = (admin: AdminRecord) => {
    setNewRole(ADMIN_ROLES.includes(admin.role) ? admin.role : "content_admin");
    setRoleTarget(admin);
  };

  const submitRoleChange = async () => {
    if (!roleTarget) return;
    setSavingRole(true);
    const res = await apiFetch(`/api/admin/admins/${seg(roleTarget.id)}/set-role`, {
      method: "POST",
      body: { role: newRole },
    });
    if (res.ok) {
      notify({ ok: true }, "ভূমিকা বদলানো হয়েছে");
      setRoleTarget(null);
      await fetchAdmins();
    } else {
      notify(res);
    }
    setSavingRole(false);
  };

  // সেশন বাতিল (গুরুত্বপূর্ণ কাজ)
  const revokeSession = (admin: AdminRecord, sessionId: string) => {
    requirePasswordThen("সেশনটি বাতিল করতে", async (pwd) => {
      // পাসওয়ার্ড সঠিক কিনা আগে দেখা
      const check = await apiFetch<{ valid: boolean }>(
        "/api/admin/admins/verify-password",
        { method: "POST", body: { password: pwd } },
      );
      if (!check.ok || !check.data.valid) {
        notify({ ok: false, message: "পাসওয়ার্ড ঠিক নেই। আবার চেষ্টা করুন" });
        return;
      }
      const res = await apiFetch(
        `/api/admin/admins/${seg(admin.id)}/sessions/${seg(sessionId)}/revoke`,
        { method: "POST" },
      );
      if (res.ok) {
        notify({ ok: true }, "সেশন বাতিল হয়েছে");
        await toggleSessions(admin);
      } else {
        notify(res);
      }
    });
  };

  const confirmPasswordAction = async () => {
    if (!pendingAction) return;
    if (!password.trim()) {
      setPasswordError("পাসওয়ার্ড দিতে হবে");
      return;
    }
    setCheckingPassword(true);
    const check = await apiFetch<{ valid: boolean }>(
      "/api/admin/admins/verify-password",
      { method: "POST", body: { password } },
    );
    setCheckingPassword(false);

    if (!check.ok) {
      notify(check);
      return;
    }
    if (!check.data.valid) {
      setPasswordError("পাসওয়ার্ড ঠিক নেই। আবার চেষ্টা করুন");
      return;
    }

    const action = pendingAction;
    setPendingAction(null);
    setPassword("");
    setPasswordError("");
    await action.run(password);
  };

  // ভূমিকা বদল এখন পাসওয়ার্ড যাচাইয়ের ভেতর দিয়ে যায়
  const guardRoleChange = async () => {
    if (!roleTarget) return;
    requirePasswordThen("ভূমিকা বদলাতে", async () => {
      await submitRoleChange();
    });
  };

  // সার্চ/ফিল্টার (খালি থাকলে সব)
  const term = search.trim().toLowerCase();
  const filtered = admins.filter((admin) => {
    if (roleFilter !== "all" && admin.role !== roleFilter) return false;
    if (term && !`${admin.name} ${admin.email}`.toLowerCase().includes(term)) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">অ্যাডমিন ও অনুমতি</h1>
          <p className="text-sm text-muted-foreground">
            অ্যাডমিন অ্যাকাউন্ট ও ভূমিকা-ভিত্তিক অনুমতি — মোট {toBanglaDigits(admins.length)}
            জন অ্যাডমিন
          </p>
        </div>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      {/* সার্চ ও ভূমিকা ফিল্টার */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম বা ইমেইল খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className={inputClass}
          style={{ width: "auto" }}
        >
          <option value="all">সব ভূমিকা</option>
          <option value="super_admin">Super Admin</option>
          <option value="content_admin">Content Admin</option>
        </select>
      </div>

      {/* অ্যাডমিন তালিকা */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {admins.length === 0
            ? "কোনো অ্যাডমিন নেই।"
            : "কোনো ফলাফল পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((admin) => {
            const isOpen = openAdmin === admin.id;
            const adminSessions = sessions[admin.id];
            return (
              <div key={admin.id} className="rounded-xl border border-border bg-card">
                {/* অ্যাডমিনের শিরোনাম-সারি */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <ShieldCheck size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{admin.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            admin.role === "super_admin"
                              ? "bg-violet-100 text-violet-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {ROLE_LABELS[admin.role]}
                        </span>
                        {admin.banned && (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-medium text-red-700">
                            নিষিদ্ধ
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {admin.email}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openChangeRole(admin)}
                      className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      <Pencil size={13} /> ভূমিকা বদল
                    </button>
                    <button
                      onClick={() => void toggleSessions(admin)}
                      className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      <KeyRound size={13} />
                      {isOpen ? "লগইনের ইতিহাস লুকান" : "লগইনের ইতিহাস"}
                    </button>
                  </div>
                </div>

                {/* লগইনের ইতিহাস */}
                {isOpen && (
                  <div className="border-t border-border px-4 py-3">
                    {loadingSessions && !adminSessions ? (
                      <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> সেশন আনা হচ্ছে...
                      </div>
                    ) : adminSessions && adminSessions.length === 0 ? (
                      <p className="py-2 text-sm text-muted-foreground">
                        কোনো সক্রিয় সেশন নেই।
                      </p>
                    ) : adminSessions ? (
                      <div className="space-y-2">
                        {adminSessions.map((session) => (
                          <div
                            key={session.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="text-muted-foreground">
                                লগইন: {formatDateTime(new Date(session.createdAt).getTime())}
                              </div>
                              <div className="text-muted-foreground">
                                মেয়াদ শেষ: {formatDateTime(new Date(session.expiresAt).getTime())}
                              </div>
                              {session.ipAddress && (
                                <div className="mt-0.5 text-muted-foreground">
                                  IP: {session.ipAddress}
                                </div>
                              )}
                            </div>
                            <button
                              onClick={() => revokeSession(admin, session.id)}
                              className="flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={12} /> সেশন বাতিল
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ভূমিকা বদলের মোডাল */}
      <Modal
        open={roleTarget !== null}
        title="ভূমিকা বদলান"
        onClose={() => setRoleTarget(null)}
      >
        {roleTarget && (
          <div>
            <p className="mb-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{roleTarget.name}</span>-এর ভূমিকা
              পিক করুন।
            </p>
            <Field label="নতুন ভূমিকা">
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as Role)}
                className={inputClass}
              >
                {ADMIN_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </Field>
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
              <KeyRound size={14} /> এই কাজের আগে আপনার নিজের পাসওয়ার্ড চাইবে।
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setRoleTarget(null)}
                className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
              >
                বাতিল
              </button>
              <button
                onClick={guardRoleChange}
                disabled={savingRole}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {savingRole ? "বদলানো হচ্ছে..." : "এগিয়ে যান"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* পাসওয়ার্ড আবার যাচাই (গুরুত্বপূর্ণ কাজের আগে) */}
      <Modal
        open={pendingAction !== null}
        title="পাসওয়ার্ড আবার দিন"
        onClose={() => setPendingAction(null)}
      >
        <p className="mb-3 text-sm text-muted-foreground">
          {pendingAction?.label} গুরুত্বপূর্ণ কাজ। নিশ্চিত করতে আপনার পাসওয়ার্ড দিন।
        </p>
        <Field label="পাসওয়ার্ড" error={passwordError}>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void confirmPasswordAction();
            }}
            className={inputClass}
            autoFocus
          />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={() => setPendingAction(null)}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            বাতিল
          </button>
          <button
            onClick={() => void confirmPasswordAction()}
            disabled={checkingPassword}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {checkingPassword ? "যাচাই হচ্ছে..." : "নিশ্চিত করুন"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
