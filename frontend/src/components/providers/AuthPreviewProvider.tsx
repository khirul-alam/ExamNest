// frontend/src/components/providers/AuthPreviewProvider.tsx
"use client";

import { createContext, useContext, useEffect, useState } from "react";

// ⚠️ এটি শুধু ডিজাইন দেখার জন্য সাময়িক ব্যবস্থা।
// পরে Better Auth-এর আসল সেশন ও ভূমিকা (role) দিয়ে এটি বদলে ফেলা হবে।
// Admin প্রবেশের আসল সুরক্ষা ব্যাকএন্ডে প্রতিটি API-তে ভূমিকা যাচাই করে হবে।
type Role = "guest" | "user" | "admin";

type AuthPreviewValue = {
  isLoggedIn: boolean;
  isAdmin: boolean;
  // সংরক্ষিত অবস্থা পড়া শেষ হলে true হয়
  isReady: boolean;
  login: () => void;
  loginAsAdmin: () => void;
  logout: () => void;
};

const STORAGE_KEY = "examnest-preview-auth";
const AuthPreviewContext = createContext<AuthPreviewValue | null>(null);

export function AuthPreviewProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<Role>("guest");
  const [isReady, setIsReady] = useState(false);

  // পেজ রিফ্রেশের পরেও প্রিভিউ-লগইন মনে রাখার জন্য ব্রাউজার থেকে পড়া
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // পুরনো মান "1" মানে সাধারণ ব্যবহারকারী
      if (saved === "admin") setRole("admin");
      else if (saved === "user" || saved === "1") setRole("user");
    } catch {
      // ব্রাউজার অনুমতি না দিলে উপেক্ষা
    }
    setIsReady(true);
  }, []);

  const update = (next: Role) => {
    setRole(next);
    try {
      if (next === "guest") localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // উপেক্ষা
    }
  };

  return (
    <AuthPreviewContext.Provider
      value={{
        isLoggedIn: role !== "guest",
        isAdmin: role === "admin",
        isReady,
        login: () => update("user"),
        loginAsAdmin: () => update("admin"),
        logout: () => update("guest"),
      }}
    >
      {children}
    </AuthPreviewContext.Provider>
  );
}

export function useAuthPreview() {
  const ctx = useContext(AuthPreviewContext);
  if (!ctx) {
    throw new Error("useAuthPreview অবশ্যই AuthPreviewProvider-এর ভেতরে ব্যবহার করতে হবে");
  }
  return ctx;
}