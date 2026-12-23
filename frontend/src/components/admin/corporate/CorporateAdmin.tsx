// frontend/src/components/admin/corporate/CorporateAdmin.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Pencil, Trash2, Search, Users, FileText, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import {
  Field,
  inputClass,
  useFlash,
  FlashMessage,
  Modal,
  formatDateTime,
} from "@/components/admin/shared/ui";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { toBanglaDigits, formatBanglaDate } from "@/lib/format";
import {
  CORPORATE_MIN_STUDENTS,
  corporateDurations,
  calcCorporateBreakdown,
  formatTaka,
  toBanglaNumber,
} from "@/lib/pricing";

type MemberRow = {
  _id: string;
  name: string;
  email: string;
  phone: string;
  source: "email" | "phone" | "csv";
  addedAt: string;
};

type CorpRow = {
  _id: string;
  institutionName: string;
  institutionType: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  seats: number;
  months: number;
  discountPercent: number;
  subtotal: number;
  total: number;
  invoiceNo: string;
  paymentStatus: "pending" | "paid" | "expired";
  paidUntil: string | null;
  notes: string;
  members: MemberRow[];
  createdAt: string;
};

type FormState = {
  institutionName: string;
  institutionType: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  seats: string;
  months: string;
  paymentStatus: "pending" | "paid" | "expired";
  notes: string;
};

const institutionTypes = ["কোচিং সেন্টার", "স্কুল / কলেজ", "প্রশিক্ষণ প্রতিষ্ঠান", "অন্যান্য"];

const emptyForm: FormState = {
  institutionName: "",
  institutionType: "",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  seats: String(CORPORATE_MIN_STUDENTS),
  months: "3",
  paymentStatus: "pending",
  notes: "",
};

const statusLabels: Record<CorpRow["paymentStatus"], string> = {
  pending: "পেমেন্ট পেন্ডিং",
  paid: "পরিশোধিত",
  expired: "মেয়াদ শেষ",
};

const sourceLabels: Record<MemberRow["source"], string> = {
  email: "ইমেইল",
  phone: "মোবাইল",
  csv: "CSV",
};

function dayOf(iso: string | null): string {
  return iso ? formatBanglaDate(iso.slice(0, 10)) : "—";
}

