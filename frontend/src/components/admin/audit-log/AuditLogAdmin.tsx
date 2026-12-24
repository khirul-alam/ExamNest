// frontend/src/components/admin/audit-log/AuditLogAdmin.tsx
"use client";

// অডিট লগ পেজ: কে কখন কী বদলেছেন — আগের ও নতুন মান পাশাপাশি
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, History, Loader2, Search } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { FlashMessage, formatDateTime, inputClass, useFlash } from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits } from "@/lib/format";

// --- API-র ধরন (backend audit-log.service.ts-এর সাথে মিল) ---
type AuditLogEntry = {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
};

type AuditListResult = {
  logs: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
};

// অ্যাকশন-কোড থেকে বাংলা নাম
const ACTION_LABELS: Record<string, string> = {
  "plan.price_change": "দাম বদল",
  "mcq.update": "MCQ পরিবর্তন",
  "mcq.create": "MCQ তৈরি",
  "mcq.delete": "MCQ মোছা",
  "topic.update": "টপিক পরিবর্তন",
  "topic.delete": "টপিক মোছা",
  "topic.close": "টপিক বন্ধ",
  "admin.role_change": "ভূমিকা বদল",
  "admin.session_revoke": "সেশন বাতিল",
  "feedback.setStatus": "রিপোর্টের অবস্থা বদল",
};

// ভূমিকার বাংলা নাম
const ROLE_LABELS: Record<string, string> = {
  user: "ইউজার",
  super_admin: "Super Admin",
  content_admin: "Content Admin",
};

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

// Mixed মানকে পড়ানোর মতো করে দেখানো
function valueText(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function AuditLogAdmin() {
  const { ready: contentReady } = useAdminContent();
  const { flash, notify } = useFlash();

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (actionFilter !== "all") qs.set("action", actionFilter);
    if (entityFilter !== "all") qs.set("entityType", entityFilter);
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    qs.set("page", String(page));
    qs.set("pageSize", String(pageSize));
    const res = await apiFetch<AuditListResult>(`/api/admin/audit-logs?${qs.toString()}`);
    if (res.ok) {
      setLogs(res.data.logs);
      setTotal(res.data.total);
      setLoadError("");
    } else {
      setLoadError(res.message);
    }
    setLoading(false);
  }, [search, actionFilter, entityFilter, from, to, page, pageSize]);

  useEffect(() => {
    if (!contentReady) return;
    void fetchLogs();
  }, [contentReady, fetchLogs]);

  if (!contentReady) {
    return (
      <div className="flex flex-1 justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Audit Log</h1>
          <p className="text-sm text-muted-foreground">
            কে, কখন, কী বদলেছেন তার সম্পূর্ণ ইতিহাস — মোট {toBanglaDigits(total)} টি রেকর্ড
          </p>
        </div>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      {/* ফিল্টারসমূহ */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="ইমেইল, অ্যাকশন বা এন্টিটি খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          className={inputClass}
          style={{ width: "auto" }}
        >
          <option value="all">সব অ্যাকশন</option>
          {Object.entries(ACTION_LABELS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={entityFilter}
          onChange={(e) => {
            setEntityFilter(e.target.value);
            setPage(1);
          }}
          className={inputClass}
          style={{ width: "auto" }}
        >
          <option value="all">সব এন্টিটি</option>
          <option value="plan">দাম / প্ল্যান</option>
          <option value="mcq">MCQ</option>
          <option value="topic">টপিক</option>
          <option value="user">ইউজার</option>
          <option value="feedback">ফিডব্যাক</option>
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
          onClick={() => void fetchLogs()}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          ফিল্টার করুন
        </button>
      </div>

      {/* তারিখ পরিসর */}
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2 text-muted-foreground">
          থেকে
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className={inputClass}
            style={{ width: "auto" }}
          />
        </label>
        <label className="flex items-center gap-2 text-muted-foreground">
          পর্যন্ত
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className={inputClass}
            style={{ width: "auto" }}
          />
        </label>
      </div>

      {/* লগের তালিকা */}
      {loading && logs.length === 0 ? (
        <div className="flex flex-1 justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <History className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
          কোনো অডিট লগ পাওয়া যায়নি।
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <div key={log.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <History size={18} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{actionLabel(log.action)}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {log.entityType}
                      </span>
                      {log.entityId && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                          {log.entityId}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {log.actorEmail}
                      {log.actorRole &&
                        ` · ${ROLE_LABELS[log.actorRole] ?? log.actorRole}`}
                    </div>
                  </div>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <div>{formatDateTime(new Date(log.createdAt).getTime())}</div>
                  {log.ip && <div>IP: {log.ip}</div>}
                </div>
              </div>

              {/* আগের ও নতুন মান পাশাপাশি */}
              {(log.before !== undefined || log.after !== undefined) && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-red-50 px-3 py-2">
                    <div className="text-[11px] font-medium uppercase text-red-600">আগের মান</div>
                    <div className="mt-1 break-words text-xs text-red-900">
                      {valueText(log.before)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 px-3 py-2">
                    <div className="text-[11px] font-medium uppercase text-emerald-600">
                      নতুন মান
                    </div>
                    <div className="mt-1 break-words text-xs text-emerald-900">
                      {valueText(log.after)}
                    </div>
                  </div>
                </div>
              )}

              {log.userAgent && (
                <div className="mt-2 truncate text-[11px] text-muted-foreground">
                  {log.userAgent}
                </div>
              )}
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
    </div>
  );
}
