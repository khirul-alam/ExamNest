// backend/src/modules/corporate/corporate.service.ts
import { writeAuditLog } from "../../lib/audit.js";
import { parseCsv } from "../../lib/csv.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "../content/content.ctx.js";
import { Corporate } from "./corporate.model.js";

// দরপত্রের ধ্রুবক (ফ্রন্টএন্ডের pricing.ts-র সঙ্গে মিলে আছে)
export const CORPORATE_PRICE_PER_STUDENT = 100;
export const CORPORATE_MIN_SEATS = 20;
export const CORPORATE_LONG_TERM_MONTHS = 24;
export const CORPORATE_LONG_TERM_DISCOUNT_PERCENT = 20;

export function calcCorporatePricing(seats: number, months: number) {
  const subtotal = seats * months * CORPORATE_PRICE_PER_STUDENT;
  const discountPercent =
    months >= CORPORATE_LONG_TERM_MONTHS ? CORPORATE_LONG_TERM_DISCOUNT_PERCENT : 0;
  const discount = Math.round((subtotal * discountPercent) / 100);
  return { subtotal, discountPercent, discount, total: subtotal - discount };
}

export type CorporateInput = {
  institutionName: string;
  institutionType?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  seats: number;
  months: number;
  paymentStatus?: "pending" | "paid" | "expired";
  notes?: string;
};

// সঠিক ইমেইল / বাংলাদেশি মোবাইল নম্বর চিনতে
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 01XXXXXXXXX (11 ডিজিট) বা +8801XXXXXXXXX
function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/[^\d]/g, "");
  if (digits.length === 13 && digits.startsWith("880")) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith("1")) digits = "0" + digits;
  return /^01\d{9}$/.test(digits) ? digits : null;
}

// চলতি বছরের চালান নম্বর: INV-2026-0001
async function nextInvoiceNo(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await Corporate.countDocuments({ invoiceNo: new RegExp(`^INV-${year}-`) });
  return `INV-${year}-${String(count + 1).padStart(4, "0")}`;
}

export async function listCorporates(filter?: { status?: string; search?: string }) {
  const query: Record<string, unknown> = { deletedAt: { $exists: false } };
  if (filter?.status) query.paymentStatus = filter.status;
  if (filter?.search?.trim()) {
    const text = filter.search.trim();
    query.$or = [
      { institutionName: new RegExp(text, "i") },
      { contactEmail: new RegExp(text, "i") },
      { invoiceNo: new RegExp(text, "i") },
    ];
  }
  return Corporate.find(query).sort({ createdAt: -1 }).lean();
}

export async function getCorporate(id: string) {
  const item = await Corporate.findOne({ _id: id, deletedAt: { $exists: false } }).lean();
  if (!item) throw Errors.missing("কর্পোরেট অ্যাকাউন্টটি পাওয়া যায়নি");
  return item;
}

export async function createCorporate(ctx: Ctx, input: CorporateInput) {
  if (!input.institutionName?.trim()) throw Errors.badRequest("প্রতিষ্ঠানের নাম দিতে হবে");
  if (!Number.isInteger(input.seats) || input.seats < CORPORATE_MIN_SEATS) {
    throw Errors.badRequest(`কর্পোরেটে ন্যূনতম ${CORPORATE_MIN_SEATS} আসন লাগে`);
  }
  if (!Number.isInteger(input.months) || input.months < 1) {
    throw Errors.badRequest("মেয়াদ কমপক্ষে ১ মাস হতে হবে");
  }

  const pricing = calcCorporatePricing(input.seats, input.months);
  const status = input.paymentStatus ?? "pending";
  const created = await Corporate.create({
    institutionName: input.institutionName.trim(),
    institutionType: input.institutionType?.trim() ?? "",
    contactName: input.contactName?.trim() ?? "",
    contactPhone: input.contactPhone?.trim() ?? "",
    contactEmail: input.contactEmail?.trim().toLowerCase() ?? "",
    seats: input.seats,
    months: input.months,
    ...pricing,
    invoiceNo: await nextInvoiceNo(),
    paymentStatus: status,
    paidUntil: status === "paid" ? addMonths(new Date(), input.months) : null,
    notes: input.notes?.trim() ?? "",
  });

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "corporate.create",
    entityType: "corporate",
    entityId: String(created._id),
    after: {
      institutionName: created.institutionName,
      seats: created.seats,
      months: created.months,
      total: created.total,
      paymentStatus: status,
    },
  });
  return created.toObject();
}

export type CorporateUpdateInput = {
  institutionName?: string;
  institutionType?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  seats?: number;
  months?: number;
  paymentStatus?: "pending" | "paid" | "expired";
  notes?: string;
};

