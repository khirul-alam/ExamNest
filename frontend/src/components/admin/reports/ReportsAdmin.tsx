// frontend/src/components/admin/reports/ReportsAdmin.tsx
"use client";

// রিপোর্ট পেজ: সারাংশ, বিষয়/পরীক্ষা/পেমেন্ট/প্রতিষ্ঠানের পরিসংখ্যান —
// তারিখ-বিষয়-প্রতিষ্ঠান-পরীক্ষা ফিল্টার, সাজানো, CSV/Excel এক্সপোর্ট ও প্রিন্ট
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Banknote,
  BookOpen,
  Building2,
  Download,
  FileQuestion,
  Gauge,
  Layers,
  Loader2,
  Printer,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { FlashMessage, inputClass, useFlash } from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits, formatBanglaDate } from "@/lib/format";

// --- API-র ধরন (backend reports.service.ts-এর সাথে মিল) ---
interface ReportSummary {
  users: number;
  subjects: number;
  mcqPublished: number;
  modelTests: number;
  attempts: number;
  premiumActive: number;
  revenueTaka: number;
  corporateRevenueTaka: number;
}

interface SubjectRow {
  slug: string;
  name: string;
  nameEn: string;
  access: string;
  mcqTotal: number;
  mcqPublished: number;
  attemptCount: number;
  avgPercent: number | null;
  passRate: number | null;
}

interface ExamRow {
  slug: string;
  title: string;
  status: string;
  isPremium: boolean;
  attemptCount: number;
  avgPercent: number | null;
  passRate: number | null;
}

interface PaymentRow {
  planId: string;
  planLabel: string;
  orderCount: number;
  revenueTaka: number;
}

interface InstitutionRow {
  institutionName: string;
  institutionType: string;
  seats: number;
  total: number;
  paymentStatus: string;
  memberCount: number;
}

interface ReportData {
  summary: ReportSummary;
  subjects: SubjectRow[];
  exams: ExamRow[];
  payments: PaymentRow[];
  institutions: InstitutionRow[];
}

// --- সাহায্যকারী ফরম্যাটার ---
const pct = (v: number | null) =>
  v == null ? "—" : `${toBanglaDigits(String(Math.round(v * 10) / 10))}%`;
const taka = (v: number) => `${toBanglaDigits(v)} টাকা`;
const num = (v: number) => toBanglaDigits(v);

