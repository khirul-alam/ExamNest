// frontend/src/lib/api/public-data.ts
// চাকরির বিজ্ঞপ্তি ও কারেন্ট অ্যাফেয়ার্স — ব্যাকএন্ড API থেকে ফেচ করে
// frontend-এর demo type-এ map করা।
import { apiFetch } from "./client";
import type { JobItem } from "../jobs-data";
import type { CurrentAffairsItem } from "../current-affairs-data";

// ---- ব্যাকএন্ডের আসল DTO (slug-ই পরিচয়) ----

export type ApiJob = {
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

export type ApiCurrentAffairs = {
  _id: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  detail: string;
  date: string;
  source: string;
  important: boolean;
  status: string;
};

// ---- DTO → frontend demo type ----

export function apiJobToItem(job: ApiJob): JobItem {
  return {
    id: job.slug, // URL ও key হিসেবে slug ব্যবহৃত হবে
    org: job.org,
    category: job.category as JobItem["category"],
    summary: job.summary,
    posts: job.posts,
    salary: job.salary,
    deadline: job.deadline,
    publishedAt: job.publishedAt,
    qualification: job.qualification,
    applyInfo: job.applyInfo,
    applyUrl: job.applyUrl,
  };
}

export function apiCurrentAffairsToItem(item: ApiCurrentAffairs): CurrentAffairsItem {
  return {
    id: item.slug,
    category: item.category as CurrentAffairsItem["category"],
    title: item.title,
    summary: item.summary,
    detail: item.detail,
    date: item.date,
    source: item.source,
    important: item.important,
  };
}

// ---- পাবলিক ফেচ ----

export async function getApiJobs(category?: string) {
  const query = category ? `?category=${encodeURIComponent(category)}` : "";
  return apiFetch<{ jobs: ApiJob[] }>(`/jobs${query}`);
}

export async function getApiJobBySlug(slug: string) {
  return apiFetch<{ job: ApiJob }>(`/jobs/${slug}`);
}

export async function getApiCurrentAffairs(category?: string) {
  const query = category ? `?category=${encodeURIComponent(category)}` : "";
  return apiFetch<{ items: ApiCurrentAffairs[] }>(`/current-affairs${query}`);
}

export async function getApiCurrentAffairsBySlug(slug: string) {
  return apiFetch<{ item: ApiCurrentAffairs }>(`/current-affairs/${slug}`);
}
