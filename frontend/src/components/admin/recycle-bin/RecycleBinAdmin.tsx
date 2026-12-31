// frontend/src/components/admin/recycle-bin/RecycleBinAdmin.tsx
"use client";

// রিসাইকেল বিন: মুছে ফেলা টপিক ও MCQ-র তালিকা, পুনরুদ্ধার ও স্থায়ী মুছে ফেলা
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Search, Trash2, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { announceContentChange } from "@/lib/api/content-events";
import { FlashMessage, formatDateTime, inputClass, useFlash, Modal } from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits } from "@/lib/format";

type DeletedItem = {
  id: string;
  kind: "topic" | "mcq" | "subject" | "chapter";
  name: string;
  preview: string | null;
  deletedAt: string;
};

type RecycleListResult = {
  items: DeletedItem[];
  total: number;
  page: number;
  pageSize: number;
};

const KIND_LABELS: Record<string, string> = {
  topic: "টপিক",
  mcq: "MCQ",
  subject: "বিষয়",
  chapter: "অধ্যায়",
};

const KIND_BADGE: Record<string, string> = {
  topic: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  mcq: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  subject: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  chapter: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
};

export function RecycleBinAdmin() {
  const { ready: contentReady } = useAdminContent();
  const { flash, notify } = useFlash();

  const [items, setItems] = useState<DeletedItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);

  const [kindFilter, setKindFilter] = useState<"all" | "topic" | "mcq" | "subject" | "chapter">("all");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<"restore" | "purge" | "">("");
  const [pendingItem, setPendingItem] = useState<DeletedItem>({ id: "", kind: "topic", name: "", preview: null, deletedAt: "" });

  const fetchItems = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (kindFilter !== "all") qs.set("kind", kindFilter);
    qs.set("page", String(page));
    qs.set("pageSize", String(pageSize));
    const res = await apiFetch<RecycleListResult>(`/api/admin/recycle-bin?${qs.toString()}`);
    if (res.ok) {
      setItems(res.data.items);
      setTotal(res.data.total);
      setLoadError("");
    } else {
      setLoadError(res.message);
    }
    setLoading(false);
  }, [kindFilter, page, pageSize]);

  useEffect(() => {
    if (!contentReady) return;
    void fetchItems();
  }, [contentReady, fetchItems]);

  if (!contentReady) {
    return (
      <div className="flex flex-1 justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openConfirm = (action: "restore" | "purge", item: DeletedItem) => {
    setPendingAction(action);
    setPendingItem(item);
    setConfirmOpen(true);
  };

  const closeConfirm = () => {
    setConfirmOpen(false);
    setPendingAction("");
    setPendingItem({ id: "", kind: "topic", name: "", preview: null, deletedAt: "" });
  };

  const handleConfirm = useCallback(async () => {
    if (!pendingAction || !pendingItem.id) return;
    closeConfirm();
    setLoading(true);
    let res;
    if (pendingAction === "restore") {
      res = await apiFetch(`/api/admin/recycle-bin/${pendingItem.kind}/${pendingItem.id}/restore`, {
        method: "POST",
      });
    } else {
      res = await apiFetch(`/api/admin/recycle-bin/${pendingItem.kind}/${pendingItem.id}/purge`, {
        method: "POST",
      });
    }
    setLoading(false);
    if (res.ok) {
      notify(
        Promise.resolve({ ok: true }),
        pendingAction === "restore" ? "পুনরুদ্ধার করা হয়েছে" : "স্থায়ীভাবে মুছে ফেলা হয়েছে",
      );
      announceContentChange();
      void fetchItems();
    } else {
      setLoadError(res.message);
    }
  }, [pendingAction, pendingItem, notify, fetchItems]);

  const formatDeleted = (iso: string): string => {
    return formatDateTime(new Date(iso).getTime());
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">রিসাইকেল বিন</h1>
          <p className="text-sm text-muted-foreground">
            মুছে ফেলা টপিক ও MCQ-র তালিকা — মোট {toBanglaDigits(total)} টি আইটেম
          </p>
        </div>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      {/* ফিল্টার */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            placeholder="টপিক বা MCQ খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={kindFilter}
          onChange={(e) => {
            setKindFilter(e.target.value as "all" | "topic" | "mcq" | "subject" | "chapter");
            setPage(1);
          }}
          className={inputClass}
          style={{ width: "auto" }}
        >
          <option value="all">সব প্রকার</option>
          <option value="topic">টপিক</option>
          <option value="mcq">MCQ</option>
          <option value="subject">বিষয়</option>
          <option value="chapter">অধ্যায়</option>
        </select>
        <select
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(1);
          }}
          className={inputClass}
          style={{ width: "auto" }}
        >
          <option value={10}>প্রতি পৃষ্ঠায় ১০</option>
          <option value={20}>প্রতি পৃষ্ঠায় ২০</option>
          <option value={50}>প্রতি পৃষ্ঠায় ৫০</option>
          <option value={100}>প্রতি পৃষ্ঠায় ১০০</option>
        </select>
        <button
          onClick={() => void fetchItems()}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          ফিল্টার করুন
        </button>
      </div>

      {/* তালিকা */}
      {loading && items.length === 0 ? (
        <div className="flex flex-1 justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <Trash2 className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
          কোনো মুছে ফেলা আইটেম পাওয়া যায়নি।
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                    <Trash2 size={18} className="text-muted-foreground" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{item.name}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${KIND_BADGE[item.kind]}`}>
                        {KIND_LABELS[item.kind]}
                      </span>
                    </div>
                    {item.preview && (
                      <div className="text-xs text-muted-foreground truncate max-w-[400px]">
                        "{item.preview}"
                      </div>
                    )}
                    <div className="text-xs text-muted-foreground">
                      মুছে ফেলা: {formatDeleted(item.deletedAt)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openConfirm("restore", item)}
                    className="flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    <RefreshCw size={14} /> পুনরুদ্ধার
                  </button>
                  <button
                    onClick={() => openConfirm("purge", item)}
                    className="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
                  >
                    <Trash2 size={14} /> স্থায়ীভাবে মুছে ফেলুন
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* পেজিনেশন */}
      {total > 0 && (
        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            পৃষ্ঠা {toBanglaDigits(page)} / {toBanglaDigits(totalPages)}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40"
            >
              <ChevronLeft size={15} /> আগের
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40"
            >
              পরের <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* নিশ্চিতকরণ মোডাল */}
      <Modal open={confirmOpen} title={pendingAction === "restore" ? "পুনরুদ্ধার করতে চান?" : "স্থায়ীভাবে মুছে ফেলতে চান?"} onClose={closeConfirm}>
        <p className="mb-4 text-sm">
          "{pendingItem.name}" ({KIND_LABELS[pendingItem.kind]}) আইটেমটি
          {pendingAction === "restore" ? "পুনরুদ্ধার করলেই এটি আবার দৃশ্যমান হবে।" : "পুনরুদ্ধার করা যাবে না। নিশ্চিত হতে চান?"}
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={closeConfirm}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            বাতিল
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              pendingAction === "restore"
                ? "bg-emerald-600 text-white disabled:opacity-60 hover:bg-emerald-700"
                : "bg-red-600 text-white disabled:opacity-60 hover:bg-red-700"
            }`}
          >
            {loading ? "চালছে..." : pendingAction === "restore" ? "পুনরুদ্ধার করুন" : "হ্যাঁ, মুছে ফেলুন"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
