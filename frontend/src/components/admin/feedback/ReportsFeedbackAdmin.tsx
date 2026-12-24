// frontend/src/components/admin/feedback/ReportsFeedbackAdmin.tsx
"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, Eye, ExternalLink, Inbox } from "lucide-react";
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

type FeedbackStatus = "pending" | "reviewing" | "resolved" | "rejected";
type FeedbackKind = "error" | "feedback";
type FeedbackTarget = "mcq" | "topic" | "subject";

type FeedbackItem = {
  id: string;
  userId: string;
  name: string | null;
  email: string | null;
  kind: FeedbackKind;
  targetType: FeedbackTarget | null;
  targetId: string | null;
  targetLabel: string | null;
  description: string;
  screenshot: string | null;
  status: FeedbackStatus;
  statusNote: string | null;
  statusChangedAt: string | null;
  createdAt: string;
};

const statusLabels: Record<FeedbackStatus, string> = {
  pending: "অপেক্ষমাণ",
  reviewing: "রিভিউ",
  resolved: "সমাধান",
  rejected: "প্রত্যাখ্যান",
};

const statusBadge: Record<FeedbackStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  reviewing: "bg-blue-100 text-blue-700",
  resolved: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
};

const kindLabels: Record<FeedbackKind, string> = {
  error: "ভুল রিপোর্ট",
  feedback: "মতামত",
};

const kindBadge: Record<FeedbackKind, string> = {
  error: "bg-red-50 text-red-600",
  feedback: "bg-sky-50 text-sky-600",
};

const targetLabels: Record<FeedbackTarget, string> = {
  mcq: "প্রশ্ন",
  topic: "টপিক",
  subject: "বিষয়",
};

// লক্ষ্য অনুযায়ী সরাসরি সম্পাদনা পেজের লিংক
function targetLink(item: FeedbackItem): string | null {
  if (!item.targetType || !item.targetId) return null;
  switch (item.targetType) {
    case "mcq":
      return `/admin/mcq/${item.targetId}`;
    case "topic":
      return `/admin/topics/${item.targetId}`;
    case "subject":
      return `/admin/subjects/${item.targetId}`;
    default:
      return null;
  }
}

