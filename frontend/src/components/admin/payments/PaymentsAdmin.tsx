// frontend/src/components/admin/payments/PaymentsAdmin.tsx
"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, CheckCircle2, XCircle, RotateCcw, Wallet } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import {
  Field,
  inputClass,
  useFlash,
  FlashMessage,
  Modal,
} from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits, formatBanglaDate } from "@/lib/format";

type PaymentStatus = "pending" | "paid" | "failed" | "cancelled";

type PaymentItem = {
  providerOrderId: string;
  planId: string;
  amount: number;
  status: PaymentStatus;
  provider: string;
  createdAt: string;
  paidAt?: string | null;
  name?: string | null;
  email?: string | null;
  userId: string;
};

const statusLabels: Record<PaymentStatus, string> = {
  pending: "অপেক্ষমাণ",
  paid: "পরিশোধিত",
  failed: "ব্যর্থ",
  cancelled: "বাতিল",
};

const statusBadge: Record<PaymentStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-700",
  cancelled: "bg-slate-100 text-slate-600",
};

const providerLabels: Record<string, string> = {
  mock: "মক",
  sslcommerz: "SSLCommerz",
  bkash: "bKash",
};

export function PaymentsAdmin() {
  const { ready: contentReady } = useAdminContent();
  const [items, setItems] = useState<PaymentItem[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [detail, setDetail] = useState<PaymentItem | null>(null);
  const { flash, notify } = useFlash();

  const fetchItems = async () => {
    const params = new URLSearchParams();
    const term = search.trim();
    if (term) params.set("search", term);
    if (statusFilter) params.set("status", statusFilter);
    if (providerFilter) params.set("provider", providerFilter);
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    const qs = params.toString();
    const res = await apiFetch<{ items: PaymentItem[] }>(
      `/api/admin/payments${qs ? `?${qs}` : ""}`,
    );
    if (res.ok) setItems(res.data.items);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    const timer = setTimeout(() => void fetchItems(), 400);
    return () => clearTimeout(timer);
  }, [search, statusFilter, providerFilter, fromDate, toDate]);

  const openDetail = (item: PaymentItem) => setDetail(item);

  const closeDetail = () => setDetail(null);

  // পরিশোধিত (pending → paid) করা: শুধু pending-এর অর্ডার
  const handleConfirm = async () => {
    if (!detail) return;
    const res = await apiFetch(
      `/api/admin/payments/orders/${encodeURIComponent(detail.providerOrderId)}/confirm`,
      { method: "POST" },
    );
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, "পরিশোধিত হয়েছে");
    setDetail(null);
    void fetchItems();
  };

  if (!ready || !contentReady)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5">
        <h1 className="font-display text-2xl font-bold">পেমেন্ট</h1>
        <p className="text-sm text-muted-foreground">
          {toBanglaDigits(items.length)}টি অর্ডার — সফল, ব্যর্থ ও বাতিল
        </p>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম, ইমেইল বা অর্ডার আইডি দিয়ে খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} w-auto`}
        >
          <option value="">সব অবস্থা</option>
          <option value="pending">অপেক্ষমাণ</option>
          <option value="paid">পরিশোধিত</option>
          <option value="failed">ব্যর্থ</option>
          <option value="cancelled">বাতিল</option>
        </select>
        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          className={`${inputClass} w-auto`}
        >
          <option value="">সব পদ্ধতি</option>
          <option value="mock">মক</option>
          <option value="sslcommerz">SSLCommerz</option>
          <option value="bkash">bKash</option>
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className={inputClass}
          aria-label="তারিখ (থেকে)"
        />
        <span className="text-xs text-muted-foreground">থেকে</span>
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className={inputClass}
          aria-label="তারিখ (পর্যন্ত)"
        />
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">ব্যবহারকারী</th>
                <th className="px-4 py-3 font-medium">অর্ডার</th>
                <th className="px-4 py-3 font-medium">পরিমাণ</th>
                <th className="px-4 py-3 font-medium">পদ্ধতি</th>
                <th className="px-4 py-3 font-medium">তারিখ</th>
                <th className="px-4 py-3 font-medium">অবস্থা</th>
                <th className="px-4 py-3 font-medium">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.providerOrderId}
                  onClick={() => openDetail(item)}
                  className="cursor-pointer border-b border-border/50 last:border-0 hover:bg-muted/50"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium">{item.name || "— (নাম নাই)"}</p>
                    <p className="text-xs text-muted-foreground">{item.email || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs text-muted-foreground">{item.planId}</span>
                    <p className="text-xs text-muted-foreground">{item.providerOrderId.slice(0, 8)}…</p>
                  </td>
                  <td className="px-4 py-3">{toBanglaDigits(item.amount)} টাকা</td>
                  <td className="px-4 py-3">{providerLabels[item.provider] || item.provider}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {formatBanglaDate(item.createdAt.slice(0, 10))}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`flex items-center gap-1.5`}>
                      <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${statusBadge[item.status]}`}>
                        {statusLabels[item.status]}
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {item.status === "pending" ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(item);
                        }}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                      >
                        পরিশোধ
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* অর্ডারের বিস্তারিত */}
      <Modal
        open={detail !== null}
        title="পেমেন্ট অর্ডার বিস্তারিত"
        onClose={closeDetail}
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-lg font-semibold">
                {detail.name || "— (নাম নাই)"} <span className="text-xs text-muted-foreground">{detail.email || ""}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-muted-foreground">প্ল্যান</p>
                <p className="font-medium">{detail.planId}</p>
              </div>
              <div>
                <p className="text-muted-foreground">পরিমাণ</p>
                <p className="font-medium">{toBanglaDigits(detail.amount)} টাকা</p>
              </div>
              <div>
                <p className="text-muted-foreground">পদ্ধতি</p>
                <p className="font-medium">{providerLabels[detail.provider] || detail.provider}</p>
              </div>
              <div>
                <p className="text-muted-foreground">অবস্থা</p>
                <p className="font-medium">{statusLabels[detail.status]}</p>
              </div>
              <div>
                <p className="text-muted-foreground">তৈরি হয়েছে</p>
                <p className="font-medium">{formatBanglaDate(detail.createdAt.slice(0, 10))}</p>
              </div>
              <div>
                <p className="text-muted-foreground">পরিশোধিত হয়েছে</p>
                <p className="font-medium">
                  {detail.paidAt ? formatBanglaDate(detail.paidAt.slice(0, 10)) : "—"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              {detail.status === "pending" ? (
                <button
                  onClick={() => void handleConfirm()}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 size={13} /> পরিশোধ করুন
                </button>
              ) : (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <RotateCcw size={13} /> বাস্তবে পরিশোধিত হয়েছে না
                </span>
              )}
              {detail.status === "failed" && (
                <span className="flex items-center gap-1.5 text-xs text-red-600">
                  <XCircle size={13} /> প্রয়োজনীয় পয়েন্টেন্ড
                </span>
              )}
              {detail.status === "cancelled" && (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Wallet size={13} /> অর্ডার বাতিল
                </span>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