export function CorporateAdmin() {
  const { ready: contentReady } = useAdminContent();
  const [items, setItems] = useState<CorpRow[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CorpRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<CorpRow | null>(null);
  // ছাত্র যোগ: একক (ইমেইল/মোবাইল)
  const [studentType, setStudentType] = useState<"email" | "phone">("email");
  const [studentValue, setStudentValue] = useState("");
  const [studentName, setStudentName] = useState("");
  const [addingStudent, setAddingStudent] = useState(false);
  // CSV ইমপোর্ট
  const [csvText, setCsvText] = useState("");
  const [importingCsv, setImportingCsv] = useState(false);
  const [markingStatus, setMarkingStatus] = useState(false);
  const { flash, notify } = useFlash();

  const fetchItems = async () => {
    const params = new URLSearchParams();
    const term = search.trim();
    if (term) params.set("search", term);
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    const res = await apiFetch<{ items: CorpRow[] }>(`/api/admin/corporate${qs ? `?${qs}` : ""}`);
    if (res.ok) setItems(res.data.items);
    else setLoadError(res.message);
    setReady(true);
  };

  useEffect(() => {
    const timer = setTimeout(() => void fetchItems(), 400);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  const openDetail = async (row: CorpRow) => {
    setDetail(row);
    setStudentType("email");
    setStudentValue("");
    setStudentName("");
    setCsvText("");
    const res = await apiFetch<{ item: CorpRow }>(`/api/admin/corporate/${row._id}`);
    if (res.ok) setDetail(res.data.item);
    else notify(res);
  };

  const closeDetail = () => {
    setDetail(null);
    setCsvText("");
  };

  const startNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const startEdit = (item: CorpRow) => {
    setEditing(item);
    setForm({
      institutionName: item.institutionName,
      institutionType: item.institutionType,
      contactName: item.contactName,
      contactPhone: item.contactPhone,
      contactEmail: item.contactEmail,
      seats: String(item.seats),
      months: String(item.months),
      paymentStatus: item.paymentStatus,
      notes: item.notes,
    });
    setShowForm(true);
  };

  const seatsNum = Number(form.seats) || 0;
  const monthsNum = Number(form.months) || 0;
  const breakdown = useMemo(
    () =>
      seatsNum > 0 && monthsNum > 0
        ? calcCorporateBreakdown(seatsNum, monthsNum)
        : null,
    [seatsNum, monthsNum],
  );

  const handleSave = async () => {
    setSaving(true);
    const body = {
      institutionName: form.institutionName.trim(),
      institutionType: form.institutionType,
      contactName: form.contactName.trim(),
      contactPhone: form.contactPhone.trim(),
      contactEmail: form.contactEmail.trim(),
      seats: seatsNum,
      months: monthsNum,
      paymentStatus: form.paymentStatus,
      notes: form.notes.trim(),
    };

    if (!body.institutionName) {
      notify({ ok: false, message: "প্রতিষ্ঠানের নাম আবশ্যক" });
      setSaving(false);
      return;
    }
    if (body.seats < CORPORATE_MIN_STUDENTS) {
      notify({
        ok: false,
        message: `কর্পোরেট প্ল্যানে ন্যূনতম ${toBanglaNumber(CORPORATE_MIN_STUDENTS)} জন শিক্ষার্থী`,
      });
      setSaving(false);
      return;
    }
    if (body.months < 1) {
      notify({ ok: false, message: "মেয়াদ (মাস) আবশ্যক" });
      setSaving(false);
      return;
    }

    if (editing) {
      const res = await apiFetch(`/api/admin/corporate/${editing._id}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "কর্পোরেট অ্যাকাউন্ট হালনাগাদ হয়েছে");
    } else {
      const res = await apiFetch("/api/admin/corporate", { method: "POST", body });
      if (!res.ok) {
        notify(res);
        setSaving(false);
        return;
      }
      notify({ ok: true }, "কর্পোরেট অ্যাকাউন্ট তৈরি হয়েছে");
    }

    setShowForm(false);
    setSaving(false);
    await fetchItems();
  };

  const handleDelete = async (item: CorpRow) => {
    if (!confirm(`"${item.institutionName}" মুছতে চান?`)) return;
    const res = await apiFetch(`/api/admin/corporate/${item._id}`, { method: "DELETE" });
    if (res.ok) {
      notify({ ok: true }, "কর্পোরেট অ্যাকাউন্ট মুছে ফেলা হয়েছে");
      await fetchItems();
    } else {
      notify(res);
    }
  };

  const addStudent = async () => {
    if (!detail) return;
    const value = studentValue.trim();
    if (!value) {
      notify({ ok: false, message: studentType === "email" ? "ইমেইল দিন" : "মোবাইল নম্বর দিন" });
      return;
    }
    setAddingStudent(true);
    const res = await apiFetch(`/api/admin/corporate/${detail._id}/students`, {
      method: "POST",
      body: { type: studentType, value, name: studentName.trim() || undefined },
    });
    setAddingStudent(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, "শিক্ষার্থী যোগ হয়েছে");
    setStudentValue("");
    setStudentName("");
    const listRes = await apiFetch<{ item: CorpRow }>(`/api/admin/corporate/${detail._id}`);
    if (listRes.ok) setDetail(listRes.data.item);
  };

  const importCsv = async () => {
    if (!detail) return;
    if (!csvText.trim()) {
      notify({ ok: false, message: "CSV টেক্সট দিন (নাম, ইমেইল বা মোবাইল — কমা দিয়ে আলাদা)" });
      return;
    }
    setImportingCsv(true);
    const res = await apiFetch<{ added: number; skipped: number }>(
      `/api/admin/corporate/${detail._id}/students/csv`,
      {
        method: "POST",
        body: { csv: csvText },
      },
    );
    setImportingCsv(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify(
      { ok: true },
      `CSV থেকে ${toBanglaDigits(res.data.added)} জন যোগ হয়েছে${
        res.data.skipped ? `, ${toBanglaDigits(res.data.skipped)} জন স্কিপ (ডুপ্লিকেট/অবৈধ)` : ""
      }`,
    );
    setCsvText("");
    const listRes = await apiFetch<{ item: CorpRow }>(`/api/admin/corporate/${detail._id}`);
    if (listRes.ok) setDetail(listRes.data.item);
  };

  const setDetailStatus = async (status: CorpRow["paymentStatus"]) => {
    if (!detail) return;
    setMarkingStatus(true);
    const res = await apiFetch(`/api/admin/corporate/${detail._id}`, {
      method: "PATCH",
      body: { paymentStatus: status },
    });
    setMarkingStatus(false);
    if (!res.ok) {
      notify(res);
      return;
    }
    notify({ ok: true }, `অবস্থা "${statusLabels[status]}" করা হয়েছে`);
    const listRes = await apiFetch<{ item: CorpRow }>(`/api/admin/corporate/${detail._id}`);
    if (listRes.ok) setDetail(listRes.data.item);
    await fetchItems();
  };

  if (!ready || !contentReady)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );

  const filtered = items.filter((item) => {
    if (statusFilter && item.paymentStatus !== statusFilter) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">কর্পোরেট</h1>
          <p className="text-sm text-muted-foreground">
            {toBanglaNumber(items.length)}টি কর্পোরেট অ্যাকাউন্ট
          </p>
        </div>
        <button
          onClick={startNew}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> নতুন কর্পোরেট অ্যাকাউন্ট
        </button>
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
            placeholder="প্রতিষ্ঠান, ইমেইল বা চালান নম্বর খুঁজুন..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} w-auto`}
        >
          <option value="">সব অবস্থা</option>
          <option value="pending">পেমেন্ট পেন্ডিং</option>
          <option value="paid">পরিশোধিত</option>
          <option value="expired">মেয়াদ শেষ</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {items.length === 0
            ? "এখনো কোনো কর্পোরেট অ্যাকাউন্ট নাই।"
            : "কোনো ফলাফল পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">প্রতিষ্ঠান</th>
                <th className="px-4 py-3 font-medium">আসন</th>
                <th className="px-4 py-3 font-medium">মেয়াদ</th>
                <th className="px-4 py-3 font-medium">মোট মূল্য</th>
                <th className="px-4 py-3 font-medium">চালান</th>
                <th className="px-4 py-3 font-medium">অবস্থা</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr
                  key={item._id}
                  onClick={() => void openDetail(item)}
                  className="cursor-pointer border-b border-border/50 last:border-0 hover:bg-muted/50"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium">{item.institutionName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.institutionType || "—"} ·{" "}
                      {toBanglaNumber(item.members.length)} জন ছাত্র যোগ করা
                    </p>
                  </td>
                  <td className="px-4 py-3">{toBanglaNumber(item.seats)}</td>
                  <td className="px-4 py-3">{toBanglaNumber(item.months)} মাস</td>
                  <td className="px-4 py-3 font-medium">{formatTaka(item.total)}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{item.invoiceNo}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                        item.paymentStatus === "paid"
                          ? "bg-emerald-100 text-emerald-700"
                          : item.paymentStatus === "expired"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {statusLabels[item.paymentStatus]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* তৈরি / সম্পাদনা মোডাল */}
      <Modal
        open={showForm}
        title={editing ? "কর্পোরেট অ্যাকাউন্ট সম্পাদনা" : "নতুন কর্পোরেট অ্যাকাউন্ট"}
        onClose={() => setShowForm(false)}
      >
        <div className="space-y-3 text-sm">
          <Field label="প্রতিষ্ঠানের নাম" htmlFor="corp-name">
            <input
              id="corp-name"
              className={inputClass}
              value={form.institutionName}
              onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="প্রকার" htmlFor="corp-type">
              <select
                id="corp-type"
                className={inputClass}
                value={form.institutionType}
                onChange={(e) => setForm({ ...form, institutionType: e.target.value })}
              >
                <option value="">— বেছে নিন —</option>
                {institutionTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="যোগাযোগের নাম" htmlFor="corp-contact">
              <input
                id="corp-contact"
                className={inputClass}
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="মোবাইল" htmlFor="corp-phone">
              <input
                id="corp-phone"
                className={inputClass}
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              />
            </Field>
            <Field label="ইমেইল" htmlFor="corp-email">
              <input
                id="corp-email"
                type="email"
                className={inputClass}
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label={`আসন সংখ্যা (ন্যূনতম ${toBanglaNumber(CORPORATE_MIN_STUDENTS)})`}
              htmlFor="corp-seats"
            >
              <input
                id="corp-seats"
                type="number"
                min={CORPORATE_MIN_STUDENTS}
                className={inputClass}
                value={form.seats}
                onChange={(e) => setForm({ ...form, seats: e.target.value })}
              />
            </Field>
            <Field label="মেয়াদ" htmlFor="corp-months">
              <select
                id="corp-months"
                className={inputClass}
                value={form.months}
                onChange={(e) => setForm({ ...form, months: e.target.value })}
              >
                {corporateDurations.map((d) => (
                  <option key={d.months} value={d.months}>
                    {d.label}
                    {d.discountPercent > 0 ? ` (${toBanglaNumber(d.discountPercent)}% ছাড়)` : ""}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {breakdown && (
            <div className="rounded-lg bg-muted p-3 text-xs">
              <div className="flex justify-between">
                <span>
                  {toBanglaNumber(seatsNum)} আসন × {toBanglaNumber(monthsNum)} মাস
                </span>
                <span>{formatTaka(breakdown.subtotal)}</span>
              </div>
              {breakdown.discount > 0 && (
                <div className="mt-1 flex justify-between text-emerald-600">
                  <span>{toBanglaNumber(breakdown.discountPercent)}% ছাড়</span>
                  <span>−{formatTaka(breakdown.discount)}</span>
                </div>
              )}
              <div className="mt-1 flex justify-between text-sm font-semibold">
                <span>মোট (চালান)</span>
                <span>{formatTaka(breakdown.total)}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="পেমেন্টের অবস্থা" htmlFor="corp-status">
              <select
                id="corp-status"
                className={inputClass}
                value={form.paymentStatus}
                onChange={(e) =>
                  setForm({ ...form, paymentStatus: e.target.value as FormState["paymentStatus"] })
                }
              >
                <option value="pending">পেমেন্ট পেন্ডিং</option>
                <option value="paid">পরিশোধিত</option>
                <option value="expired">মেয়াদ শেষ</option>
              </select>
            </Field>
            <Field label="নোট (ঐচ্ছিক)" htmlFor="corp-notes">
              <input
                id="corp-notes"
                className={inputClass}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Field>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setShowForm(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
          >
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
      </Modal>

      {/* বিস্তারিত: ছাত্র তালিকা, ছাত্র যোগ, CSV ইমপোর্ট */}
      <Modal open={detail !== null} title="কর্পোরেট অ্যাকাউন্ট" onClose={closeDetail}>
        {detail && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-lg font-semibold">{detail.institutionName}</p>
              <p className="text-xs text-muted-foreground">
                {detail.institutionType || "—"} · {detail.invoiceNo}
                {detail.contactName && ` · ${detail.contactName}`}
                {detail.contactPhone && ` · ${detail.contactPhone}`}
                {detail.contactEmail && ` · ${detail.contactEmail}`}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-muted p-2">
                <p className="text-lg font-semibold">{toBanglaNumber(detail.seats)}</p>
                <p className="text-xs text-muted-foreground">আসন</p>
              </div>
              <div className="rounded-lg bg-muted p-2">
                <p className="text-lg font-semibold">{toBanglaNumber(detail.months)}</p>
                <p className="text-xs text-muted-foreground">মাস</p>
              </div>
              <div className="rounded-lg bg-muted p-2">
                <p className="text-lg font-semibold">{formatTaka(detail.total)}</p>
                <p className="text-xs text-muted-foreground">চালান</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">পেমেন্টের অবস্থা:</span>
              {(Object.keys(statusLabels) as CorpRow["paymentStatus"][]).map((s) => (
                <button
                  key={s}
                  onClick={() => void setDetailStatus(s)}
                  disabled={markingStatus || detail.paymentStatus === s}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
                    detail.paymentStatus === s
                      ? "bg-primary text-primary-foreground"
                      : "border border-border hover:bg-muted"
                  }`}
                >
                  {statusLabels[s]}
                </button>
              ))}
              {detail.paidUntil && (
                <span className="text-xs text-muted-foreground">
                  মেয়াদ: {dayOf(detail.paidUntil)} পর্যন্ত
                </span>
              )}
            </div>

            <div className="border-t border-border pt-4">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Users size={13} /> যোগ করা ছাত্র (
                {toBanglaNumber(detail.members.length)})
              </h4>

              <div className="mb-3 rounded-lg border border-border p-3">
                <div className="grid grid-cols-[110px_1fr_1fr_auto] items-end gap-2">
                  <select
                    value={studentType}
                    onChange={(e) =>
                      setStudentType(e.target.value as "email" | "phone")
                    }
                    className={inputClass}
                    aria-label="ছাত্রের ধরন"
                  >
                    <option value="email">ইমেইল</option>
                    <option value="phone">মোবাইল</option>
                  </select>
                  <input
                    className={inputClass}
                    placeholder={
                      studentType === "email" ? "student@example.com" : "01XXXXXXXXX"
                    }
                    value={studentValue}
                    onChange={(e) => setStudentValue(e.target.value)}
                    aria-label="ইমেইল বা মোবাইল নম্বর"
                  />
                  <input
                    className={inputClass}
                    placeholder="নাম (ঐচ্ছিক)"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    aria-label="নাম"
                  />
                  <button
                    onClick={() => void addStudent()}
                    disabled={addingStudent}
                    className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
                  >
                    {addingStudent ? "যোগ হচ্ছে..." : "যোগ"}
                  </button>
                </div>
              </div>

              <details className="mb-3 rounded-lg border border-border p-3">
                <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
                  <Upload size={13} /> একাধিক ছাত্র যোগ করুন (CSV)
                </summary>
                <p className="mt-2 text-xs text-muted-foreground">
                  প্রতি লাইনে: নাম, ইমেইল, মোবাইল — কমা দিয়ে আলাদা (কোনো ঘর খালি রাখা যায়)
                </p>
                <textarea
                  rows={4}
                  className={`${inputClass} mt-2 font-mono text-xs`}
                  placeholder={"রহিম,rahim@example.com,\nকরিম, 01712345678"}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
                <button
                  onClick={() => void importCsv()}
                  disabled={importingCsv}
                  className="mt-2 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
                >
                  {importingCsv ? "ইমপোর্ট হচ্ছে..." : "CSV ইমপোর্ট করুন"}
                </button>
              </details>

              {detail.members.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  এখনো কোনো ছাত্র যোগ করা হয়নি।
                </p>
              ) : (
                <ul className="max-h-40 space-y-1 overflow-y-auto">
                  {detail.members.map((m) => (
                    <li key={m._id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="min-w-0 truncate">
                        {m.name || "—"}{" "}
                        <span className="text-muted-foreground">
                          {m.email || m.phone}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
                          {sourceLabels[m.source]}
                        </span>
                        <span className="text-muted-foreground">{dayOf(m.addedAt)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {detail.notes && (
              <div>
                <h4 className="mb-1 text-xs font-semibold text-muted-foreground">নোট</h4>
                <p className="text-xs">{detail.notes}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <button
                onClick={() => startEdit(detail)}
                className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
              >
                <Pencil size={13} /> সম্পাদনা
              </button>
              <button
                onClick={() => void handleDelete(detail)}
                className="flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
              >
                <Trash2 size={13} /> মুছুন
              </button>
              <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                <FileText size={13} /> তৈরি: {formatDateTime(new Date(detail.createdAt).getTime())}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