// --- CSV এক্সপোর্ট (BOM দিয়ে বাংলা Excel-এ ঠিকঠাক খোলে) ---
function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const text =
    "\uFEFF" + [header.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// --- প্রিন্ট/পিডিএফ: আলাদা উইন্ডোতে শুধু রিপোর্টটি দেখিয়ে প্রিন্ট ডায়লগ ---
function printReport(sections: { heading: string; header: string[]; rows: string[][] }[]) {
  const tableHtml = sections
    .map(
      (s) => `
      <h2>${s.heading}</h2>
      <table>
        <thead><tr>${s.header.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
        <tbody>${s.rows
          .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
          .join("")}</tbody>
      </table>`,
    )
    .join("");
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return false;
  w.document.write(
    `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>রিপোর্ট</title>
    <style>
      body { font-family: system-ui, sans-serif; color: #111; margin: 24px; }
      h1 { font-size: 20px; } h2 { font-size: 15px; margin: 20px 0 6px; }
      table { border-collapse: collapse; width: 100%; font-size: 12px; }
      th, td { border: 1px solid #999; padding: 4px 8px; text-align: left; }
      th { background: #f0f0f0; }
    </style></head><body><h1>ExamNest — রিপোর্ট</h1>${tableHtml}
    <script>window.print();<\/script></body></html>`,
  );
  w.document.close();
  return true;
}

// --- সাজানো-যৌক্তিক টেবিল: হেডারে ক্লিক করলে ঊর্হ/অধর্র্ধ সাজানো ---
interface ColDef<T> {
  key: string;
  label: string;
  render: (r: T) => React.ReactNode;
  sort?: (r: T) => string | number;
  align?: "right";
}

function SortableTable<T>({ columns, rows }: { columns: ColDef<T>[]; rows: T[] }) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sort) return rows;
    return [...rows].sort((a, b) => {
      const av = col.sort!(a);
      const bv = col.sort!(b);
      return av < bv ? -sort.dir : av > bv ? sort.dir : 0;
    });
  }, [rows, sort, columns]);

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
        কোনো তথ্য নেই
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className="px-4 py-2.5 font-medium">
                <button
                  type="button"
                  onClick={() =>
                    setSort((s) =>
                      s?.key === c.key ? { key: c.key, dir: s.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 },
                    )
                  }
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  {c.label}
                  {sort?.key === c.key ? (sort.dir === 1 ? "↑" : "↓") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={i} className="border-t border-border">
              {columns.map((c) => (
                <td key={c.key} className={c.align === "right" ? "px-4 py-2.5 text-right" : "px-4 py-2.5"}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// --- ছোট সেকশন প্যানেল: শিরোনাম + এক্সপোর্ট/প্রিন্ট বাটন ---
function Section({
  title,
  count,
  onExport,
  children,
}: {
  title: string;
  count: number;
  onExport: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          {title} <span className="ml-1 text-sm font-normal text-muted-foreground">({toBanglaDigits(count)}টি)</span>
        </h2>
        <button
          type="button"
          onClick={onExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
        >
          <Download size={13} /> CSV/Excel এক্সপোর্ট
        </button>
      </div>
      {children}
    </section>
  );
}

// --- স্ট্যাট কার্ড ---
function StatCard({
  icon,
  color,
  label,
  value,
}: {
  icon: React.ReactNode;
  color: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${color}1a`, color }}
      >
        {icon}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-display text-lg font-bold">{value}</p>
      </div>
    </div>
  );
}

export function ReportsAdmin() {
  const { ready: contentReady } = useAdminContent();
  const { flash } = useFlash();
  const [data, setData] = useState<ReportData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // ফিল্টার
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [exam, setExam] = useState("");
  const [institution, setInstitution] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    if (subject) qs.set("subject", subject);
    if (exam) qs.set("exam", exam);
    if (institution) qs.set("institution", institution);
    const result = await apiFetch<ReportData>(
      `/api/admin/reports${qs.toString() ? `?${qs.toString()}` : ""}`,
    );
    if (result.ok) {
      setData(result.data);
      setLoadError(null);
    } else {
      setLoadError(result.message);
    }
  }, [from, to, subject, exam, institution]);

  // ফিল্টার বদলে ৪০০ms পর আবার আনা (typing-র সময় একাধিক রিকোয়েস্ট এড়াতে)
  useEffect(() => {
    if (!contentReady) return;
    const timer = setTimeout(() => void fetchReports(), 400);
    return () => clearTimeout(timer);
  }, [contentReady, fetchReports]);

  // বিষয়ের তালিকা ফিল্টার ড্রপডাউনের জন্য
  const subjectOptions = useMemo(() => {
    if (!data) return [];
    return data.subjects;
  }, [data]);

  if (!contentReady) {
    return (
      <div className="flex flex-1 justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const printAll = () => {
    if (!data) return;
    const ok = printReport([
      {
        heading: "বিষয়",
        header: ["বিষয়", "অ্যাক্সেস", "MCQ", "প্রকাশিত", "চেষ্টা", "গড় শতাংশ", "পাস"],
        rows: data.subjects.map((r) => [
          r.name,
          r.access,
          num(r.mcqTotal),
          num(r.mcqPublished),
          num(r.attemptCount),
          pct(r.avgPercent),
          pct(r.passRate),
        ]),
      },
      {
        heading: "পরীক্ষা",
        header: ["পরীক্ষা", "স্ট্যাটাস", "প্রিমিয়াম", "চেষ্টা", "গড় শতাংশ", "পাস"],
        rows: data.exams.map((r) => [
          r.title,
          r.status,
          r.isPremium ? "হ্যাঁ" : "না",
          num(r.attemptCount),
          pct(r.avgPercent),
          pct(r.passRate),
        ]),
      },
      {
        heading: "পেমেন্ট",
        header: ["প্ল্যান", "অর্ডার", "আয় (টাকা)"],
        rows: data.payments.map((r) => [r.planLabel, num(r.orderCount), num(r.revenueTaka)]),
      },
      {
        heading: "প্রতিষ্ঠান",
        header: [
          "প্রতিষ্ঠান",
          "ধরন",
          "সিট",
          "সদস্য",
          "মোট (টাকা)",
          "পেমেন্ট",
          "সৃষ্টি",
        ],
        rows: data.institutions.map((r) => [
          r.institutionName,
          r.institutionType || "—",
          num(r.seats),
          num(r.memberCount),
          num(r.total),
          r.paymentStatus,
          "—",
        ]),
      },
    ]);
    if (!ok) setNotice("প্রিন্টের উইন্ডো খোলা যায়নি — ব্রাউজারে popup অনুমোদন করুন");
    else setNotice(null);
  };

  const s = data?.summary;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">রিপোর্ট</h1>
          <p className="text-sm text-muted-foreground">
            ব্যবহারকারী, বিষয়, MCQ, পরীক্ষা, আয় ও পেমেন্টের বিস্তারিত পরিসংখ্যান
          </p>
        </div>
        <button
          type="button"
          onClick={printAll}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Printer size={15} /> প্রিন্ট / PDF
        </button>
      </div>

      <FlashMessage flash={flash} />

      {notice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {notice}
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          রিপোর্ট আনাতে সমস্যা: {loadError}
        </div>
      )}

      {/* ফিল্টার সারি */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder="প্রতিষ্ঠান খুঁজুন…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select value={subject} onChange={(e) => setSubject(e.target.value)} className={`${inputClass} w-auto`}>
          <option value="">সব বিষয়</option>
          {subjectOptions.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          value={exam}
          onChange={(e) => setExam(e.target.value)}
          placeholder="পরীক্ষার নাম…"
          className={`${inputClass} w-auto min-w-[160px]`}
        />
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className={`${inputClass} w-auto`}
        />
        <span className="text-xs text-muted-foreground">থেকে</span>
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className={`${inputClass} w-auto`}
        />
      </div>

      {/* স্ট্যাট কার্ড */}
      {s && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard icon={<Users size={19} />} color="#2563eb" label="মোট ব্যবহারকারী" value={num(s.users)} />
          <StatCard
            icon={<Sparkles size={19} />}
            color="#7c3aed"
            label="সক্রিয় প্রিমিয়াম"
            value={num(s.premiumActive)}
          />
          <StatCard
            icon={<Banknote size={19} />}
            color="#0d6e4f"
            label="অনলাইন আয়"
            value={taka(s.revenueTaka)}
          />
          <StatCard
            icon={<Building2 size={19} />}
            color="#d97706"
            label="প্রতিষ্ঠান আয়"
            value={taka(s.corporateRevenueTaka)}
          />
          <StatCard
            icon={<BookOpen size={19} />}
            color="#0891b2"
            label="প্রকাশিত MCQ"
            value={num(s.mcqPublished)}
          />
          <StatCard
            icon={<FileQuestion size={19} />}
            color="#db2777"
            label="প্রকাশিত পরীক্ষা"
            value={num(s.modelTests)}
          />
          <StatCard
            icon={<Gauge size={19} />}
            color="#65a30d"
            label="মোট চেষ্টা"
            value={num(s.attempts)}
          />
          <StatCard
            icon={<Layers size={19} />}
            color="#475569"
            label="মোট বিষয়"
            value={num(s.subjects)}
          />
        </div>
      )}

      {!data && !loadError && (
        <div className="flex justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      )}

      {data && (
        <>
          <Section
            title="বিষয়ভিত্তিক পরিসংখ্যান"
            count={data.subjects.length}
            onExport={() =>
              downloadCsv("examnest-subjects.csv",
                ["বিষয়", "English name", "Access", "MCQ মোট", "MCQ প্রকাশিত", "চেষ্টা", "গড় শতাংশ", "পাস শতাংশ"],
                data.subjects.map((r) => [
                  r.name,
                  r.nameEn,
                  r.access,
                  r.mcqTotal,
                  r.mcqPublished,
                  r.attemptCount,
                  r.avgPercent != null ? Math.round(r.avgPercent * 10) / 10 : "",
                  r.passRate != null ? Math.round(r.passRate * 10) / 10 : "",
                ]))
            }
          >
            <SortableTable<SubjectRow>
              columns={[
                { key: "name", label: "বিষয়", render: (r) => r.name, sort: (r) => r.name },
                { key: "access", label: "অ্যাক্সেস", render: (r) => r.access, sort: (r) => r.access },
                {
                  key: "mcqTotal",
                  label: "MCQ (মোট/প্রকাশিত)",
                  align: "right",
                  render: (r) => `${num(r.mcqTotal)} / ${num(r.mcqPublished)}`,
                  sort: (r) => r.mcqTotal,
                },
                {
                  key: "attempts",
                  label: "চেষ্টা",
                  align: "right",
                  render: (r) => num(r.attemptCount),
                  sort: (r) => r.attemptCount,
                },
                {
                  key: "avg",
                  label: "গড় শতাংশ",
                  align: "right",
                  render: (r) => pct(r.avgPercent),
                  sort: (r) => r.avgPercent ?? -1,
                },
                {
                  key: "pass",
                  label: "পাস হার",
                  align: "right",
                  render: (r) => pct(r.passRate),
                  sort: (r) => r.passRate ?? -1,
                },
              ]}
              rows={data.subjects}
            />
          </Section>

          <Section
            title="পরীক্ষাভিত্তিক পরিসংখ্যান"
            count={data.exams.length}
            onExport={() =>
              downloadCsv("examnest-exams.csv",
                ["পরীক্ষা", "স্লাগ", "স্ট্যাটাস", "প্রিমিয়াম", "চেষ্টা", "গড় শতাংশ", "পাস শতাংশ"],
                data.exams.map((r) => [
                  r.title,
                  r.slug,
                  r.status,
                  r.isPremium ? "yes" : "no",
                  r.attemptCount,
                  r.avgPercent != null ? Math.round(r.avgPercent * 10) / 10 : "",
                  r.passRate != null ? Math.round(r.passRate * 10) / 10 : "",
                ]))
            }
          >
            <SortableTable<ExamRow>
              columns={[
                { key: "title", label: "পরীক্ষা", render: (r) => r.title, sort: (r) => r.title },
                { key: "status", label: "স্ট্যাটাস", render: (r) => r.status, sort: (r) => r.status },
                {
                  key: "premium",
                  label: "প্রিমিয়াম",
                  render: (r) => (r.isPremium ? "হ্যাঁ" : "না"),
                  sort: (r) => (r.isPremium ? 1 : 0),
                },
                {
                  key: "attempts",
                  label: "চেষ্টা",
                  align: "right",
                  render: (r) => num(r.attemptCount),
                  sort: (r) => r.attemptCount,
                },
                {
                  key: "avg",
                  label: "গড় শতাংশ",
                  align: "right",
                  render: (r) => pct(r.avgPercent),
                  sort: (r) => r.avgPercent ?? -1,
                },
                {
                  key: "pass",
                  label: "পাস হার",
                  align: "right",
                  render: (r) => pct(r.passRate),
                  sort: (r) => r.passRate ?? -1,
                },
              ]}
              rows={data.exams}
            />
          </Section>

          <Section
            title="পেমেন্ট (পরিশোধিত অর্ডার)"
            count={data.payments.length}
            onExport={() =>
              downloadCsv("examnest-payments.csv",
                ["প্ল্যান", "অর্ডার সংখ্যা", "আয় (টাকা)"],
                data.payments.map((r) => [r.planLabel, r.orderCount, r.revenueTaka]))
            }
          >
            <SortableTable<PaymentRow>
              columns={[
                { key: "plan", label: "প্ল্যান", render: (r) => r.planLabel, sort: (r) => r.planLabel },
                {
                  key: "orders",
                  label: "অর্ডার",
                  align: "right",
                  render: (r) => num(r.orderCount),
                  sort: (r) => r.orderCount,
                },
                {
                  key: "revenue",
                  label: "আয়",
                  align: "right",
                  render: (r) => taka(r.revenueTaka),
                  sort: (r) => r.revenueTaka,
                },
              ]}
              rows={data.payments}
            />
          </Section>

          <Section
            title="প্রতিষ্ঠান"
            count={data.institutions.length}
            onExport={() =>
              downloadCsv("examnest-institutions.csv",
                ["প্রতিষ্ঠান", "ধরন", "সিট", "সদস্য", "মোট (টাকা)", "পেমেন্ট স্ট্যাটাস"],
                data.institutions.map((r) => [
                  r.institutionName,
                  r.institutionType || "",
                  r.seats,
                  r.memberCount,
                  r.total,
                  r.paymentStatus,
                ]))
            }
          >
            <SortableTable<InstitutionRow>
              columns={[
                {
                  key: "name",
                  label: "প্রতিষ্ঠান",
                  render: (r) => r.institutionName,
                  sort: (r) => r.institutionName,
                },
                {
                  key: "type",
                  label: "ধরন",
                  render: (r) => r.institutionType || "—",
                  sort: (r) => r.institutionType || "",
                },
                {
                  key: "seats",
                  label: "সিট",
                  align: "right",
                  render: (r) => num(r.seats),
                  sort: (r) => r.seats,
                },
                {
                  key: "members",
                  label: "সদস্য",
                  align: "right",
                  render: (r) => num(r.memberCount),
                  sort: (r) => r.memberCount,
                },
                {
                  key: "total",
                  label: "মোট",
                  align: "right",
                  render: (r) => taka(r.total),
                  sort: (r) => r.total,
                },
                { key: "status", label: "পেমেন্ট", render: (r) => r.paymentStatus, sort: (r) => r.paymentStatus },
              ]}
              rows={data.institutions}
            />
          </Section>

          <p className="pb-4 text-center text-xs text-muted-foreground">
            তারিখ: {formatBanglaDate(new Date().toISOString().slice(0, 10))} — ExamNest অ্যাডমিন রিপোর্ট
          </p>
        </>
      )}
    </div>
  );
}
