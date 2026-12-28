// frontend/src/components/auth/LoginForm.tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { KeyRound, Lock, Mail, Phone } from "lucide-react";
import { FormField } from "./FormField";
import { SubmitButton } from "./SubmitButton";
import { useSimpleForm } from "@/lib/useSimpleForm";
import { loginSchema, otpSchema, phoneLoginSchema } from "@/lib/validation";
import { useAuthPreview } from "@/components/providers/AuthPreviewProvider";
import { signInEmail, signInGoogle } from "@/lib/auth";

type Method = "email" | "phone";

// Google-এর চেনা মাল্টি-কালার লোগো (inline SVG)
function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-.6 3.2-2.8 5.4-6 5.4a7 7 0 1 1 4-12.8V12h-4a12 12 0 1 0 0 24c7 0 12-5 12-12V24h6c.2-.9.3-1.8.4-2.7-1 .4-1.8.7-2.8.8Z" />
      <path fill="#FF3D00" d="M24 44c5 0 9.4-1.8 12.6-5l-9-7a9.9 9.9 0 0 1-3.6 3.9V35h-8v4h.3c2.6 2 6 3.5 9.7 3.5Z" />
      <path fill="#4CAF50" d="M43.6 20.1H42V20H24v8h11.3a7 7 0 0 1-1.9 4.6l8.2 6.4C42.4 35.3 44 30.7 44 24c-.3-.9-.5-1.9-.8-2.8Z" />
      <path fill="#1976D2" d="M24 44c-3.7 0-7-1.2-9.7-3.5L5.3 47A24 24 0 0 1 4 24v-4h8v4h.3a9.9 9.9 0 0 1 7.4 9.6Z" />
    </svg>
  );
}

export function LoginForm() {
  const router = useRouter();
  const { refresh } = useAuthPreview();
  const [method, setMethod] = useState<Method>("email");
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  // ইমেইল + পাসওয়ার্ড ফর্ম
  const emailForm = useSimpleForm({ email: "", password: "" }, loginSchema);

  // ফোন + OTP ফর্ম (দুই ধাপ: নম্বর দেওয়া, তারপর কোড)
  const phoneForm = useSimpleForm({ phone: "" }, phoneLoginSchema);
  const otpForm = useSimpleForm({ otp: "" }, otpSchema);
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // OTP আবার পাঠানোর কাউন্টডাউন (৬০ সেকেন্ড)
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // আসল Better Auth লগইন: সফল হলে সেশন কুকি বসে এবং প্রোভাইডার রিফ্রেশ করে
  const finishLogin = async (email: string, password: string) => {
    setLoading(true);
    setServerError("");
    const result = await signInEmail(email, password);
    if (!result.ok) {
      setLoading(false);
      setServerError(result.error ?? "লগইন ব্যর্থ হয়েছে");
      return;
    }
    await refresh();
    router.push("/dashboard");
  };

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailForm.validate()) return;
    void finishLogin(emailForm.values.email.trim(), emailForm.values.password);
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneForm.validate()) return;
    // TODO: ব্যাকএন্ডে OTP পাঠানোর API কল হবে
    setOtpSent(true);
    setCooldown(60);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpForm.validate()) return;
    // ফোন + OTP লগইন এখনও ব্যাকএন্ডে যুক্ত হয়নি; ইমেইল পদ্ধতি ব্যবহার করুন
    setServerError("ফোন + OTP লগইন এখনও চালু হয়নি। ইমেইল দিয়ে লগইন করুন।");
    setOtpSent(false);
  };

  return (
    <div>
      {/* লগইন পদ্ধতি বাছাই */}
      <div className="mb-5 flex rounded-lg border border-border bg-muted p-1">
        {(
          [
            { id: "email", label: "ইমেইল", icon: Mail },
            { id: "phone", label: "ফোন + OTP", icon: Phone },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setMethod(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium transition-colors ${
              method === id
                ? "bg-card text-primary shadow"
                : "text-muted-foreground"
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {method === "email" && (
        <form onSubmit={handleEmailSubmit} className="space-y-4" noValidate>
          {serverError && (
            <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {serverError}
            </p>
          )}
          <FormField
            label="ইমেইল"
            name="email"
            type="email"
            icon={Mail}
            placeholder="example@email.com"
            autoComplete="email"
            value={emailForm.values.email}
            onChange={(v) => emailForm.setValue("email", v)}
            error={emailForm.errors.email}
          />
          <FormField
            label="পাসওয়ার্ড"
            name="password"
            type="password"
            icon={Lock}
            placeholder="••••••••"
            autoComplete="current-password"
            value={emailForm.values.password}
            onChange={(v) => emailForm.setValue("password", v)}
            error={emailForm.errors.password}
          />
          <div className="text-right">
            <Link
              href="/forgot-password"
              className="text-xs text-primary hover:underline"
            >
              পাসওয়ার্ড ভুলে গেছেন?
            </Link>
          </div>
          <SubmitButton loading={loading}>লগইন করুন</SubmitButton>
        </form>
      )}

      {method === "phone" && !otpSent && (
        <form onSubmit={handleSendOtp} className="space-y-4" noValidate>
          <FormField
            label="মোবাইল নম্বর"
            name="phone"
            type="tel"
            icon={Phone}
            placeholder="017XXXXXXXX"
            autoComplete="tel"
            value={phoneForm.values.phone}
            onChange={(v) => phoneForm.setValue("phone", v)}
            error={phoneForm.errors.phone}
            hint="এই নম্বরে একটি ৬ সংখ্যার কোড পাঠানো হবে"
          />
          <SubmitButton>OTP পাঠান</SubmitButton>
        </form>
      )}

      {method === "phone" && otpSent && (
        <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
          <p className="text-sm text-muted-foreground">
            <span className="font-mono">{phoneForm.values.phone}</span> নম্বরে
            কোড পাঠানো হয়েছে।
          </p>
          <FormField
            label="OTP কোড"
            name="otp"
            icon={KeyRound}
            placeholder="______"
            autoComplete="one-time-code"
            value={otpForm.values.otp}
            onChange={(v) => otpForm.setValue("otp", v)}
            error={otpForm.errors.otp}
          />
          <SubmitButton loading={loading}>যাচাই করে লগইন করুন</SubmitButton>
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setOtpSent(false)}
              className="text-muted-foreground hover:underline"
            >
              নম্বর বদলান
            </button>
            <button
              type="button"
              disabled={cooldown > 0}
              onClick={() => setCooldown(60)}
              className="text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              {cooldown > 0 ? `আবার পাঠান (${cooldown}s)` : "আবার পাঠান"}
            </button>
          </div>
        </form>
      )}

      {/* Google দিয়ে লগইন */}
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
        <div className="h-px flex-1 bg-border" /> অথবা{" "}
        <div className="h-px flex-1 bg-border" />
      </div>
      <button
        type="button"
        onClick={async () => {
          setServerError("");
          const result = await signInGoogle(
            window.location.origin + "/dashboard",
            window.location.origin + "/login"
          );
          if (!result.ok) setServerError(result.error ?? "Google লগইন ব্যর্থ হয়েছে");
        }}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-card py-2.5 text-sm font-medium transition-colors hover:bg-muted"
      >
        <GoogleIcon />
        Google দিয়ে লগইন
      </button>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        নতুন ব্যবহারকারী?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          রেজিস্ট্রেশন করুন
        </Link>
      </p>
    </div>
  );
}