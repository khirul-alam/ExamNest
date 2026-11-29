// frontend/src/components/dev/AdminPreviewLogin.tsx
"use client";

import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { useAuthPreview } from "@/components/providers/AuthPreviewProvider";

// ⚠️ শুধু ডেভেলপমেন্টে Admin প্যানেল দেখার জন্য প্রিভিউ-প্রবেশ। পরে Better Auth-এর আসল লগইন আসবে।
export function AdminPreviewLogin() {
  const router = useRouter();
  const { isReady, isLoggedIn, isAdmin, login, loginAsAdmin, logout } = useAuthPreview();

  const status = !isReady
    ? "যাচাই চলছে..."
    : isAdmin
      ? "অ্যাডমিন হিসেবে প্রবেশ করা আছে"
      : isLoggedIn
        ? "সাধারণ ব্যবহারকারী হিসেবে প্রবেশ করা আছে"
        : "লগইন করা নেই";

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <ShieldCheck size={36} className="mx-auto mb-3 text-primary" />
      <h1 className="mb-1 font-display text-xl font-bold">Admin প্রিভিউ প্রবেশ</h1>
      <p className="mb-1 text-sm text-muted-foreground">শুধু ডেভেলপমেন্টে কাজ করে।</p>
      <p className="mb-6 text-sm">
        বর্তমান অবস্থা: <strong>{status}</strong>
      </p>

      <div className="flex flex-col gap-2">
        <button
          onClick={() => {
            loginAsAdmin();
            router.push("/admin");
          }}
          className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          অ্যাডমিন হিসেবে প্রবেশ করুন (প্রিভিউ)
        </button>
        <button
          onClick={() => {
            login();
            router.push("/");
          }}
          className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium hover:bg-muted"
        >
          সাধারণ ব্যবহারকারী হিসেবে প্রবেশ
        </button>
        <button
          onClick={() => {
            logout();
            router.push("/");
          }}
          className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          লগআউট
        </button>
      </div>
    </div>
  );
}