// আসন বা মেয়াদ বদলালে দরপাতল নতুন করে হিসাব হয়; "paid" করলে মেয়াদ শেষের তারিখ বসে
export async function updateCorporate(ctx: Ctx, id: string, input: CorporateUpdateInput) {
  const item = await Corporate.findOne({ _id: id, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("কর্পোরেট অ্যাকাউন্টটি পাওয়া যায়নি");
  const before = item.toObject();

  if (input.institutionName !== undefined) item.institutionName = input.institutionName.trim();
  if (input.institutionType !== undefined) item.institutionType = input.institutionType.trim();
  if (input.contactName !== undefined) item.contactName = input.contactName.trim();
  if (input.contactPhone !== undefined) item.contactPhone = input.contactPhone.trim();
  if (input.contactEmail !== undefined)
    item.contactEmail = input.contactEmail.trim().toLowerCase();
  if (input.seats !== undefined || input.months !== undefined) {
    if (input.seats !== undefined && (!Number.isInteger(input.seats) || input.seats < CORPORATE_MIN_SEATS)) {
      throw Errors.badRequest(`কর্পোরেটে ন্যূনতম ${CORPORATE_MIN_SEATS} আসন লাগে`);
    }
    if (input.months !== undefined && (!Number.isInteger(input.months) || input.months < 1)) {
      throw Errors.badRequest("মেয়াদ কমপক্ষে ১ মাস হতে হবে");
    }
    const pricing = calcCorporatePricing(input.seats ?? item.seats, input.months ?? item.months);
    if (input.seats !== undefined) item.seats = input.seats;
    if (input.months !== undefined) item.months = input.months;
    item.subtotal = pricing.subtotal;
    item.discountPercent = pricing.discountPercent;
    item.total = pricing.total;
  }
  if (input.paymentStatus !== undefined) {
    item.paymentStatus = input.paymentStatus;
    if (input.paymentStatus === "paid") {
      item.paidUntil = addMonths(new Date(), item.months);
    } else if (input.paymentStatus === "pending") {
      item.paidUntil = null;
    }
  }
  if (input.notes !== undefined) item.notes = input.notes.trim();

  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "corporate.update",
    entityType: "corporate",
    entityId: id,
    before,
    after: item.toObject(),
  });
  return item.toObject();
}

export async function deleteCorporate(ctx: Ctx, id: string) {
  const item = await Corporate.findOne({ _id: id, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("কর্পোরেট অ্যাকাউন্টটি পাওয়া যায়নি");

  item.deletedAt = new Date();
  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "corporate.delete",
    entityType: "corporate",
    entityId: id,
    before: { institutionName: item.institutionName, invoiceNo: item.invoiceNo },
  });
}

// একক ছাত্র যোগ: ইমেইল বা মোবাইল নম্বর
export async function addStudent(ctx: Ctx, id: string, input: { type: "email" | "phone"; value: string; name?: string }) {
  const item = await Corporate.findOne({ _id: id, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("কর্পোরেট অ্যাকাউন্টটি পাওয়া যায়নি");

  let email = "";
  let phone = "";
  if (input.type === "email") {
    email = input.value.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw Errors.badRequest("ইমেইল ঠিকানাটি সঠিক নয়");
  } else {
    phone = normalizePhone(input.value) ?? "";
    if (!phone) throw Errors.badRequest("মোবাইল নম্বরটি সঠিক নয় (যেমন 01712345678)");
  }

  // একই ইমেইল/নম্বর আগে থেকে থাকলে আবার যোগ হবে না
  const exists = item.members.some(
    (m) => (email !== "" && m.email === email) || (phone !== "" && m.phone === phone),
  );
  if (exists) throw Errors.rule("এই ছাত্র আগে থেকেই তালিকায় আছে");

  item.members.push({
    name: input.name?.trim() ?? "",
    email,
    phone,
    source: input.type,
  });
  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "corporate.student_add",
    entityType: "corporate",
    entityId: id,
    after: { email, phone, memberCount: item.members.length },
  });
  return { item: item.toObject(), added: 1, skipped: 0 };
}

// CSV-র প্রতিটি সারি: নাম, ইমেইল, মোবাইল (কোনোটাও বাদ যায়; ইমেইল/মোবাইল একটি লাগবে)
export async function addStudentsCsv(ctx: Ctx, id: string, csvText: string) {
  const item = await Corporate.findOne({ _id: id, deletedAt: { $exists: false } });
  if (!item) throw Errors.missing("কর্পোরেট অ্যাকাউন্টটি পাওয়া যায়নি");

  const result = parseCsv(csvText);
  if (!result.ok) throw Errors.badRequest(result.message);

  const known = new Set<string>();
  for (const m of item.members) {
    if (m.email) known.add(m.email);
    if (m.phone) known.add(m.phone);
  }

  let added = 0;
  let skipped = 0;
  for (const row of result.rows) {
    const cells = row.map((c) => c.trim());
    // হেডার সারি (name, email, phone...) বাদ
    const first = cells[0]?.toLowerCase();
    if (first === "name" || first === "email") continue;

    let email = "";
    let phone = "";
    let name = "";
    for (const cell of cells) {
      if (!cell) continue;
      if (EMAIL_RE.test(cell)) {
        email = cell.toLowerCase();
        continue;
      }
      const normalized = normalizePhone(cell);
      if (normalized) {
        phone = normalized;
        continue;
      }
      if (!name) name = cell;
    }

    if (!email && !phone) {
      skipped += 1;
      continue;
    }
    if (known.has(email) || known.has(phone)) {
      skipped += 1;
      continue;
    }
    known.add(email);
    known.add(phone);
    item.members.push({ name, email, phone, source: "csv" });
    added += 1;
  }

  await item.save();
  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "corporate.student_add_csv",
    entityType: "corporate",
    entityId: id,
    after: { added, skipped, memberCount: item.members.length },
  });
  return { item: item.toObject(), added, skipped };
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}
