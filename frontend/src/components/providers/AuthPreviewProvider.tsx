// frontend/src/components/providers/AuthPreviewProvider.tsx
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { getSession, signOut } from "@/lib/auth";

type AuthPreviewValue = {
  isLoggedIn: boolean;
  isAdmin: boolean;
  isReady: boolean;
  // সেশনে থাকা ব্যবহারকারীর নাম, ইমেইল ও রোল
  name: string;
  email: string;
  role: string;
  // লগইন/রেজিস্ট্রেশন সফল হলে স্টেট হালনাগাদ করতে
  refresh: () => Promise<void>;
  // আসল লগইন পেজে পাঠানোর সহায়ক
  login: () => void;
  loginAsAdmin: () => void;
  logout: () => Promise<void>;
};

const AuthPreviewContext = createContext<AuthPreviewValue | null>(null);

// আসল Better Auth সেশন (কুকি) পড়ে স্টেট বজায় রাখে।
// ডেমো localStorage-ভিত্তিক প্রিভিউ মোডের পরিবর্তে এখন সার্ভারের সেশনই নির্দেশক।
export function AuthPreviewProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [isReady, setIsReady] = useState(false);

  const refresh = useCallback(async () => {
    const session = await getSession();
    setUser(
      session
        ? { name: session.user.name, email: session.user.email, role: session.user.role ?? "user" }
        : null,
    );
  }, []);

  useEffect(() => {
    let active = true;
    getSession()
      .then((session) => {
        if (!active) return;
        setUser(
          session
            ? { name: session.user.name, email: session.user.email, role: session.user.role ?? "user" }
            : null,
        );
      })
      .finally(() => {
        if (active) setIsReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const logout = async () => {
    await signOut();
    setUser(null);
  };

  // প্রিভিউ বাটনের জন্য: আসল লগইন পেজে নিয়ে যায়
  const login = () => router.push("/login");
  const loginAsAdmin = () => router.push("/admin-login");

  return (
    <AuthPreviewContext.Provider
      value={{
        isLoggedIn: user !== null,
        isAdmin: user?.role === "super_admin" || user?.role === "content_admin",
        isReady,
        name: user?.name ?? "",
        email: user?.email ?? "",
        role: user?.role ?? "guest",
        refresh,
        login,
        loginAsAdmin,
        logout,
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
