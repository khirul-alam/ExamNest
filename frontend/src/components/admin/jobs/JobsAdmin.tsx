// frontend/src/components/admin/jobs/JobsAdmin.tsx
"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Pencil, Trash2, Search } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import {
  Field,
  inputClass,
  useFlash,
  FlashMessage,
} from "@/components/admin/shared/ui";
import { jobCategories } from "@/lib/jobs-data";
import { toBanglaNumber } from "@/lib/pricing";

type JobRow = {
  _id: string;
  slug: string;
  org: string;
  category: string;
  summary: string;
  posts: string;
  salary: string;
  deadline: string;
  publishedAt: string;
  qualification: string;
  applyInfo: string;
  applyUrl: string;
  status: string;
};

type EmptyForm = {
  org: string;
  category: string;
  summary: string;
  posts: string;
  salary: string;
  deadline: string;
  publishedAt: string;
  qualification: string;
  applyInfo: string;
  applyUrl: string;
  status: string;
};

const emptyForm: EmptyForm = {
  org: "",
  category: "",
  summary: "",
  posts: "",
  salary: "",
  deadline: "",
  publishedAt: "",
  qualification: "",
  applyInfo: "",
  applyUrl: "",
  status: "published",
};

export function JobsAdmin() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<JobRow | null>(null);
  const [form, setForm] = useState<EmptyForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const { flash, notify } = useFlash();

  const fetchJobs = async () => {
    const res = await apiFetch<{ jobs: JobRow[] }>("/api/admin/jobs");
    if (res.ok) setJobs(res.data.jobs);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    void fetchJobs();
  }, []);

  if (!ready)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  const startNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const startEdit = (job: JobRow) => {
    setEditing(job);
    setForm({
      org: job.org,
      category: job.category,
      summary: job.summary,
      posts: job.posts,
      salary: job.salary,
      deadline: job.deadline,
      publishedAt: job.publishedAt,
      qualification: job.qualification,
      applyInfo: job.applyInfo,
      applyUrl: job.applyUrl,
      status: job.status,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const body = {
      ...form,
      org: form.org.trim(),
      category: form.category.trim(),
      summary: form.summary.trim(),
      posts: form.posts.trim(),
      salary: form.salary.trim(),
      deadline: form.deadline,
      publishedAt: form.publishedAt,
      qualification: form.qualification.trim(),
      applyInfo: form.applyInfo.trim(),
      applyUrl: form.applyUrl.trim(),
      status: form.status,
    };

    if (!body.org || !body.category || !body.deadline || !body.publishedAt) {
      notify({ ok: false, message: "সংস্থা, ক্যাটাগরি, শেষ তারিখ ও প্রকাশের তারিখ আবশ্যক" });
      setSaving(false);
      return;
    }

    if (editing) {
      const res = await apiFetch(`/api/admin/jobs/${editing.slug}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "বিজ্ঞপ্তি হালনাগাদ হয়েছে");
    } else {
      const res = await apiFetch("/api/admin/jobs", { method: "POST", body });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "বিজ্ঞপ্তি যোগ হয়েছে");
    }

    setShowForm(false);
    setSaving(false);
    await fetchJobs();
  };

  const handleDelete = async (job: JobRow) => {
    const confirmed = confirm(`"${job.org}" বিজ্ঞপ্তিটি মুছতে চান?`);
    if (!confirmed) return;
    const res = await apiFetch(`/api/admin/jobs/${job.slug}`, { method: "DELETE" });
    if (res.ok) {
      notify({ ok: true }, "বিজ্ঞপ্তি মুছে ফেলা হয়েছে");
      await fetchJobs();
    } else {
      notify(res);
    }
  };

  const term = search.trim().toLowerCase();
  const filtered = jobs.filter((job) => {
    if (statusFilter !== "all" && job.status !== statusFilter) return false;
    if (term && !`${job.org} ${job.category} ${job.summary}`.toLowerCase().includes(term))
      return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">চাকরির বিজ্ঞপ্তি</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(jobs.length)}টি বিজ্ঞপ্তি আছে
          </p>
        </div>
        <button
          onClick={startNew}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> নতুন বিজ্ঞপ্তি
        </button>
      </div>

      <FlashMessage flash={flash} />

      {loadError && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{loadError}</p>
      )}

      {/* সার্চ ও ফিল্টার */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="সংস্থা বা ক্যাটাগরি খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={inputClass}
          style={{ width: "auto" }}
        >
          <option value="all">সব অবস্থা</option>
          <option value="published">প্রকাশিত</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      {/* তালিকা */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {jobs.length === 0 ? "কোনো বিজ্ঞপ্তি নেই। নতুন বিজ্ঞপ্তি যোগ করুন।" : "কোনো ফলাফল পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[800px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-medium">সংস্থা</th>
                <th className="px-3 py-3 font-medium">ক্যাটাগরি</th>
                <th className="px-3 py-3 font-medium">শেষ তারিখ</th>
                <th className="px-3 py-3 font-medium">অবস্থা</th>
                <th className="px-4 py-3 text-right font-medium">কাজ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((job) => (
                <tr key={job._id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <span className="font-medium">{job.org}</span>
                    <div className="mt-0.5 text-xs text-muted-foreground">{job.posts}টি পদ</div>
                  </td>
                  <td className="px-3 py-3">{job.category}</td>
                  <td className="px-3 py-3 font-mono text-xs">{job.deadline}</td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        job.status === "published"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {job.status === "published" ? "প্রকাশিত" : "Draft"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => startEdit(job)}
                        className="rounded border border-border p-1.5 hover:bg-muted"
                        aria-label="সম্পাদনা"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => handleDelete(job)}
                        className="rounded border border-red-200 p-1.5 text-red-500 hover:bg-red-50"
                        aria-label="মুছুন"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* নতুন / সম্পাদনা ফর্ম */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold">{editing ? "বিজ্ঞপ্তি সম্পাদনা" : "নতুন বিজ্ঞপ্তি যোগ করুন"}</h2>

            <div className="space-y-3">
              <Field label="সংস্থার নাম" htmlFor="org">
                <input id="org" className={inputClass} value={form.org} onChange={(e) => setForm({ ...form, org: e.target.value })} />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="ক্যাটাগরি" htmlFor="category">
                  <select id="category" className={inputClass} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="">— বেছে নিন —</option>
                    {jobCategories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </Field>
                <Field label="অবস্থা" htmlFor="status">
                  <select id="status" className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="published">প্রকাশিত</option>
                    <option value="draft">Draft</option>
                  </select>
                </Field>
              </div>

              <Field label="সংক্ষিপ্ত বিবরণ" htmlFor="summary">
                <textarea id="summary" rows={2} className={inputClass} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="পদসংখ্যা" htmlFor="posts">
                  <input id="posts" className={inputClass} value={form.posts} onChange={(e) => setForm({ ...form, posts: e.target.value })} />
                </Field>
                <Field label="বেতন" htmlFor="salary">
                  <input id="salary" className={inputClass} value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="আবেদনের শেষ তারিখ (YYYY-MM-DD)" htmlFor="deadline">
                  <input id="deadline" type="date" className={inputClass} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
                </Field>
                <Field label="প্রকাশের তারিখ (YYYY-MM-DD)" htmlFor="publishedAt">
                  <input id="publishedAt" type="date" className={inputClass} value={form.publishedAt} onChange={(e) => setForm({ ...form, publishedAt: e.target.value })} />
                </Field>
              </div>

              <Field label="যোগ্যতা" htmlFor="qualification">
                <input id="qualification" className={inputClass} value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
              </Field>

              <Field label="আবেদনের বিবরণ" htmlFor="applyInfo">
                <textarea id="applyInfo" rows={2} className={inputClass} value={form.applyInfo} onChange={(e) => setForm({ ...form, applyInfo: e.target.value })} />
              </Field>

              <Field label="আবেদনের লিংক (URL)" htmlFor="applyUrl">
                <input id="applyUrl" type="url" className={inputClass} value={form.applyUrl} onChange={(e) => setForm({ ...form, applyUrl: e.target.value })} />
              </Field>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowForm(false)} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted">
                বাতিল
              </button>
              <button
                onClick={() => void handleSave()}
                disabled={saving}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {saving ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
