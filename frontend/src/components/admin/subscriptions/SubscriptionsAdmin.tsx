// frontend/src/components/admin/subscriptions/SubscriptionsAdmin.tsx
"use client";

import { useEffect, useState } from "react";
import {
  Loader2,
  Search,
  Ban,
  RotateCcw,
  CalendarPlus,
  Clock,
} from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import {
  Field,
  inputClass,
  useFlash,
  FlashMessage,
  Modal,
} from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits, formatBanglaDate } from "@/lib/format";
import { premiumPlans, toBanglaNumber } from "@/lib/pricing";

type SubStatus = "active" | "expired" | "cancelled";

type SubItem = {
  userId: string;
  name: string | null;
  email: string | null;
  status: SubStatus;
  isTrial: boolean;
  daysLeft: number;
  trialEndsAt: string | null;
  paidUntil: string | null;
  cancelledAt: string | null;
};

const statusLabels: Record<SubStatus, string> = {
  active: "চলমান",
  expired: "মেয়াদোত্তীর্ণ",
  cancelled: "বাতিল",
};

const statusBadge: Record<SubStatus, string> = {
  active: "bg-emerald-100 text-emerald-700",
  expired: "bg-red-100 text-red-700",
  cancelled: "bg-amber-100 text-amber-700",
};

function validDateOf(item: SubItem): string {
  if (item.paidUntil) return formatBanglaDate(item.paidUntil.slice(0, 10));
  if (item.trialEndsAt) return `${formatBanglaDate(item.trialEndsAt.slice(0, 10))} (ফ্রি ট্রায়াল)`;
  return "—";
}

