// frontend/src/components/providers/ServiceWorkerProvider.tsx
"use client";

import { useEffect } from "react";

// PWA: শুধু প্রোডাকশন বিল্ডে service worker রিজিস্টার হবে (ডেভ মোডে না,
// নইলে Turbopack/HMR-এর সাথে ক্যাশের ধাক্কা হয়)।
export function ServiceWorkerProvider() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    };

    if (document.readyState === "complete") {
      register();
      return;
    }

    window.addEventListener("load", register);
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
