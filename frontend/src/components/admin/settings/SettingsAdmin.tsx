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
  });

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

  if (!contentReady || loading) {
    return (
      <div className="flex flex-1 justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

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

  return (
    <div className="mx-auto max-w-4xl">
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
          <h2 className="text-lg font-semibold">প্ল্যাটফর্ম নিয়মাবলী</h2>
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
          <p className="text-xs text-muted-foreground mt-2">
            * প্রতিটি পরীক্ষার ফলাফলে সেই সময়ের মান সংরক্ষিত থাকে।
          </p>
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
