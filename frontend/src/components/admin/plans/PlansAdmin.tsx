// frontend/src/components/admin/plans/PlansAdmin.tsx
"use client";

import { useEffect, useState } from "react";
import {
  Loader2,
  Plus,
  Pencil,
  Trash2,
  Search,
  History,
  Ticket,
  Tag,
} from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import {
  Field,
  inputClass,
  useFlash,
  FlashMessage,
  Modal,
  formatDateTime,
} from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits, formatBanglaDate } from "@/lib/format";
import { formatTaka, toBanglaNumber } from "@/lib/pricing";

type PriceChange = {
  fromPrice: number;
  toPrice: number;
  changedBy: string;
  changedAt: string;
};

type PlanRow = {
  _id: string;
  id: string;
  label: string;
  months: number;
  price: number;
  version: number;
  priceHistory: PriceChange[];
  createdAt: string;
};

type CouponRow = {
  _id: string;
  code: string;
  planId: string;
  type: "percentage" | "amount";
  value: number;
  maxUses: number;
  useCount: number;
  expiresAt: string | null;
  notes: string;
  createdAt: string;
};

type PlanForm = {
  id: string;
  label: string;
  months: string;
  price: string;
};

type CouponForm = {
  planId: string;
  type: "percentage" | "amount";
  value: string;
  maxUses: string;
  expiresAt: string;
  notes: string;
};

const emptyPlanForm: PlanForm = { id: "", label: "", months: "1", price: "" };

const emptyCouponForm: CouponForm = {
  planId: "",
  type: "percentage",
  value: "",
  maxUses: "0",
  expiresAt: "",
  notes: "",
};

