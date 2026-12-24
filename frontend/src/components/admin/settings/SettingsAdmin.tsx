// frontend/src/components/admin/settings/SettingsAdmin.tsx
"use client";

// প্ল্যাটফর্ম সেটিংস অ্যাডমিন পেজ
import { useEffect, useState } from "react";
import { Loader2, Settings as SettingsIcon, Save } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { FlashMessage, inputClass, useFlash } from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";

type PlatformSettings = {
  email: string;
  phone: string;
  address: string;
  trialDays: number;
  passingMark: number;
  negativeMarking: number;
  corporateMinSeats: number;
  showFreePlan: boolean;
  showPremiumPlan: boolean;
  showCorporatePlan: boolean;
};

type Plan = {
  id: string;
  label: string;
  months: number;
  price: number;
};

export function SettingsAdmin() {
  const { ready: contentReady } = useAdminContent();
  const { flash, notify } = useFlash();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [form, setForm] = useState<PlatformSettings>({
    email: "",
    phone: "",
    address: "",
    trialDays: 7,
    passingMark: 40,
    negativeMarking: 0.25,
    corporateMinSeats: 20,
    showFreePlan: true,
    showPremiumPlan: true,
    showCorporatePlan: true,
  });

  const [plans, setPlans] = useState<Plan[]>([]);
  const [planPrices, setPlanPrices] = useState<Record<string, number>>({});
  const [planSaving, setPlanSaving] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!contentReady) return;
    setLoading(true);
    apiFetch<PlatformSettings>("/api/admin/settings").then((res) => {
      setLoading(false);
      if (res.ok) {
        setForm(res.data);
        setLoadError("");
      } else {
        setLoadError(res.message);
      }
    });
  }, [contentReady]);

  useEffect(() => {
    if (!contentReady) return;
    apiFetch<{ items: Plan[] }>("/api/admin/plans").then((res) => {
      if (res.ok) {
        const initial: Record<string, number> = {};
        res.data.items.forEach((p) => {
          initial[p.id] = p.price;
        });
        setPlans(res.data.items);
        setPlanPrices(initial);
      }
    });
  }, [contentReady]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch<PlatformSettings>("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify(form),
    });
    setSaving(false);
    if (res.ok) {
      setForm(res.data);
      notify(Promise.resolve(res), "সেটিংস সফলভাবে সংরক্ষিত হয়েছে");
    } else {
      notify(Promise.resolve(res), "ত্রুটি ঘটেছে");
    }
  }

  async function updatePlanPrice(planId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const value = Number(e.target.value);
    setPlanPrices((prev) => ({ ...prev, [planId]: value }));

    setPlanSaving((prev) => ({ ...prev, [planId]: true }));
    try {
      const res = await apiFetch<Plan>(`/api/admin/plans/${planId}`, {
        method: "PATCH",
        body: JSON.stringify({ price: value }),
      });
      if (res.ok) {
        setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, price: value } : p)));
      } else {
        notify(Promise.resolve(res), `প্ল্যান "${planId}" এর দাম আপডেট করতে সমস্যা`);
        setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, price: planPrices[planId] ?? p.price } : p)));
      }
    } finally {
      setPlanSaving((prev) => ({ ...prev, [planId]: false }));
    }
  }

  if (!contentReady || loading) {
    return (
      <div className="flex flex-1 justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">সেটিংস</h1>
          <p className="text-sm text-muted-foreground">প্ল্যাটফর্মের সাধারণ তথ্য ও নিয়মের সেটিংস।</p>
        </div>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <SettingsIcon size={20} className="text-primary" /> যোগাযোগের তথ্য
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">সহায়তা ইমেইল</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">যোগাযোগের ফোন নম্বর</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium">ঠিকানা</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                required
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold">প্ল্যাটফর্ম নিয়মাবলী ও প্ল্যান দৃশ্যমানতা</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">ফ্রি ট্রায়াল দিন সংখ্যা</label>
              <input
                type="number"
                value={form.trialDays}
                onChange={(e) => setForm({ ...form, trialDays: Number(e.target.value) })}
                required
                min={0}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">সাধারণ পাস মার্ক (%)</label>
              <input
                type="number"
                value={form.passingMark}
                onChange={(e) => setForm({ ...form, passingMark: Number(e.target.value) })}
                required
                min={0}
                max={100}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">নেগেটিভ মার্কিং (প্রতি ভুল উত্তরে)</label>
              <input
                type="number"
                step="0.05"
                value={form.negativeMarking}
                onChange={(e) => setForm({ ...form, negativeMarking: Number(e.target.value) })}
                required
                min={0}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">কর্পোরেট ন্যূনতম আসন</label>
              <input
                type="number"
                value={form.corporateMinSeats}
                onChange={(e) => setForm({ ...form, corporateMinSeats: Number(e.target.value) })}
                required
                min={1}
                className={inputClass}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-border mt-4">
            <h3 className="text-sm font-semibold mb-3">পাবলিক প্রাইসিং পেজে প্ল্যান প্রদর্শন টগল</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-sm font-medium">ফ্রি প্ল্যান দেখাও</span>
                <input
                  type="checkbox"
                  checked={form.showFreePlan}
                  onChange={(e) => setForm({ ...form, showFreePlan: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-sm font-medium">প্রিমিয়াম প্ল্যান দেখাও</span>
                <input
                  type="checkbox"
                  checked={form.showPremiumPlan}
                  onChange={(e) => setForm({ ...form, showPremiumPlan: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-sm font-medium">কর্পোরেট প্ল্যান দেখাও</span>
                <input
                  type="checkbox"
                  checked={form.showCorporatePlan}
                  onChange={(e) => setForm({ ...form, showCorporatePlan: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground mt-2">
            * প্রতিটি পরীক্ষার ফলাফলে সেই সময়ের মান সংরক্ষিত থাকে।
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            প্ল্যানের দাম
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="pb-3 text-muted-foreground">প্ল্যান</th>
                  <th className="pb-3 text-muted-foreground text-right">মেয়াদ</th>
                  <th className="pb-3 text-muted-foreground text-right">দাম (টাকা)</th>
                  <th className="pb-3 text-muted-foreground">অভ্যন্তরীণ নোট</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((plan) => (
                  <tr key={plan.id} className="border-b border-border last:border-0">
                    <td className="py-3">{plan.label}</td>
                    <td className="py-3 text-right">{plan.months} মাস</td>
                    <td className="py-3 text-right">
                      <input
                        type="number"
                        value={planPrices[plan.id] ?? plan.price}
                        onChange={(e) => updatePlanPrice(plan.id, e)}
                        disabled={planSaving[plan.id]}
                        min={0}
                        className={inputClass}
                      />
                    </td>
                    <td className="py-3 text-muted-foreground text-xs">
                      দাম বদলালে পুরনো রেকর্ড সেভ হয়
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {plans.length === 0 && (
            <p className="text-muted-foreground text-sm">প্ল্যান পাওয়া যায়নি।</p>
          )}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground shadow transition hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            পরিবর্তন সংরক্ষণ করুন
          </button>
        </div>
      </form>
    </div>
  );
}
