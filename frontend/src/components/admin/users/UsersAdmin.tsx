// frontend/src/components/admin/users/UsersAdmin.tsx
"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, Ban, ShieldCheck, KeyRound, ChevronLeft, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { inputClass, useFlash, FlashMessage, Modal } from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits, formatBanglaDate } from "@/lib/format";

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  banned?: boolean;
  banReason?: string | null;
};

type PremiumView = {
  isPremium: boolean;
  isTrial: boolean;
  daysLeft: number;
  trialEndsAt: string | null;
  paidUntil: string | null;
};

type UserDetail = {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  banned: boolean;
  banReason: string | null;
  premium: PremiumView;
  attempts: {
    total: number;
    averagePercent: number | null;
    bestPercent: number | null;
    lastFinishedAt: string | null;
  };
  bookmarks: { total: number; byType: Record<string, number> };
};

type ListResult = { users: UserRow[]; total: number; page: number; pageSize: number };

const PAGE_SIZE = 10;

// "2026-12-01T10:00:00Z" → "১ ডিসেম্বর ২০২৬"
function dayOf(iso: string): string {
  return formatBanglaDate(iso.slice(0, 10));
}

const bookmarkLabels: Record<string, string> = {
  question: "প্রশ্ন",
  topic: "টপিক",
  note: "নোট",
};

const roleLabels: Record<string, string> = {
  super_admin: "সুপার অ্যাডমিন",
  content_admin: "কন্টেন্ট অ্যাডমিন",
  user: "ব্যবহারকারী",
};

function premiumText(p: PremiumView): string {
  if (p.isPremium)
    return p.paidUntil ? `প্রেমিয়াম — ${dayOf(p.paidUntil)} পর্যন্ত` : "প্রেমিয়াম";
  if (p.isTrial)
    return `ফ্রি ট্রায়াল — আর ${toBanglaDigits(p.daysLeft)} দিন`;
  return "ফ্রি";
}

