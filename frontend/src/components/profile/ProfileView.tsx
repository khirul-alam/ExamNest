// frontend/src/components/profile/ProfileView.tsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Building2, CheckCircle2, Crown, Lock, Mail, User } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { useAuthPreview } from "@/components/providers/AuthPreviewProvider";
import { apiFetch } from "@/lib/api/client";
import { examTypes } from "@/lib/previous-questions-data";
import { toBanglaNumber } from "@/lib/pricing";
import { changePasswordSchema, profileSchema } from "@/lib/profile-validation";
import { usePremiumStatus } from "@/lib/usePremiumStatus";
import { useSimpleForm } from "@/lib/useSimpleForm";

export function ProfileView() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const { isLoggedIn, name, email } = useAuthPreview();
  const { premium, loaded } = usePremiumStatus();

  const planLabel = premium
    ? premium.isPremium
      ? "প্রিমিয়াম অ্যাকাউন্ট"
      : premium.isTrial
        ? "ফ্রি ট্রায়াল"
        : "ফ্রি প্ল্যান"
    : "লোড হচ্ছে…";

  const trialPercent = premium
    ? premium.isPremium
      ? 100
      : premium.isTrial
        ? Math.round(Math.max(0, Math.min(1, (premium.daysLeft ?? 0) / 7)) * 100)
        : 0
    : 0;

  const trialDaysLeft = premium?.isTrial ? (premium.daysLeft ?? 0) : null;

  const profile = useSimpleForm(
    {
      name: isLoggedIn ? name : "স্টুডেন্ট",
      phone: "",
      institution: "",
      targetExam: "",
      showOnLeaderboard: true,
    },
    profileSchema,
  );

  // সেশন লোড হলে সঠিক নাম প্রোফাইল ফর্মে বসবে (প্রথম render-এ শুধু নাম বসে থাকে)
  useEffect(() => {
    if (isLoggedIn && name) {
      profile.setValue("name", name);
    }
  }, [isLoggedIn, name]);

  const password = useSimpleForm(
    { currentPassword: "", newPassword: "", confirmPassword: "" },
    changePasswordSchema,
  );

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setSaveError(null);
    if (!profile.validate()) return;
    if (!isLoggedIn) {
      setSaveError("প্রোফাইল সংরক্ষণ করতে প্রথমে লগইন করুন");
      return;
    }
    setSaving(true);
    // সেশন নাম আপডেট (Better Auth update-user)। ফর্মের বাকি ফিল্ড এখনো শুধু যাচাই-উইজার্ড।
    const result = await apiFetch("/auth/update-user", {
      method: "POST",
      body: { name: profile.values.name },
    });
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.message || "সংরক্ষণ করা যায়নি");
      return;
    }
    setSaved(true);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChanged(false);
    setPasswordError(null);
    if (!password.validate()) return;
    if (!isLoggedIn) {
      setPasswordError("পাসওয়ার্ড বদলাতে প্রথমে লগইন করুন");
      return;
    }
    setChanging(true);
    const result = await apiFetch("/auth/change-password", {
      method: "POST",
      body: {
        currentPassword: password.values.currentPassword,
        newPassword: password.values.newPassword,
      },
    });
    setChanging(false);
    if (!result.ok) {
      setPasswordError(result.message || "পাসওয়ার্ড বদলানো যায়নি");
      return;
    }
    setPasswordChanged(true);
    password.setValue("currentPassword", "");
    password.setValue("newPassword", "");
    password.setValue("confirmPassword", "");
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold">প্রোফাইল</h1>
        <p className="text-sm text-muted-foreground">আপনার ব্যক্তিগত তথ্য ও নিরাপত্তা</p>
        {!isLoggedIn && (
          <p className="mt-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs">
            লগইন না করে তথ্য দেখা যাচ্ছে; সংরক্ষণ করতে লগইন করুন।
          </p>
        )}
      </div>

      {/* সাবস্ক্রিপশন */}
      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">সাবস্ক্রিপশন</h2>
            <p className="text-sm text-muted-foreground">
              বর্তমান প্ল্যান: <strong className="text-foreground">{planLabel}</strong>
              {trialDaysLeft !== null &&
                loaded &&
                ` · আর ${toBanglaNumber(trialDaysLeft)} দিন বাকি`}
            </p>
          </div>
          <Link
            href="/#pricing"
            className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:opacity-90"
          >
            <Crown size={15} /> প্রিমিয়াম নিন
          </Link>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${trialPercent}%` }} />
        </div>
      </section>

      {/* ব্যক্তিগত তথ্য */}
      <form
        onSubmit={handleProfileSubmit}
        noValidate
        className="mb-6 space-y-4 rounded-xl border border-border bg-card p-5"
      >
        <h2 className="font-semibold">ব্যক্তিগত তথ্য</h2>

        <FormField
          label="পুরো নাম"
          name="name"
          icon={User}
          autoComplete="name"
          value={profile.values.name}
          onChange={(v) => profile.setValue("name", v)}
          error={profile.errors.name}
        />

        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-medium">
            ইমেইল
          </label>
          <div className="relative">
            <Mail
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              id="email"
              value={email}
              readOnly
              className="w-full cursor-not-allowed rounded-lg border border-border bg-muted py-2.5 pl-9 pr-3 text-sm text-muted-foreground"
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">ইমেইল পরিবর্তন করা যায় না</p>
        </div>

        <FormField
          label="মোবাইল নম্বর (ঐচ্ছিক)"
          name="phone"
          type="tel"
          placeholder="017XXXXXXXX"
          autoComplete="tel"
          value={profile.values.phone}
          onChange={(v) => profile.setValue("phone", v)}
          error={profile.errors.phone}
        />

        <FormField
          label="প্রতিষ্ঠান (ঐচ্ছিক)"
          name="institution"
          icon={Building2}
          placeholder="যেমন: কোচিং সেন্টার বা বিশ্ববিদ্যালয়"
          value={profile.values.institution}
          onChange={(v) => profile.setValue("institution", v)}
          error={profile.errors.institution}
        />

        <div>
          <label htmlFor="targetExam" className="mb-1.5 block text-xs font-medium">
            লক্ষ্য পরীক্ষা
          </label>
          <select
            id="targetExam"
            value={profile.values.targetExam}
            onChange={(e) => profile.setValue("targetExam", e.target.value)}
            className="w-full rounded-lg border border-border bg-muted px-3 py-2.5 text-sm outline-none focus:border-primary"
          >
            <option value="">বেছে নিন</option>
            {examTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
            <option value="অন্যান্য">অন্যান্য</option>
          </select>
        </div>

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={profile.values.showOnLeaderboard}
            onChange={(e) => profile.setValue("showOnLeaderboard", e.target.checked)}
            className="mt-0.5 accent-[var(--primary)]"
          />
          <span>
            লিডারবোর্ডে আমার নাম দেখাও
            <span className="block text-xs text-muted-foreground">
              বন্ধ করলে আপনার নাম অন্যদের কাছে গোপন থাকবে।
            </span>
          </span>
        </label>

        {saved && (
          <p className="flex items-center gap-1.5 text-sm text-emerald-600">
            <CheckCircle2 size={15} /> নাম সংরক্ষণ হয়েছে; বাকি ফিল্ডগুলো এখনো শুধু যাচাই করা
          </p>
        )}
        {saveError && <p className="text-sm text-rose-600">{saveError}</p>}
        <SubmitButton loading={saving}>তথ্য সংরক্ষণ করুন</SubmitButton>
      </form>

      {/* পাসওয়ার্ড পরিবর্তন */}
      <form
        onSubmit={handlePasswordSubmit}
        noValidate
        className="space-y-4 rounded-xl border border-border bg-card p-5"
      >
        <h2 className="font-semibold">পাসওয়ার্ড পরিবর্তন</h2>

        <FormField
          label="বর্তমান পাসওয়ার্ড"
          name="currentPassword"
          type="password"
          icon={Lock}
          autoComplete="current-password"
          value={password.values.currentPassword}
          onChange={(v) => password.setValue("currentPassword", v)}
          error={password.errors.currentPassword}
        />
        <FormField
          label="নতুন পাসওয়ার্ড"
          name="newPassword"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          value={password.values.newPassword}
          onChange={(v) => password.setValue("newPassword", v)}
          error={password.errors.newPassword}
        />
        <PasswordStrength password={password.values.newPassword} />
        <FormField
          label="নতুন পাসওয়ার্ড আবার লিখুন"
          name="confirmPassword"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          value={password.values.confirmPassword}
          onChange={(v) => password.setValue("confirmPassword", v)}
          error={password.errors.confirmPassword}
        />

        {passwordChanged && (
          <p className="flex items-center gap-1.5 text-sm text-emerald-600">
            <CheckCircle2 size={15} /> পাসওয়ার্ড পরিবর্তন করা হয়েছে
          </p>
        )}
        {passwordError && <p className="text-sm text-rose-600">{passwordError}</p>}
        <SubmitButton loading={changing}>পাসওয়ার্ড বদলান</SubmitButton>
      </form>
    </div>
  );
}