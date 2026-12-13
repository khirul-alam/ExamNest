// frontend/src/components/admin/AdminLoginForm.tsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, Mail } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { apiFetch } from "@/lib/api/client";
import { useSimpleForm } from "@/lib/useSimpleForm";
import { loginSchema } from "@/lib/validation";

// অ্যাডমিনের আসল লগইন (Better Auth, ইমেইল + পাসওয়ার্ড)। সফল হলে সেশন কুকি বসে এবং প্যানেল খোলে।
export function AdminLoginForm() {
  const router = useRouter();
  const form = useSimpleForm({ email: "", password: "" }, loginSchema);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.validate()) return;

    setLoading(true);
    setError("");
    const result = await apiFetch("/api/auth/sign-in/email", {
      method: "POST",
      body: { email: form.values.email.trim(), password: form.values.password },
    });

    if (!result.ok) {
      setLoading(false);
      // ভুল ইমেইল বা পাসওয়ার্ড (সার্ভার একই বার্তা দেয়, কোনটি ভুল তা জানায় না)
      setError(
        result.status === 401 || result.status === 400
          ? "ইমেইল বা পাসওয়ার্ড সঠিক নয়"
          : result.message,
      );
      return;
    }

    // লগইনের পর অ্যাডমিন কিনা প্যানেলের গেটই যাচাই করে (অ্যাডমিন না হলে 404 দেখাবে)
    router.push("/admin");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && (
        <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}
      <FormField
        label="ইমেইল"
        name="email"
        type="email"
        icon={Mail}
        placeholder="admin@email.com"
        autoComplete="email"
        value={form.values.email}
        onChange={(v) => form.setValue("email", v)}
        error={form.errors.email}
      />
      <FormField
        label="পাসওয়ার্ড"
        name="password"
        type="password"
        icon={Lock}
        placeholder="••••••••"
        autoComplete="current-password"
        value={form.values.password}
        onChange={(v) => form.setValue("password", v)}
        error={form.errors.password}
      />
      <SubmitButton loading={loading}>লগইন করুন</SubmitButton>
    </form>
  );
}