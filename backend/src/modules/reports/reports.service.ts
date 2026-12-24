// backend/src/modules/reports/reports.service.ts
// রিপোর্ট সার্ভিস: বিদ্যমান কালেকশন থেকে আকারিঙকরণ (user, subjects, mcqs,
// user_exam_attempts, payment_orders, corporate_accounts, premium_status) — নতুন মডেল নেই
import { getNativeDb } from "../../db/connect.js";
import { Subject } from "../content/subject.model.js";
import { Mcq } from "../content/mcq.model.js";
import { ModelTest } from "../model-test/model-test.model.js";
import { UserExamAttempt } from "../attempt/attempt.model.js";
import { PaymentOrder } from "../payment/payment.model.js";
import { Corporate } from "../corporate/corporate.model.js";
import { Plan } from "../plans/plan.model.js";
import { PremiumStatus } from "../premium/premium.model.js";

// ফিল্টার: তারিখ-পরিসর (ISO "YYYY-MM-DD"), বিষয়, পরীক্ষা (মাডেল টেস্ট টাইটেল), প্রতিষ্ঠান
export interface ReportFilters {
  from?: string;
  to?: string;
  subject?: string;
  exam?: string;
  institution?: string;
}

// সারাংশ — পেজের উপরের স্ট্যাট কার্ডের জন্য
export interface ReportSummary {
  users: number;
  subjects: number;
  mcqPublished: number;
  modelTests: number;
  attempts: number;
  premiumActive: number;
  revenueTaka: number;
  corporateRevenueTaka: number;
}