export function UsersAdmin() {
  const { ready: contentReady } = useAdminContent();
  const [list, setList] = useState<ListResult | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [detailFor, setDetailFor] = useState<UserRow | null>(null);
  const [busy, setBusy] = useState(false);
  const { flash, notify } = useFlash();

  const fetchList = async (querySearch: string, queryPage: number) => {
    const params = new URLSearchParams({ page: String(queryPage), pageSize: String(PAGE_SIZE) });
    const term = querySearch.trim();
    if (term) params.set("search", term);
    const res = await apiFetch<ListResult>(`/api/admin/users?${params.toString()}`);
    if (res.ok) setList(res.data);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    const timer = setTimeout(() => void fetchList(search, page), 400);
    return () => clearTimeout(timer);
    // সার্চ বদলালে পেজ আবার শুরু
  }, [search, page]);

  const openDetail = async (row: UserRow) => {
    setDetailFor(row);
    setDetail(null);
    const res = await apiFetch<{ user: UserDetail }>(`/api/admin/users/${row.id}`);
    if (res.ok) setDetail(res.data.user);
    else notify(res);
  };

  const closeDetail = () => {
    setDetail(null);
    setDetailFor(null);
  };

  const toggleBlock = async () => {
    if (!detailFor) return;
    const nowBanned = Boolean(detailFor.banned);
    const label = nowBanned
      ? `"${detailFor.name}"-কে আন-ব্লক করতে চান?`
      : `"${detailFor.name}"-কে ব্লক করতে চান?`;
    if (!confirm(label)) return;

    // ব্লক করার সময় কারণ আউল
    let reason: string | undefined;
    if (!nowBanned) {
      const typed = window.prompt("কারণ (ঐচ্ছিক):", "");
      if (typed === null) return;
      reason = typed.trim() || undefined;
    }

    setBusy(true);
    const res = await apiFetch(
      nowBanned
        ? `/api/admin/users/${detailFor.id}/unblock`
        : `/api/admin/users/${detailFor.id}/block`,
      {
        method: "POST",
        body: nowBanned ? {} : { banReason: reason },
      },
    );
    setBusy(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, nowBanned ? "আন-ব্লক হয়েছে" : "ব্লক হয়েছে");
    setDetailFor({ ...detailFor, banned: !nowBanned, banReason: nowBanned ? null : reason ?? null });
    await fetchList(search, page);
  };

  const sendResetLink = async () => {
    if (!detailFor) return;
    if (!confirm(`"${detailFor.email}"-এ পাসওয়ার্ড রিসেট লিংক পাঠানো হবে। চালিয়ে যাবেন?`)) return;
    setBusy(true);
    const res = await apiFetch(`/api/admin/users/${detailFor.id}/reset-password`, {
      method: "POST",
      body: {},
    });
    setBusy(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, "রিসেট লিংক পাঠানো হয়েছে (ইমেইল সেবা না থাকলে কনসোলে দেখা যাবে)");
  };

  if (!ready || !contentReady)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  const users = list?.users ?? [];
  const total = list?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5">
        <h1 className="font-display text-2xl font-bold">ব্যবহারকারী</h1>
        <p className="text-sm text-muted-foreground">
          মোট {toBanglaDigits(total)} জন ব্যবহারকারী
        </p>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      <div className="relative mb-4 min-w-[240px] max-w-md">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="নাম বা ইমেইল খুঁজুন..."
          className={`${inputClass} pl-9`}
        />
      </div>

      {users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {total === 0 ? "এখনো কোনো ব্যবহারকারী নাই।" : "কোনো ফলাফল পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">নাম</th>
                <th className="px-4 py-3 font-medium">ইমেইল</th>
                <th className="px-4 py-3 font-medium">ভূমিকা</th>
                <th className="px-4 py-3 font-medium">নিবন্ধন</th>
                <th className="px-4 py-3 font-medium">অবস্থা</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr
                  key={u.id}
                  onClick={() => void openDetail(u)}
                  className="cursor-pointer border-b border-border/50 last:border-0 hover:bg-muted/50"
                >
                  <td className="px-4 py-3 font-medium">{u.name || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                      {roleLabels[u.role] ?? u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{dayOf(u.createdAt)}</td>
                  <td className="px-4 py-3">
                    {u.banned ? (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-700">
                        ব্লকড
                      </span>
                    ) : (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-700">
                        সক্রিয়
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 disabled:opacity-40"
          >
            <ChevronLeft size={14} /> আগের
          </button>
          <span className="text-muted-foreground">
            {toBanglaDigits(page)} / {toBanglaDigits(totalPages)}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 disabled:opacity-40"
          >
            পরের <ChevronRight size={14} />
          </button>
        </div>
      )}

      <Modal open={detailFor !== null} title="ব্যবহারকারীর বিস্তারিত" onClose={closeDetail}>
        {detailFor && !detail && (
          <div className="flex justify-center py-10">
            <Loader2 className="animate-spin text-primary" />
          </div>
        )}

        {detail && detailFor && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-lg font-semibold">{detail.name || "—"}</p>
              <p className="text-muted-foreground">{detail.email}</p>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-muted-foreground">ভূমিকা</dt>
                <dd>{roleLabels[detail.role] ?? detail.role}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">নিবন্ধনের তারিখ</dt>
                <dd>{dayOf(detail.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">সাবস্ক্রিপশন</dt>
                <dd>{premiumText(detail.premium)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">অবস্থা</dt>
                <dd>
                  {detail.banned ? (
                    <span className="text-red-600">
                      ব্লকড{detail.banReason ? ` — ${detail.banReason}` : ""}
                    </span>
                  ) : (
                    "সক্রিয়"
                  )}
                </dd>
              </div>
            </dl>

            <div>
              <h4 className="mb-2 text-xs font-semibold text-muted-foreground">পরীক্ষার ইতিহাস</h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-muted p-2">
                  <p className="text-lg font-semibold">{toBanglaDigits(detail.attempts.total)}</p>
                  <p className="text-xs text-muted-foreground">মোট চেষ্টা</p>
                </div>
                <div className="rounded-lg bg-muted p-2">
                  <p className="text-lg font-semibold">
                    {detail.attempts.averagePercent != null
                      ? toBanglaDigits(detail.attempts.averagePercent)
                      : "—"}
                    %
                  </p>
                  <p className="text-xs text-muted-foreground">গড়</p>
                </div>
                <div className="rounded-lg bg-muted p-2">
                  <p className="text-lg font-semibold">
                    {detail.attempts.bestPercent != null ? toBanglaDigits(detail.attempts.bestPercent) : "—"}%
                  </p>
                  <p className="text-xs text-muted-foreground">সর্বোচ্চ</p>
                </div>
              </div>
              {detail.attempts.lastFinishedAt && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  শেষ চেষ্টা: {dayOf(detail.attempts.lastFinishedAt)}
                </p>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold text-muted-foreground">
                সংগ্রহ (বুকমার্ক) — মোট {toBanglaDigits(detail.bookmarks.total)}টি
              </h4>
              {detail.bookmarks.total === 0 ? (
                <p className="text-xs text-muted-foreground">কোনো বুকমার্ক নাই</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(detail.bookmarks.byType).map(([type, count]) => (
                    <span key={type} className="rounded bg-muted px-2 py-0.5 text-xs">
                      {bookmarkLabels[type] ?? type}: {toBanglaDigits(count)}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <button
                onClick={() => void toggleBlock()}
                disabled={busy}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium disabled:opacity-50 ${
                  detail.banned
                    ? "bg-emerald-600 text-white hover:opacity-90"
                    : "border border-red-300 text-red-600 hover:bg-red-50"
                }`}
              >
                {detail.banned ? <ShieldCheck size={14} /> : <Ban size={14} />}
                {detail.banned ? "আন-ব্লক করুন" : "ব্লক করুন"}
              </button>
              <button
                onClick={() => void sendResetLink()}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                <KeyRound size={14} /> রিসেট লিংক পাঠান
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
