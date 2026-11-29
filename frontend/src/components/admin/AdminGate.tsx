// frontend/src/components/admin/AdminGate.tsx
"use client";

import { notFound } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuthPreview } from "@/components/providers/AuthPreviewProvider";

// অ্যাডমিন না হলে 404 দেখায় (প্যানেলের অস্তিত্বই বোঝা যায় না)।
// ⚠️ এটি শুধু প্রিভিউ। আসল সুরক্ষা ব্যাকএন্ডে প্রতিটি API-তে ভূমিকা যাচাই করে হবে।
export function AdminGate({ children }: { children: React.ReactNode }) {
  const { isReady, isAdmin } = useAuthPreview();

  if (!isReady) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) notFound();

  return <>{children}</>;
}