// বিষয়ভিত্তিক পরিসংখ্যান
export interface SubjectRow {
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

// পরীক্ষা (মাডেল টেস্ট)ভিত্তিক পরিসংখ্যান
export interface ExamRow {
  slug: string;
  title: string;
  status: string;
  isPremium: boolean;
  attemptCount: number;
  avgPercent: number | null;
  passRate: number | null;
}

// পেমেন্ট পরিসংখ্যান (পরিশোধিত অর্ডার, প্ল্যানভিত্তিক)
export interface PaymentRow {
  planId: string;
  planLabel: string;
  orderCount: number;
  revenueTaka: number;
}

// প্রতিষ্ঠানভিত্তিক তালিকা
export interface InstitutionRow {
  institutionName: string;
  institutionType: string;
  seats: number;
  total: number;
  paymentStatus: string;
  memberCount: number;
}

// তারিখ-ফিল্টার দিয়ে attempt ম্যাচের শর্ত (practice + model, subjectSlug/title আলাদা)
function attemptDateFilter(filters: ReportFilters): Record<string, unknown> {
  const startedAt: Record<string, unknown> = {};
  if (filters.from) startedAt.$gte = new Date(`${filters.from}T00:00:00`);
  if (filters.to) startedAt.$lte = new Date(`${filters.to}T23:59:59.999`);
  return startedAt;
}

// সারাংশ (ফিল্টার-মুফত — সারা সাইটের উচ্চ-স্তরের পরিসংখ্যান)
export async function getReportSummary(): Promise<ReportSummary> {
  const { db } = getNativeDb();
  const [users, subjects, mcqPublished, modelTests, attempts, premiumActive, paid, corporate] =
    await Promise.all([
      db.collection("user").countDocuments(),
      Subject.countDocuments(),
      Mcq.countDocuments({ status: "published", deletedAt: null }),
      ModelTest.countDocuments({ status: "published", deletedAt: null }),
      UserExamAttempt.countDocuments(),
      PremiumStatus.countDocuments({ paidUntil: { $gt: new Date() } }),
      PaymentOrder.aggregate([
        { $match: { status: "paid" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Corporate.aggregate([
        { $match: { paymentStatus: "paid", deletedAt: null } },
        { $group: { _id: null, total: { $sum: "$total" } } },
      ]),
    ]);
  return {
    users,
    subjects,
    mcqPublished,
    modelTests,
    attempts,
    premiumActive,
    revenueTaka: paid[0]?.total ?? 0,
    corporateRevenueTaka: corporate[0]?.total ?? 0,
  };
}

// বিষয়ভিত্তিক MCQ + প্র্যাকটিস attempt পরিসংখ্যান
export async function getSubjectRows(filters: ReportFilters): Promise<SubjectRow[]> {
  const [subjects, mcqStats, attemptStats] = await Promise.all([
    Subject.find().sort({ order: 1 }),
    Mcq.aggregate([
      { $match: { deletedAt: null } },
      {
        $group: {
          _id: "$primarySubjectSlug",
          total: { $sum: 1 },
          published: { $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] } },
        },
      },
    ]),
    UserExamAttempt.aggregate([
      {
        $match: {
          mode: "practice",
          ...(filters.subject ? { subjectSlug: filters.subject } : {}),
          ...(Object.keys(attemptDateFilter(filters)).length
            ? { startedAt: attemptDateFilter(filters) }
            : {}),
        },
      },
      {
        $group: {
          _id: "$subjectSlug",
          count: { $sum: 1 },
          avgPercent: { $avg: "$percent" },
          passRate: { $avg: { $cond: [{ $eq: ["$passed", true] }, 1, 0] } },
        },
      },
    ]),
  ]);
  const mcqBySlug = new Map(mcqStats.map((s) => [s._id as string, s]));
  const attemptBySlug = new Map(attemptStats.map((s) => [s._id as string, s]));
  return subjects.map((s) => {
    const m = mcqBySlug.get(s.slug);
    const a = attemptBySlug.get(s.slug);
    return {
      slug: s.slug,
      name: s.name,
      nameEn: s.nameEn,
      access: s.access,
      mcqTotal: m?.total ?? 0,
      mcqPublished: m?.published ?? 0,
      attemptCount: a?.count ?? 0,
      avgPercent: a?.avgPercent != null ? a.avgPercent : null,
      passRate: a?.passRate != null ? a.passRate * 100 : null,
    };
  });
}

// পরীক্ষা (মাডেল টেস্ট)ভিত্তিক attempt পরিসংখ্যান
export async function getExamRows(filters: ReportFilters): Promise<ExamRow[]> {
  const [tests, stats] = await Promise.all([
    ModelTest.find({ deletedAt: null }).sort({ createdAt: -1 }),
    UserExamAttempt.aggregate([
      {
        $match: {
          mode: "model",
          ...(filters.exam ? { title: filters.exam } : {}),
          ...(filters.subject ? { subjectSlug: filters.subject } : {}),
          ...(Object.keys(attemptDateFilter(filters)).length
            ? { startedAt: attemptDateFilter(filters) }
            : {}),
        },
      },
      {
        $group: {
          _id: "$title",
          count: { $sum: 1 },
          avgPercent: { $avg: "$percent" },
          passRate: { $avg: { $cond: [{ $eq: ["$passed", true] }, 1, 0] } },
        },
      },
    ]),
  ]);
  const byTitle = new Map(stats.map((s) => [s._id as string, s]));
  return tests.map((t) => {
    const a = byTitle.get(t.title);
    return {
      slug: t.slug,
      title: t.title,
      status: t.status,
      isPremium: t.isPremium,
      attemptCount: a?.count ?? 0,
      avgPercent: a?.avgPercent != null ? a.avgPercent : null,
      passRate: a?.passRate != null ? a.passRate * 100 : null,
    };
  });
}

// পেমেন্ট পরিসংখ্যান (পরিশোধিত অর্ডার, প্ল্যানভিত্তিক)
export async function getPaymentRows(filters: ReportFilters): Promise<PaymentRow[]> {
  const createdAt: Record<string, unknown> = {};
  if (filters.from) createdAt.$gte = new Date(`${filters.from}T00:00:00`);
  if (filters.to) createdAt.$lte = new Date(`${filters.to}T23:59:59.999`);
  const [stats, plans] = await Promise.all([
    PaymentOrder.aggregate([
      { $match: { status: "paid", ...(Object.keys(createdAt).length ? { createdAt } : {}) } },
      {
        $group: {
          _id: "$planId",
          count: { $sum: 1 },
          total: { $sum: "$amount" },
        },
      },
    ]),
    Plan.find({ deletedAt: null }),
  ]);
  const labelById = new Map(plans.map((p) => [p.id, p.label]));
  return stats.map((s) => ({
    planId: s._id as string,
    planLabel: labelById.get(s._id as string) ?? (s._id as string),
    orderCount: s.count,
    revenueTaka: s.total,
  }));
}

// প্রতিষ্ঠানভিত্তিক তালিকা
export async function getInstitutionRows(filters: ReportFilters): Promise<InstitutionRow[]> {
  const query: Record<string, unknown> = { deletedAt: null };
  if (filters.institution) {
    const escaped = filters.institution.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.institutionName = new RegExp(escaped, "i");
  }
  const rows = await Corporate.find(query).sort({ createdAt: -1 });
  return rows.map((c) => ({
    institutionName: c.institutionName,
    institutionType: c.institutionType,
    seats: c.seats,
    total: c.total,
    paymentStatus: c.paymentStatus,
    memberCount: c.members.length,
  }));
}

// সব ধরনের রিপোর্ট একসাথে
export interface ReportData {
  summary: ReportSummary;
  subjects: SubjectRow[];
  exams: ExamRow[];
  payments: PaymentRow[];
  institutions: InstitutionRow[];
}

export async function getReports(filters: ReportFilters): Promise<ReportData> {
  const [summary, subjects, exams, payments, institutions] = await Promise.all([
    getReportSummary(),
    getSubjectRows(filters),
    getExamRows(filters),
    getPaymentRows(filters),
    getInstitutionRows(filters),
  ]);
  return { summary, subjects, exams, payments, institutions };
}