export function PlansAdmin() {
  const { ready: contentReady } = useAdminContent();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [couponSearch, setCouponSearch] = useState("");
  const [couponFilter, setCouponFilter] = useState("");
  const [tab, setTab] = useState<"plans" | "coupons">("plans");
  const { flash, notify } = useFlash();

  // প্ল্যান ফর্ম
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanRow | null>(null);
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlanForm);
  const [savingPlan, setSavingPlan] = useState(false);
  const [historyPlan, setHistoryPlan] = useState<{ plan: PlanRow; items: PriceChange[] } | null>(null);

  // কুপন ফর্ম
  const [showCouponForm, setShowCouponForm] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<CouponRow | null>(null);
  const [couponForm, setCouponForm] = useState<CouponForm>(emptyCouponForm);
  const [couponCode, setCouponCode] = useState("");
  const [savingCoupon, setSavingCoupon] = useState(false);

  const fetchPlans = async () => {
    const res = await apiFetch<{ items: PlanRow[] }>("/api/admin/plans");
    if (res.ok) setPlans(res.data.items);
    else setLoadError(res.message);
    setReady(true);
  };

  const fetchCoupons = async () => {
    const params = new URLSearchParams();
    const term = couponSearch.trim();
    if (term) params.set("search", term);
    if (couponFilter) params.set("active", couponFilter);
    const qs = params.toString();
    const res = await apiFetch<{ items: CouponRow[] }>(
      `/api/admin/plans/coupons${qs ? `?${qs}` : ""}`,
    );
    if (res.ok) setCoupons(res.data.items);
    else setLoadError(res.message);
  };

  useEffect(() => {
    void fetchPlans();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void fetchCoupons(), 400);
    return () => clearTimeout(timer);
  }, [couponSearch, couponFilter]);

  const startNewPlan = () => {
    setEditingPlan(null);
    setPlanForm(emptyPlanForm);
    setShowPlanForm(true);
  };

  const startEditPlan = (item: PlanRow) => {
    setEditingPlan(item);
    setPlanForm({
      id: item.id,
      label: item.label,
      months: String(item.months),
      price: String(item.price),
    });
    setShowPlanForm(true);
  };

  const openHistory = async (item: PlanRow) => {
    setHistoryPlan({ plan: item, items: item.priceHistory });
    const res = await apiFetch<{ items: PriceChange[] }>(
      `/api/admin/plans/${item.id}/price-history`,
    );
    if (res.ok) setHistoryPlan({ plan: item, items: res.data.items });
    else notify(res);
  };

  const handleSavePlan = async () => {
    setSavingPlan(true);
    const months = Number(planForm.months);
    const price = Number(planForm.price);
    if (!planForm.label.trim()) {
      notify({ ok: false, message: "প্ল্যানের নাম দিন" });
      setSavingPlan(false);
      return;
    }
    if (!Number.isInteger(months) || months < 1 || Number.isNaN(price) || price < 0) {
      notify({ ok: false, message: "সঠিক মেয়াদ ও মূল্য দিন" });
      setSavingPlan(false);
      return;
    }
    if (editingPlan) {
      const res = await apiFetch(`/api/admin/plans/${editingPlan.id}`, {
        method: "PATCH",
        body: { label: planForm.label.trim(), months, price },
      });
      if (!res.ok) {
        notify(res);
        setSavingPlan(false);
        return;
      }
      notify(
        { ok: true },
        price !== editingPlan.price
          ? "দাম বদলে নতুন সংস্করণ তৈরি হয়েছে — চলমান সাবস্ক্রিপশন পুরনো দামেই থাকবে"
          : "প্ল্যান হালনাগাদ হয়েছে",
      );
    } else {
      if (!planForm.id.trim()) {
        notify({ ok: false, message: "প্ল্যান আইডি দিন (যেমন 1m)" });
        setSavingPlan(false);
        return;
      }
      const res = await apiFetch("/api/admin/plans", {
        method: "POST",
        body: { id: planForm.id.trim(), label: planForm.label.trim(), months, price },
      });
      if (!res.ok) {
        notify(res);
        setSavingPlan(false);
        return;
      }
      notify({ ok: true }, "নতুন প্ল্যান তৈরি হয়েছে");
    }
    setShowPlanForm(false);
    setSavingPlan(false);
    await fetchPlans();
  };

  const handleDeletePlan = async (item: PlanRow) => {
    if (!confirm(`"${item.label}" প্ল্যানটি মুছতে চান?`)) return;
    const res = await apiFetch(`/api/admin/plans/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      notify({ ok: true }, "প্ল্যান মুছে ফেলা হয়েছে");
      await fetchPlans();
    } else {
      notify(res);
    }
  };

  const startNewCoupon = () => {
    setEditingCoupon(null);
    setCouponForm(emptyCouponForm);
    setCouponCode("");
    setShowCouponForm(true);
  };

  const startEditCoupon = (item: CouponRow) => {
    setEditingCoupon(item);
    setCouponForm({
      planId: item.planId,
      type: item.type,
      value: String(item.value),
      maxUses: String(item.maxUses),
      expiresAt: item.expiresAt ? item.expiresAt.slice(0, 16) : "",
      notes: item.notes,
    });
    setShowCouponForm(true);
  };

  const handleSaveCoupon = async () => {
    setSavingCoupon(true);
    const value = Number(couponForm.value);
    if (Number.isNaN(value) || value < 0) {
      notify({ ok: false, message: "সঠিক ছাড়ের পরিমাণ দিন" });
      setSavingCoupon(false);
      return;
    }
    const body = {
      planId: couponForm.planId,
      type: couponForm.type,
      value,
      maxUses: Number(couponForm.maxUses) || 0,
      expiresAt: couponForm.expiresAt ? new Date(couponForm.expiresAt).toISOString() : null,
      notes: couponForm.notes.trim(),
    };
    if (editingCoupon) {
      const res = await apiFetch(`/api/admin/plans/coupons/${editingCoupon._id}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) {
        notify(res);
        setSavingCoupon(false);
        return;
      }
      notify({ ok: true }, "কুপন হালনাগাদ হয়েছে");
    } else {
      if (!couponCode.trim()) {
        notify({ ok: false, message: "কুপন কোড দিতে হবে" });
        setSavingCoupon(false);
        return;
      }
      const res = await apiFetch("/api/admin/plans/coupons", {
        method: "POST",
        body: { code: couponCode.trim(), ...body },
      });
      if (!res.ok) {
        notify(res);
        setSavingCoupon(false);
        return;
      }
      notify({ ok: true }, "নতুন কুপন তৈরি হয়েছে");
    }
    setShowCouponForm(false);
    setSavingCoupon(false);
    await fetchCoupons();
  };

  const handleDeleteCoupon = async (item: CouponRow) => {
    if (!confirm(`"${item.code}" কুপনটি মুছতে চান?`)) return;
    const res = await apiFetch(`/api/admin/plans/coupons/${item._id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify({ ok: true }, "কুপন মুছে ফেলা হয়েছে");
      await fetchCoupons();
    } else {
      notify(res);
    }
  };

  if (!ready || !contentReady)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  const planLabelOf = (id: string) =>
    plans.find((p) => p.id === id)?.label ?? (id ? id : "সব প্ল্যান");

  const couponState = (item: CouponRow): "active" | "expired" | "usedup" => {
    if (item.maxUses > 0 && item.useCount >= item.maxUses) return "usedup";
    if (item.expiresAt && new Date(item.expiresAt).getTime() < Date.now())
      return "expired";
    return "active";
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">প্ল্যান ও মূল্য</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(plans.length)}টি প্ল্যান · {toBanglaNumber(coupons.length)}টি কুপন
          </p>
        </div>
        <button
          onClick={() => (tab === "plans" ? startNewPlan() : startNewCoupon())}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> {tab === "plans" ? "নতুন প্ল্যান" : "নতুন কুপন"}
        </button>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      <div className="mb-4 flex gap-2">
        {(["plans", "coupons"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === t
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:bg-muted"
            }`}
          >
            {t === "plans" ? <Tag size={14} /> : <Ticket size={14} />}
            {t === "plans" ? "প্ল্যান" : "ছাড় ও কুপন"}
          </button>
        ))}
      </div>

      {tab === "plans" ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">প্ল্যান</th>
                  <th className="px-4 py-3 font-medium">আইডি</th>
                  <th className="px-4 py-3 font-medium">মেয়াদ</th>
                  <th className="px-4 py-3 font-medium">মূল্য</th>
                  <th className="px-4 py-3 font-medium">সংস্করণ</th>
                  <th className="px-4 py-3 font-medium">দামের ইতিহাস</th>
                  <th className="px-4 py-3 font-medium" />
                </tr>
              </thead>
              <tbody>
                {plans.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">
                      এখনো কোনো প্ল্যান নাই। "নতুন প্ল্যান" বাটনে ক্লিক করে তৈরি করুন।
                    </td>
                  </tr>
                ) : (
                  plans.map((item) => (
                    <tr key={item._id} className="border-b border-border/50 last:border-0">
                      <td className="px-4 py-3 font-medium">{item.label}</td>
                      <td className="px-4 py-3 font-mono text-xs">{item.id}</td>
                      <td className="px-4 py-3">{toBanglaNumber(item.months)} মাস</td>
                      <td className="px-4 py-3 font-medium">{formatTaka(item.price)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                          {toBanglaNumber(item.version)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => void openHistory(item)}
                          className="flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <History size={13} />
                          {item.priceHistory.length > 0
                            ? `${toBanglaNumber(item.priceHistory.length)} বার বদল`
                            : "কোনো বদল নাই"}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => startEditPlan(item)}
                            className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs hover:bg-muted"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            onClick={() => void handleDeletePlan(item)}
                            className="flex items-center gap-1 rounded-lg border border-red-300 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            দাম বদলে দিলে নতুন সংস্করণ তৈরি হয় — আগে থেকে চালু সাবস্ক্রিপশন পুরনো দামেই থাকবে।
          </p>
        </>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                value={couponSearch}
                onChange={(e) => setCouponSearch(e.target.value)}
                placeholder="কুপন কোড খুঁজুন..."
                className={`${inputClass} pl-9`}
              />
            </div>
            <select
              value={couponFilter}
              onChange={(e) => setCouponFilter(e.target.value)}
              className={`${inputClass} w-auto`}
            >
              <option value="">সব অবস্থা</option>
              <option value="active">চালু</option>
              <option value="expired">মেয়াদ শেষ</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">কোড</th>
                  <th className="px-4 py-3 font-medium">প্রযোজ্য</th>
                  <th className="px-4 py-3 font-medium">ছাড়</th>
                  <th className="px-4 py-3 font-medium">ব্যবহার</th>
                  <th className="px-4 py-3 font-medium">মেয়াদ</th>
                  <th className="px-4 py-3 font-medium">অবস্থা</th>
                  <th className="px-4 py-3 font-medium" />
                </tr>
              </thead>
              <tbody>
                {coupons.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">
                      কোনো কুপন পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  coupons.map((item) => {
                    const state = couponState(item);
                    return (
                      <tr key={item._id} className="border-b border-border/50 last:border-0">
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs font-semibold">{item.code}</p>
                          {item.notes && (
                            <p className="text-[11px] text-muted-foreground">{item.notes}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">{planLabelOf(item.planId)}</td>
                        <td className="px-4 py-3 font-medium">
                          {item.type === "percentage"
                            ? `${toBanglaNumber(item.value)}%`
                            : `−${formatTaka(item.value)}`}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {toBanglaNumber(item.useCount)}
                          {item.maxUses > 0 ? ` / ${toBanglaNumber(item.maxUses)}` : " (সীমাহীন)"}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {item.expiresAt ? formatBanglaDate(item.expiresAt.slice(0, 10)) : "সদাচলু"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                              state === "active"
                                ? "bg-emerald-100 text-emerald-700"
                                : state === "expired"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {state === "active" ? "চালু" : state === "expired" ? "মেয়াদ শেষ" : "সীমা পূর্ণ"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => startEditCoupon(item)}
                              className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs hover:bg-muted"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              onClick={() => void handleDeleteCoupon(item)}
                              className="flex items-center gap-1 rounded-lg border border-red-300 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* প্ল্যান তৈরি / সম্পাদনা */}
      <Modal
        open={showPlanForm}
        title={editingPlan ? "প্ল্যান সম্পাদনা" : "নতুন প্ল্যান"}
        onClose={() => setShowPlanForm(false)}
      >
        <div className="space-y-3 text-sm">
          <Field
            label="প্ল্যান আইডি (যেমন 1m)"
            hint={editingPlan ? "আইডি পরিবর্তন করা যাবে না" : "পেমেন্ট সিস্টেম এই আইডি ব্যবহার করে"}
            htmlFor="plan-id"
          >
            <input
              id="plan-id"
              className={inputClass}
              value={planForm.id}
              disabled={!!editingPlan}
              onChange={(e) => setPlanForm({ ...planForm, id: e.target.value })}
            />
          </Field>
          <Field label="নাম" htmlFor="plan-label">
            <input
              id="plan-label"
              className={inputClass}
              value={planForm.label}
              onChange={(e) => setPlanForm({ ...planForm, label: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="মেয়াদ (মাস)" htmlFor="plan-months">
              <input
                id="plan-months"
                type="number"
                min={1}
                className={inputClass}
                value={planForm.months}
                onChange={(e) => setPlanForm({ ...planForm, months: e.target.value })}
              />
            </Field>
            <Field
              label="মূল্য (৳)"
              hint={
                editingPlan && Number(planForm.price) !== editingPlan.price
                  ? "বদলালে নতুন সংস্করণ তৈরি হবে"
                  : undefined
              }
              htmlFor="plan-price"
            >
              <input
                id="plan-price"
                type="number"
                min={0}
                className={inputClass}
                value={planForm.price}
                onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
              />
            </Field>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setShowPlanForm(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            বাতিল
          </button>
          <button
            onClick={() => void handleSavePlan()}
            disabled={savingPlan}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {savingPlan ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
          </button>
        </div>
      </Modal>

      {/* দামের পরিবর্তনের ইতিহাস */}
      <Modal
        open={historyPlan !== null}
        title={`দামের ইতিহাস${historyPlan ? ` — ${historyPlan.plan.label}` : ""}`}
        onClose={() => setHistoryPlan(null)}
      >
        {historyPlan && (
          <div className="space-y-3 text-sm">
            {historyPlan.items.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                কোনো দামের পরিবর্তন হয়নি — এখনও প্রথম সংস্করণ।
              </p>
            ) : (
              <ul className="space-y-2">
                {historyPlan.items.map((h, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2 text-xs"
                  >
                    <span className="whitespace-nowrap">
                      {formatTaka(h.fromPrice)} → <strong>{formatTaka(h.toPrice)}</strong>
                    </span>
                    <span className="text-right text-muted-foreground">
                      {h.changedBy} · {formatDateTime(new Date(h.changedAt).getTime())}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

      {/* কুপন তৈরি / সম্পাদনা */}
      <Modal
        open={showCouponForm}
        title={editingCoupon ? "কুপন সম্পাদনা" : "নতুন কুপন"}
        onClose={() => setShowCouponForm(false)}
      >
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="কুপন কোড"
              hint={editingCoupon ? "কোড পরিবর্তন করা যাবে না" : "যেমন WINTER25"}
              htmlFor="coupon-code"
            >
              <input
                id="coupon-code"
                className={inputClass}
                value={editingCoupon ? editingCoupon.code : couponCode}
                disabled={!!editingCoupon}
                onChange={(e) => setCouponCode(e.target.value)}
              />
            </Field>
            <Field label="প্রযোজ্য প্ল্যান" htmlFor="coupon-plan">
              <select
                id="coupon-plan"
                className={inputClass}
                value={couponForm.planId}
                onChange={(e) => setCouponForm({ ...couponForm, planId: e.target.value })}
              >
                <option value="">সব প্ল্যান</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ছাড়ের ধরন" htmlFor="coupon-type">
              <select
                id="coupon-type"
                className={inputClass}
                value={couponForm.type}
                onChange={(e) =>
                  setCouponForm({
                    ...couponForm,
                    type: e.target.value as CouponForm["type"],
                  })
                }
              >
                <option value="percentage">প্রতিশত ছাড়</option>
                <option value="amount">টাকায় ছাড়</option>
              </select>
            </Field>
            <Field
              label={couponForm.type === "percentage" ? "ছাড় (১–১০০)" : "ছাড়ের পরিমাণ (৳)"}
              htmlFor="coupon-value"
            >
              <input
                id="coupon-value"
                type="number"
                min={0}
                className={inputClass}
                value={couponForm.value}
                onChange={(e) => setCouponForm({ ...couponForm, value: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="সর্বোচ্চ ব্যবহার" hint="০ = সীমাহীন" htmlFor="coupon-max">
              <input
                id="coupon-max"
                type="number"
                min={0}
                className={inputClass}
                value={couponForm.maxUses}
                onChange={(e) => setCouponForm({ ...couponForm, maxUses: e.target.value })}
              />
            </Field>
            <Field label="মেয়াদ শেষ (ঐচ্ছিক)" htmlFor="coupon-exp">
              <input
                id="coupon-exp"
                type="datetime-local"
                className={inputClass}
                value={couponForm.expiresAt}
                onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })}
              />
            </Field>
          </div>
          <Field label="নোট (ঐচ্ছিক)" htmlFor="coupon-notes">
            <input
              id="coupon-notes"
              className={inputClass}
              value={couponForm.notes}
              onChange={(e) => setCouponForm({ ...couponForm, notes: e.target.value })}
            />
          </Field>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setShowCouponForm(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            বাতিল
          </button>
          <button
            onClick={() => void handleSaveCoupon()}
            disabled={savingCoupon}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {savingCoupon ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