export function SubscriptionsAdmin() {
  const { ready: contentReady } = useAdminContent();
  const [items, setItems] = useState<SubItem[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [detail, setDetail] = useState<SubItem | null>(null);
  const [extendPlan, setExtendPlan] = useState("");
  const [addDays, setAddDays] = useState("");
  const [setDate, setSetDate] = useState("");
  const [saving, setSaving] = useState(false);
  const { flash, notify } = useFlash();

  const fetchItems = async () => {
    const params = new URLSearchParams();
    const term = search.trim();
    if (term) params.set("search", term);
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    const res = await apiFetch<{ items: SubItem[] }>(
      `/api/admin/subscriptions${qs ? `?${qs}` : ""}`,
    );
    if (res.ok) setItems(res.data.items);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    const timer = setTimeout(() => void fetchItems(), 400);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  const openDetail = (item: SubItem) => {
    setDetail(item);
    setExtendPlan("");
    setAddDays("");
    setSetDate("");
  };

  const closeDetail = () => {
    setDetail(null);
    setExtendPlan("");
    setAddDays("");
    setSetDate("");
  };

  const refreshDetail = (item: SubItem) => {
    setDetail(item);
    void fetchItems();
  };

  // প্ল্যান বেছে মেয়াদ বাড়ানো
  const handleExtend = async () => {
    if (!detail || !extendPlan) {
      notify({ ok: false, message: "আগে একটি প্ল্যান বেছে নিন" });
      return;
    }
    setSaving(true);
    const res = await apiFetch<{ item: SubItem }>(`/api/admin/subscriptions/${detail.userId}/extend`, {
      method: "POST",
      body: { planId: extendPlan },
    });
    setSaving(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, "মেয়াদ বাড়ানো হয়েছে");
    refreshDetail(res.data.item);
  };

  // কাস্টম দিন যোগ বা সরাসরি তারিখ ধরে মেয়াদ বদল
  const handleApply = async () => {
    if (!detail) return;
    const days = addDays.trim() ? Number(addDays) : undefined;
    const paidUntil = setDate || undefined;
    if (days == null && !paidUntil) {
      notify({ ok: false, message: "দিন সংখ্যা বা নতুন তারিখ দিন" });
      return;
    }
    setSaving(true);
    const body: Record<string, unknown> = {};
    if (days != null) body.days = days;
    else body.paidUntil = paidUntil;
    const res = await apiFetch<{ item: SubItem }>(
      `/api/admin/subscriptions/${detail.userId}/validity`,
      { method: "POST", body },
    );
    setSaving(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, "মেয়াদ হালনাগাদ হয়েছে");
    refreshDetail(res.data.item);
  };

  // বাতিল করা
  const handleCancel = async () => {
    if (!detail) return;
    if (!confirm(`"${detail.name || detail.email}"-এর সাবস্ক্রিপশন বাতিল করতে চান?`)) return;
    setSaving(true);
    const res = await apiFetch<{ item: SubItem }>(
      `/api/admin/subscriptions/${detail.userId}/cancel`,
      { method: "POST" },
    );
    setSaving(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, "সাবস্ক্রিপশন বাতিল করা হয়েছে");
    refreshDetail(res.data.item);
  };

  // বাতিল ফেরাটানা করা
  const handleRestore = async () => {
    if (!detail) return;
    setSaving(true);
    const res = await apiFetch<{ item: SubItem }>(
      `/api/admin/subscriptions/${detail.userId}/restore`,
      { method: "POST" },
    );
    setSaving(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, "সাবস্ক্রিপশন ফেরত চালু করা হয়েছে");
    refreshDetail(res.data.item);
  };

  if (!ready || !contentReady)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5">
        <h1 className="font-display text-2xl font-bold">সাবস্ক্রিপশন</h1>
        <p className="text-sm text-muted-foreground">
          {toBanglaNumber(items.length)}টি সাবস্ক্রিপশন — চলমান, মেয়াদোত্তীর্ণ ও বাতিল
        </p>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম বা ইমেইল দিয়ে খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} w-auto`}
        >
          <option value="">সব অবস্থা</option>
          <option value="active">চলমান</option>
          <option value="expired">মেয়াদোত্তীর্ণ</option>
          <option value="cancelled">বাতিল</option>
        </select>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          কোনো সাবস্ক্রিপশন পাওয়া যায়নি।
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">ব্যবহারকারী</th>
                <th className="px-4 py-3 font-medium">অবস্থা</th>
                <th className="px-4 py-3 font-medium">মেয়াদ শেষ</th>
                <th className="px-4 py-3 font-medium">বাকি</th>
                <th className="px-4 py-3 font-medium">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.userId}
                  onClick={() => openDetail(item)}
                  className="cursor-pointer border-b border-border/50 last:border-0 hover:bg-muted/50"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium">{item.name || "— (নাম নাই)"}</p>
                    <p className="text-xs text-muted-foreground">{item.email || "— (ইমেইল নাই)"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`flex items-center gap-1.5`}>
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-medium ${statusBadge[item.status]}`}
                      >
                        {statusLabels[item.status]}
                      </span>
                      {item.isTrial && (
                        <span className="rounded bg-sky-100 px-1.5 py-0.5 text-xs text-sky-700">
                          ফ্রি ট্রায়াল
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {validDateOf(item)}
                  </td>
                  <td className="px-4 py-3">
                    {item.status === "active" ? (
                      <span className="flex items-center gap-1 text-xs">
                        <Clock size={13} className="text-muted-foreground" />
                        {toBanglaDigits(item.daysLeft)} দিন
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetail(item);
                      }}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      মেয়াদ পরিবর্তন
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* মেয়াদ পরিবর্তন মোডাল */}
      <Modal
        open={detail !== null}
        title="সাবস্ক্রিপশন পরিবর্তন"
        onClose={closeDetail}
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-lg font-semibold">{detail.name || "— (নাম নাই)"}</p>
              <p className="text-xs text-muted-foreground">{detail.email || "— (ইমেইল নাই)"}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium ${statusBadge[detail.status]}`}
              >
                {statusLabels[detail.status]}
              </span>
              {detail.isTrial && (
                <span className="rounded bg-sky-100 px-2 py-0.5 text-xs text-sky-700">
                  ফ্রি ট্রায়াল চলমান
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                মেয়াদ: {validDateOf(detail)}
              </span>
            </div>

            {/* প্ল্যান বেছে মেয়াদ বাড়ানো */}
            <div className="rounded-lg border border-border p-3">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <CalendarPlus size={13} /> প্ল্যান বেছে মেয়াদ বাড়ান
              </h4>
              <div className="grid grid-cols-2 items-end gap-2">
                <Field label="প্ল্যান" htmlFor="sub-plan">
                  <select
                    id="sub-plan"
                    className={inputClass}
                    value={extendPlan}
                    onChange={(e) => setExtendPlan(e.target.value)}
                  >
                    <option value="">— বেছে নিন —</option>
                    {premiumPlans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <button
                  onClick={() => void handleExtend()}
                  disabled={saving || !extendPlan}
                  className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
                >
                  {saving ? "চালু হচ্ছে..." : "যোগ করুন"}
                </button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                বাকি মেয়াদ থাকলে তার পর থেকে, না থাকলে আজ থেকে যোগ হবে।
              </p>
            </div>

            {/* কাস্টম মেয়াদ বদল */}
            <div className="rounded-lg border border-border p-3">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Clock size={13} /> কাস্টম মেয়াদ
              </h4>
              <div className="grid grid-cols-2 items-end gap-2">
                <Field label="দিন যোগ করুন (ঐচ্ছিক)" htmlFor="sub-days">
                  <input
                    id="sub-days"
                    type="number"
                    min={1}
                    placeholder="যেমন: ৩০"
                    className={inputClass}
                    value={addDays}
                    onChange={(e) => setAddDays(e.target.value)}
                  />
                </Field>
                <Field label="অথবা সরাসরি তারিখ" htmlFor="sub-date">
                  <input
                    id="sub-date"
                    type="date"
                    className={inputClass}
                    value={setDate}
                    onChange={(e) => setSetDate(e.target.value)}
                  />
                </Field>
              </div>
              <button
                onClick={() => void handleApply()}
                disabled={saving}
                className="mt-2 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                প্রয়োগ করুন
              </button>
              <p className="mt-2 text-xs text-muted-foreground">
                দিন দিলে বর্তমান মেয়াদের উপর যোগ হবে; তারিখ দিলে মেয়াদ ঠিক সেই দিন পর্যন্ত হবে।
              </p>
            </div>

            {/* বাতিল / ফেরাটানা */}
            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              {detail.status !== "cancelled" ? (
                <button
                  onClick={() => void handleCancel()}
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Ban size={13} /> সাবস্ক্রিপশন বাতিল
                </button>
              ) : (
                <button
                  onClick={() => void handleRestore()}
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-300 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                >
                  <RotateCcw size={13} /> ফেরত চালু করুন
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
