// frontend/src/components/admin/shared/ui.tsx
"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Outcome } from "@/components/admin/AdminContentProvider";
import { formatBanglaDate, toBanglaDigits } from "@/lib/format";
import { toLocalIsoDate } from "@/lib/notes";
import type { ContentStatus } from "@/lib/subjects-data";

// Admin-এর সব ফর্মের ইনপুটের সাধারণ সাজ
export const inputClass =
  "w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm outline-none focus:border-primary";

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
};

export function Field({ label, hint, error, htmlFor, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-xs text-red-500">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

const statusStyles: Record<ContentStatus, { text: string; className: string }> = {
  draft: { text: "Draft", className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
  published: { text: "প্রকাশিত", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  closed: { text: "বন্ধ", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
};

export function StatusBadge({ status }: { status: ContentStatus }) {
  const style = statusStyles[status];
  return (
    <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${style.className}`}>
      {style.text}
    </span>
  );
}

type ModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

export function Modal({ open, title, onClose, children }: ModalProps) {
  // Esc চাপলে বন্ধ
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-5"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="font-semibold">{title}</h3>
          <button
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="rounded p-1 text-muted-foreground hover:bg-muted"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type Flash = { tone: "ok" | "error"; text: string } | null;

// সফল বা ব্যর্থ হওয়ার ছোট বার্তা (৪ সেকেন্ড পর মুছে যায়)
export function useFlash() {
  const [flash, setFlash] = useState<Flash>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 4000);
    return () => clearTimeout(timer);
  }, [flash]);

  // সার্ভারে কাজ শেষ হলে বার্তা দেখায় এবং ফল ফেরত দেয় (Promise বা সরাসরি Outcome, দুটোই চলে)
  const notify = useCallback(async (pending: Outcome | Promise<Outcome>, okText?: string): Promise<Outcome> => {
    const outcome = await pending;
    if (outcome.ok) {
      if (okText) setFlash({ tone: "ok", text: okText });
    } else {
      setFlash({ tone: "error", text: outcome.message });
    }
    return outcome;
  }, []);

  return { flash, notify };
}

export function FlashMessage({ flash }: { flash: Flash }) {
  if (!flash) return null;
  return (
    <p
      role="status"
      className={`mb-3 rounded-lg px-3 py-2 text-sm ${
        flash.tone === "ok"
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
      }`}
    >
      {flash.text}
    </p>
  );
}

// "৩০ নভেম্বর ২০২৬, ০৯:৩৪"
export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return `${formatBanglaDate(toLocalIsoDate(timestamp))}, ${toBanglaDigits(time)}`;
}