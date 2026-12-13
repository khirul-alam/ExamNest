// frontend/src/components/admin/mcq/McqImport.tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { FlashMessage, inputClass, useFlash } from "@/components/admin/shared/ui";
import { MAX_CSV_BYTES, MAX_CSV_ROWS, downloadCsv } from "@/lib/admin/csv";
import {
  buildIssueRows,
  buildSampleRows,
  columnDocs,
  type ImportSuccess,
} from "@/lib/admin/mcq-import";
import { toBanglaNumber } from "@/lib/pricing";

type Stage = "input" | "preview" | "done";
type RowFilter = "all" | "new" | "duplicate" | "error" | "warn";

const PAGE_SIZE = 100;

const chipClass = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm transition-colors ${
    active ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"
  }`;

const rowStatusStyle = {
  new: { text: "নতুন", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  duplicate: { text: "ডুপ্লিকেট", className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
  error: { text: "ভুল", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
} as const;

const delimiterNames: Record<string, string> = { ",": "কমা", ";": "সেমিকোলন", "\t": "ট্যাব" };

export function McqImport() {
  const content = useAdminContent();
  const { flash, notify } = useFlash();

  const [stage, setStage] = useState<Stage>("input");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [defaultStatus, setDefaultStatus] = useState<"draft" | "published">("draft");
  const [inputError, setInputError] = useState("");
  const [inputWarning, setInputWarning] = useState("");
  const [report, setReport] = useState<ImportSuccess | null>(null);
  const [filter, setFilter] = useState<RowFilter>("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [result, setResult] = useState<{ added: number; skipped: number } | null>(null);
  // সার্ভারে যাচাই বা যোগ চলার সময় বোতাম বন্ধ থাকে
  const [busy, setBusy] = useState(false);

  if (!content.ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const handleSample = () => downloadCsv("mcq-sample.csv", buildSampleRows(content.state));

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // একই ফাইল আবার বাছা যাবে
    e.target.value = "";
    if (!file) return;

    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      setInputError("শুধু CSV ফাইল (.csv) বাছুন");
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setInputError(`ফাইলের আকার সর্বোচ্চ ${toBanglaNumber(MAX_CSV_BYTES / 1024 / 1024)} MB হতে পারবে`);
      return;
    }

    try {
      const content = await file.text();
      setText(content);
      setFileName(file.name);
      setInputError("");
      // বাংলা ভেঙে গেলে এই বিশেষ চিহ্ন (�) আসে
      setInputWarning(
        content.includes("\uFFFD")
          ? 'ফাইলে ভাঙা অক্ষর (�) পাওয়া গেছে। Excel-এ "CSV UTF-8" ফরম্যাটে সংরক্ষণ করে আবার আপলোড করুন'
          : "",
      );
    } catch {
      setInputError("ফাইলটি পড়া যায়নি");
    }
  };

  const handleAnalyze = async () => {
    if (!text.trim()) {
      setInputError("আগে CSV ফাইল বাছুন বা লেখা পেস্ট করুন");
      return;
    }
    if (text.length > MAX_CSV_BYTES) {
      setInputError(`লেখা সর্বোচ্চ ${toBanglaNumber(MAX_CSV_BYTES / 1024 / 1024)} MB হতে পারবে`);
      return;
    }

    setBusy(true);
    const preview = await content.previewCsvImport(text, defaultStatus);
    setBusy(false);
    if (!preview.ok) {
      setInputError(preview.message);
      return;
    }
    setInputError("");
    setReport(preview.report);
    setFilter("all");
    setVisibleCount(PAGE_SIZE);
    setStage("preview");
  };

  const handleImport = async () => {
    if (!report) return;
    setBusy(true);
    // সার্ভার নিজে আবার যাচাই করে শুধু বৈধ নতুন সারিগুলো যোগ করে
    const outcome = await content.commitCsvImport(text, defaultStatus);
    setBusy(false);
    if (!outcome.ok) {
      notify(outcome);
      return;
    }
    setResult({ added: outcome.count ?? 0, skipped: outcome.skipped ?? 0 });
    setStage("done");
  };

  const resetAll = () => {
    setStage("input");
    setText("");
    setFileName("");
    setReport(null);
    setResult(null);
    setInputError("");
    setInputWarning("");
  };

  const filteredRows =
    report?.rows.filter((row) => {
      if (filter === "new" || filter === "duplicate" || filter === "error") return row.status === filter;
      if (filter === "warn") return row.warnings.length > 0;
      return true;
    }) ?? [];

  const filterOptions: { id: RowFilter; label: string; count: number }[] = report
    ? [
        { id: "all", label: "সব", count: report.counts.total },
        { id: "new", label: "নতুন", count: report.counts.new },
        { id: "duplicate", label: "ডুপ্লিকেট", count: report.counts.duplicate },
        { id: "error", label: "ভুল", count: report.counts.error },
        { id: "warn", label: "সতর্কতাসহ", count: report.counts.withWarnings },
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/admin/mcq"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={14} /> MCQ ভান্ডার
        </Link>
        <h1 className="font-display text-2xl font-bold">CSV থেকে MCQ ইমপোর্ট</h1>
        <p className="text-sm text-muted-foreground">
          একসাথে অনেক MCQ যোগ করুন। প্রথমে ড্রাই-রানে সব যাচাই করে দেখানো হয়, আপনি নিশ্চিত করলে তবেই
          যোগ হয়।
        </p>
      </div>

      {/* ১ম ধাপ: ফাইল বা পেস্ট */}
      {stage === "input" && (
        <>
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="mb-3 font-semibold">১. নমুনা নামান ও পূরণ করুন</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              নমুনা ফাইলের বিষয় ও টপিকের স্লাগ আপনার বর্তমান ভান্ডার থেকে নেওয়া। Excel বা Google Sheets-এ
              খুলে নিজের প্রশ্ন বসান, তারপর <strong>CSV UTF-8</strong> হিসেবে সংরক্ষণ করুন (নইলে বাংলা ভেঙে
              যেতে পারে)।
            </p>
            <button
              onClick={handleSample}
              className="flex items-center gap-1.5 rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary/10"
            >
              <Download size={14} /> নমুনা CSV নামান
            </button>

            <details className="mt-4 rounded-lg border border-border">
              <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium">
                কলামগুলোর বিবরণ
              </summary>
              <div className="overflow-x-auto border-t border-border">
                <table className="w-full min-w-[600px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="px-4 py-2 font-medium">কলাম</th>
                      <th className="px-3 py-2 font-medium">বাধ্যতামূলক</th>
                      <th className="px-3 py-2 font-medium">বিবরণ</th>
                      <th className="px-3 py-2 font-medium">উদাহরণ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {columnDocs.map((doc) => (
                      <tr key={doc.column} className="border-b border-border last:border-0">
                        <td className="px-4 py-2 font-mono text-xs">{doc.column}</td>
                        <td className="px-3 py-2">{doc.required ? "হ্যাঁ" : "না"}</td>
                        <td className="px-3 py-2 text-muted-foreground">{doc.desc}</td>
                        <td className="px-3 py-2 font-mono text-xs">{doc.example}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="list-inside list-disc space-y-1 border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <li>প্রথম সারিতে কলামের নাম (শিরোনাম) থাকতে হবে। কলামের ক্রম যেকোনো হতে পারে।</li>
                <li>
                  লেখার ভেতরে কমা থাকলে পুরো ঘরটি &quot; &quot; (উদ্ধৃতি চিহ্ন) দিয়ে মুড়ুন, Excel এটি নিজেই
                  করে।
                </li>
                <li>
                  একবারে সর্বোচ্চ {toBanglaNumber(MAX_CSV_ROWS)}টি সারি ও{" "}
                  {toBanglaNumber(MAX_CSV_BYTES / 1024 / 1024)} MB।
                </li>
              </ul>
            </details>
          </section>

          <section className="space-y-4 rounded-xl border border-border bg-card p-5">
            <h2 className="font-semibold">২. ফাইল আপলোড করুন বা লেখা পেস্ট করুন</h2>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
                <FileUp size={14} /> CSV ফাইল বাছুন
                <input type="file" accept=".csv,.tsv,.txt,text/csv" onChange={handleFile} className="hidden" />
              </label>
              {fileName && <span className="font-mono text-xs text-muted-foreground">{fileName}</span>}
            </div>

            <div>
              <label htmlFor="csv-text" className="mb-1.5 block text-xs font-medium">
                অথবা এখানে পেস্ট করুন (Excel থেকে কপি করলেও চলবে)
              </label>
              <textarea
                id="csv-text"
                rows={8}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setFileName("");
                }}
                spellCheck={false}
                className={`${inputClass} font-mono text-xs`}
                placeholder="question,option_a,option_b,option_c,option_d,correct,..."
              />
            </div>

            <fieldset>
              <legend className="mb-1.5 text-xs font-medium">
                যেসব সারিতে <span className="font-mono">status</span> ঘর ফাঁকা, সেগুলো যোগ হবে:
              </legend>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="default-status"
                    checked={defaultStatus === "draft"}
                    onChange={() => setDefaultStatus("draft")}
                    className="accent-[var(--primary)]"
                  />
                  Draft হিসেবে (পরে যাচাই করে প্রকাশ)
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="default-status"
                    checked={defaultStatus === "published"}
                    onChange={() => setDefaultStatus("published")}
                    className="accent-[var(--primary)]"
                  />
                  সরাসরি প্রকাশিত
                </label>
              </div>
            </fieldset>

            {inputWarning && (
              <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-900 dark:bg-amber-950/30">
                {inputWarning}
              </p>
            )}
            {inputError && (
              <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
                {inputError}
              </p>
            )}

            <button
              onClick={handleAnalyze}
              disabled={busy}
              className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "যাচাই চলছে..." : "যাচাই করুন (ড্রাই-রান)"}
            </button>
            <p className="text-xs text-muted-foreground">
              যাচাইয়ে ভান্ডারে কিছুই যোগ হয় না। প্রিভিউ দেখে নিশ্চিত করলে তবেই যোগ হবে।
            </p>
          </section>
        </>
      )}

      {/* ২য় ধাপ: প্রিভিউ */}
      {stage === "preview" && report && (
        <>
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="mb-3 font-semibold">যাচাইয়ের ফলাফল (ড্রাই-রান)</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { label: "মোট সারি", value: report.counts.total, color: "text-foreground" },
                { label: "নতুন (যোগ হবে)", value: report.counts.new, color: "text-emerald-600" },
                { label: "ডুপ্লিকেট (বাদ)", value: report.counts.duplicate, color: "text-amber-600" },
                { label: "ভুল (বাদ)", value: report.counts.error, color: "text-red-600" },
              ].map((item) => (
                <div key={item.label} className="rounded-lg bg-muted p-3 text-center">
                  <p className={`font-mono text-2xl font-bold ${item.color}`}>{toBanglaNumber(item.value)}</p>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>

            <p className="mt-3 text-xs text-muted-foreground">
              ফাইলে &quot;{delimiterNames[report.delimiter]}&quot; দিয়ে ঘর আলাদা ধরা হয়েছে।
              {report.counts.withWarnings > 0 &&
                ` ${toBanglaNumber(report.counts.withWarnings)}টি নতুন সারিতে সতর্কতা আছে (যোগ হবে, তবে দেখে নিন)।`}
            </p>
            {report.fileWarnings.map((warning) => (
              <p key={warning} className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs dark:border-amber-900 dark:bg-amber-950/30">
                {warning}
              </p>
            ))}

            <FlashMessage flash={flash} />

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                onClick={handleImport}
                disabled={report.counts.new === 0 || busy}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? "যোগ হচ্ছে..." : toBanglaNumber(report.counts.new) + "টি MCQ যোগ করুন"}
              </button>
              <button
                onClick={() => setStage("input")}
                className="flex items-center gap-1.5 rounded-lg border border-border px-4 py-2.5 text-sm hover:bg-muted"
              >
                <RotateCcw size={14} /> ফাইল বদলান
              </button>
              {report.counts.duplicate + report.counts.error > 0 && (
                <button
                  onClick={() => downloadCsv("mcq-import-issues.csv", buildIssueRows(report))}
                  className="flex items-center gap-1.5 rounded-lg border border-border px-4 py-2.5 text-sm hover:bg-muted"
                >
                  <Download size={14} /> ভুল ও ডুপ্লিকেট সারি নামান
                </button>
              )}
            </div>
            {report.counts.new === 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                যোগ করার মতো কোনো বৈধ নতুন সারি নেই। নিচের ভুলগুলো ঠিক করে আবার চেষ্টা করুন।
              </p>
            )}
          </section>

          <section>
            <div className="mb-3 flex flex-wrap gap-2">
              {filterOptions.map((option) => (
                <button
                  key={option.id}
                  onClick={() => {
                    setFilter(option.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-pressed={filter === option.id}
                  className={chipClass(filter === option.id)}
                >
                  {option.label} ({toBanglaNumber(option.count)})
                </button>
              ))}
            </div>

            {filteredRows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                এই ফিল্টারে কোনো সারি নেই।
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="px-4 py-3 font-medium">সারি</th>
                      <th className="px-3 py-3 font-medium">প্রশ্ন</th>
                      <th className="px-3 py-3 font-medium">অবস্থা</th>
                      <th className="px-3 py-3 font-medium">বার্তা</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.slice(0, visibleCount).map((row) => {
                      const style = rowStatusStyle[row.status];
                      return (
                        <tr key={row.rowNumber} className="border-b border-border align-top last:border-0">
                          <td className="px-4 py-3 font-mono text-xs">{toBanglaNumber(row.rowNumber)}</td>
                          <td className="max-w-xs px-3 py-3">
                            <span className="line-clamp-2">{row.preview || "—"}</span>
                          </td>
                          <td className="px-3 py-3">
                            <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${style.className}`}>
                              {style.text}
                            </span>
                          </td>
                          <td className="space-y-1 px-3 py-3 text-xs">
                            {row.errors.map((message) => (
                              <p key={message} className="flex items-start gap-1 text-red-600 dark:text-red-400">
                                {row.status === "duplicate" ? (
                                  <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                                ) : (
                                  <XCircle size={12} className="mt-0.5 shrink-0" />
                                )}
                                {message}
                              </p>
                            ))}
                            {row.warnings.map((message) => (
                              <p key={message} className="flex items-start gap-1 text-amber-600 dark:text-amber-400">
                                <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                                {message}
                              </p>
                            ))}
                            {row.status === "new" && row.warnings.length === 0 && (
                              <p className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 size={12} /> ঠিক আছে
                              </p>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {filteredRows.length > visibleCount && (
              <button
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                className="mt-4 w-full rounded-xl border border-border py-3 text-sm font-medium hover:bg-muted"
              >
                আরও দেখান ({toBanglaNumber(filteredRows.length - visibleCount)}টি বাকি)
              </button>
            )}
          </section>
        </>
      )}

      {/* ৩য় ধাপ: সম্পন্ন */}
      {stage === "done" && result && (
        <section className="rounded-xl border border-border bg-card p-8 text-center">
          <CheckCircle2 size={44} className="mx-auto mb-3 text-emerald-600" />
          <h2 className="mb-1 font-display text-xl font-bold">
            {toBanglaNumber(result.added)}টি MCQ যোগ হয়েছে
          </h2>
          <p className="mb-1 text-sm text-muted-foreground">
            {defaultStatus === "draft"
              ? "অবস্থা না লেখা সারিগুলো Draft হিসেবে যোগ হয়েছে। MCQ ভান্ডার থেকে যাচাই করে প্রকাশ করুন।"
              : "অবস্থা না লেখা সারিগুলো প্রকাশিত হিসেবে যোগ হয়েছে।"}
          </p>
          {result.skipped > 0 && (
            <p className="mb-1 text-sm text-amber-600">
              {toBanglaNumber(result.skipped)}টি সারি যাচাই ও যোগের মাঝে ভান্ডার বদলে যাওয়ায় বাদ গেছে।
            </p>
          )}
          <p className="mb-5 text-xs text-muted-foreground">
            যোগ হওয়া MCQ ভান্ডারে সংরক্ষিত হয়েছে।
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              href="/admin/mcq"
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              MCQ ভান্ডারে যান
            </Link>
            <button
              onClick={resetAll}
              className="rounded-lg border border-border px-5 py-2.5 text-sm hover:bg-muted"
            >
              আরেকটি ফাইল ইমপোর্ট করুন
            </button>
          </div>
        </section>
      )}
    </div>
  );
}