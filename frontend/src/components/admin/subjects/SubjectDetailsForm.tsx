// frontend/src/components/admin/subjects/SubjectDetailsForm.tsx
"use client";

import { useState } from "react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { Field, FlashMessage, inputClass, useFlash } from "@/components/admin/shared/ui";
import { LIMITS, type AdminSubject, type SubjectAccess } from "@/lib/admin/content-store";

// প্যারেন্টে key={subject.slug} দেওয়া থাকে, তাই বিষয় বদলালে ফর্ম নতুন করে বসে
export function SubjectDetailsForm({ subject }: { subject: AdminSubject }) {
  const content = useAdminContent();
  const { flash, notify } = useFlash();

  const [form, setForm] = useState({
    name: subject.name,
    nameEn: subject.nameEn,
    description: subject.description,
    icon: subject.icon,
    color: subject.color,
    access: subject.access as SubjectAccess,
    active: subject.active,
  });

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((key) => form[key] !== subject[key]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    notify(content.updateSubject(subject.slug, form), "বিষয়ের তথ্য সংরক্ষিত হয়েছে");
  };

  return (
    <form onSubmit={handleSave} className="rounded-xl border border-border bg-card p-5">
      <h2 className="mb-4 font-semibold">বিষয়ের তথ্য</h2>
      <FlashMessage flash={flash} />

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="বাংলা নাম" htmlFor="sd-name">
          <input
            id="sd-name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className={inputClass}
          />
        </Field>
        <Field label="ইংরেজি নাম" htmlFor="sd-name-en">
          <input
            id="sd-name-en"
            value={form.nameEn}
            onChange={(e) => setForm((f) => ({ ...f, nameEn: e.target.value }))}
            className={inputClass}
          />
        </Field>

        <div className="md:col-span-2">
          <Field label="বিবরণ" htmlFor="sd-desc" hint={`সর্বোচ্চ ${LIMITS.description} অক্ষর`}>
            <textarea
              id="sd-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="আইকন (ইমোজি)" htmlFor="sd-icon">
          <input
            id="sd-icon"
            value={form.icon}
            onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
            className={inputClass}
            maxLength={LIMITS.icon}
          />
        </Field>
        <Field label="রঙ" htmlFor="sd-color">
          <input
            id="sd-color"
            type="color"
            value={form.color}
            onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
            className="h-10 w-full cursor-pointer rounded-lg border border-border bg-muted p-1"
          />
        </Field>

        <Field label="অ্যাক্সেস" htmlFor="sd-access">
          <select
            id="sd-access"
            value={form.access}
            onChange={(e) => setForm((f) => ({ ...f, access: e.target.value as SubjectAccess }))}
            className={inputClass}
          >
            <option value="free">ফ্রি</option>
            <option value="premium">প্রিমিয়াম</option>
          </select>
        </Field>

        <label className="flex cursor-pointer items-start gap-2 self-end rounded-lg border border-border px-3 py-2.5 text-sm">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
            className="mt-0.5 accent-[var(--primary)]"
          />
          <span>
            সক্রিয়
            <span className="block text-xs text-muted-foreground">
              বন্ধ করলে এই বিষয়ের সব অধ্যায় ও টপিক এই বিষয়ে লুকায় (টপিক অন্য বিষয়ে থাকলে সেখানে
              দেখা যায়)।
            </span>
          </span>
        </label>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="submit"
          disabled={!dirty}
          className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          সংরক্ষণ করুন
        </button>
        {dirty && (
          <button
            type="button"
            onClick={() =>
              setForm({
                name: subject.name,
                nameEn: subject.nameEn,
                description: subject.description,
                icon: subject.icon,
                color: subject.color,
                access: subject.access,
                active: subject.active,
              })
            }
            className="text-sm text-muted-foreground hover:underline"
          >
            পরিবর্তন বাতিল
          </button>
        )}
      </div>
    </form>
  );
}