export function ReportsFeedbackAdmin() {
  const { ready: contentReady } = useAdminContent();
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [detail, setDetail] = useState<FeedbackItem | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const { flash, notify } = useFlash();

  const fetchItems = async () => {
    const params = new URLSearchParams();
    const term = search.trim();
    if (term) params.set("search", term);
    if (statusFilter) params.set("status", statusFilter);
    if (kindFilter) params.set("kind", kindFilter);
    const qs = params.toString();
    const res = await apiFetch<{ items: FeedbackItem[] }>(
      `/api/admin/feedback${qs ? `?${qs}` : ""}`,
    );
    if (res.ok) setItems(res.data.items);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    const timer = setTimeout(() => void fetchItems(), 400);
    return () => clearTimeout(timer);
  }, [search, statusFilter, kindFilter]);

  const openDetail = (item: FeedbackItem) => {
    setDetail(item);
    setNote("");
  };

  const closeDetail = () => setDetail(null);

  // অবস্থা বদল: pending → reviewing → resolved/rejected
  const changeStatus = async (status: FeedbackStatus) => {
    if (!detail) return;
    setSaving(true);
    const res = await apiFetch<{ item: FeedbackItem }>(
      `/api/admin/feedback/${encodeURIComponent(detail.id)}/status`,
      {
        method: "POST",
        body: JSON.stringify({
          status,
          ...(note.trim() ? { statusNote: note.trim() } : {}),
        }),
      },
    );
    setSaving(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, "অবস্থা বদলানো হয়েছে");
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
        <h1 className="font-display text-2xl font-bold">রিপোর্ট ও মতামত</h1>
        <p className="text-sm text-muted-foreground">
          {toBanglaDigits(items.length)}টি রিপোর্ট ও মতামত — শিক্ষার্থীদের পাঠানো
        </p>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
          {loadError}
        </p>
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
            placeholder="নাম, ইমেইল, বিবরণ বা লক্ষ্য দিয়ে খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className={`${inputClass} w-auto`}
        >
          <option value="">সব ধরন</option>
          <option value="error">ভুল রিপোর্ট</option>
          <option value="feedback">মতামত</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} w-auto`}
        >
          <option value="">সব অবস্থা</option>
          <option value="pending">অপেক্ষমাণ</option>
          <option value="reviewing">রিভিউ</option>
          <option value="resolved">সমাধান</option>
          <option value="rejected">প্রত্যাখ্যান</option>
        </select>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <Inbox size={28} className="mx-auto mb-3 opacity-50" />
          কোনো রিপোর্ট বা মতামত পাওয়া যায়নি।
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">ব্যবহারকারী</th>
                <th className="px-4 py-3 font-medium">ধরন</th>
                <th className="px-4 py-3 font-medium">লক্ষ্য</th>
                <th className="px-4 py-3 font-medium">বিবরণ</th>
                <th className="px-4 py-3 font-medium">তারিখ</th>
                <th className="px-4 py-3 font-medium">অবস্থা</th>
                <th className="px-4 py-3 font-medium">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => openDetail(item)}
                  className="cursor-pointer border-b border-border/50 last:border-0 hover:bg-muted/50"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium">{item.name || "— (নাম নাই)"}</p>
                    <p className="text-xs text-muted-foreground">{item.email || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-medium ${kindBadge[item.kind]}`}
                    >
                      {kindLabels[item.kind]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {item.targetType ? (
                      <span className="text-xs">
                        <span className="text-muted-foreground">
                          {targetLabels[item.targetType]}
                        </span>{" "}
                        {item.targetLabel || item.targetId || "—"}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="max-w-[240px] truncate text-xs text-muted-foreground">
                      {item.description || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {formatBanglaDate(item.createdAt.slice(0, 10))}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-medium ${statusBadge[item.status]}`}
                    >
                      {statusLabels[item.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetail(item);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      <Eye size={12} /> দেখুন
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* রিপোর্টের বিস্তারিত */}
      <Modal
        open={detail !== null}
        title="রিপোর্ট / মতামত বিস্তারিত"
        onClose={closeDetail}
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-muted-foreground">ব্যবহারকারী</p>
                <p className="font-medium">{detail.name || "— (নাম নাই)"}</p>
                <p className="text-muted-foreground">{detail.email || "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">ধরন</p>
                <p className="font-medium">{kindLabels[detail.kind]}</p>
              </div>
              <div>
                <p className="text-muted-foreground">তৈরি হয়েছে</p>
                <p className="font-medium">
                  {formatBanglaDate(detail.createdAt.slice(0, 10))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">বর্তমান অবস্থা</p>
                <p className="font-medium">
                  <span
                    className={`rounded px-1.5 py-0.5 text-xs ${statusBadge[detail.status]}`}
                  >
                    {statusLabels[detail.status]}
                  </span>
                </p>
              </div>
            </div>

            {detail.targetType && (
              <div className="rounded-lg bg-muted/60 p-3 text-xs">
                <p className="text-muted-foreground">
                  লক্ষ্য: {targetLabels[detail.targetType]}
                </p>
                <p className="font-medium">
                  {detail.targetLabel || detail.targetId || "—"}
                </p>
                {targetLink(detail) && (
                  <a
                    href={targetLink(detail)!}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    <ExternalLink size={12} /> সম্পাদনায় যান
                  </a>
                )}
              </div>
            )}

            <div>
              <p className="mb-1 text-xs text-muted-foreground">বিবরণ</p>
              <p className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-sm">
                {detail.description || "—"}
              </p>
            </div>

            {detail.screenshot && (
              <div>
                <p className="mb-1 text-xs text-muted-foreground">স্ক্রিনশট</p>
                <a href={detail.screenshot} target="_blank" rel="noreferrer">
                  <img
                    src={detail.screenshot}
                    alt="স্ক্রিনশট"
                    className="max-h-64 rounded-lg border border-border"
                  />
                </a>
              </div>
            )}

            {detail.statusNote && (
              <div>
                <p className="mb-1 text-xs text-muted-foreground">অবস্থার টীকা</p>
                <p className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-xs">
                  {detail.statusNote}
                </p>
              </div>
            )}

            <div className="border-t border-border pt-4">
              <Field
                label="টিকা (ঐচ্ছিক)"
                hint="অবস্থা বদলালে কারণ/নোট লিখে রাখতে পারেন"
              >
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  className={inputClass}
                  placeholder="যেমন: প্রশ্নটি ঠিক করেছি"
                />
              </Field>

              <div className="mt-3 flex flex-wrap gap-2">
                {detail.status === "pending" && (
                  <button
                    disabled={saving}
                    onClick={() => void changeStatus("reviewing")}
                    className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    রিভিউতে নিন
                  </button>
                )}
                {detail.status === "reviewing" && (
                  <>
                    <button
                      disabled={saving}
                      onClick={() => void changeStatus("resolved")}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      সমাধান হয়েছে
                    </button>
                    <button
                      disabled={saving}
                      onClick={() => void changeStatus("rejected")}
                      className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      প্রত্যাখ্যান
                    </button>
                  </>
                )}
                {(detail.status === "resolved" || detail.status === "rejected") && (
                  <button
                    disabled={saving}
                    onClick={() => void changeStatus("reviewing")}
                    className="rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
                  >
                    আবার রিভিউতে খুলুন
                  </button>
                )}
                {saving && <span className="text-xs text-muted-foreground">সংরক্ষণ হচ্ছে…</span>}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
