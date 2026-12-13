// frontend/src/lib/api/client.ts

// ফ্রন্টএন্ড থেকে ব্যাকএন্ড এপিআই কল করার জন্য নিশ্চিত ঠিকানা
export const API_URL = "http://localhost:5000/api";

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; code: string; message: string };

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
};

// সার্ভারের ত্রুটির ছাঁচ
type ErrorBody = {
  error?: { code?: string; message?: string; details?: { path?: string; message?: string }[] };
  code?: string;
  message?: string;
};

const NETWORK_MESSAGE = "সার্ভারের সাথে যোগাযোগ করা যায়নি। ইন্টারনেট ও সার্ভার চালু আছে কিনা দেখুন";

function fallbackMessage(status: number): string {
  if (status === 401) return "লগইন করা নেই বা মেয়াদ শেষ। আবার লগইন করুন";
  if (status === 413) return "পাঠানো তথ্য অনেক বড়";
  if (status === 429) return "অনেক বেশি অনুরোধ; একটু পরে চেষ্টা করুন";
  if (status >= 500) return "সার্ভারে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন";
  return "অনুরোধটি সম্পন্ন করা যায়নি";
}

// ব্যাকএন্ডে অনুরোধ
export async function apiFetch<T = unknown>(path: string, options: Options = {}): Promise<ApiResult<T>> {
  // path যদি /content দিয়ে শুরু হয়, তবে API_URL এর সাথে যুক্ত হবে
  // লক্ষ্য করুন: API_URL এ ইতিমধ্যে /api আছে
  const url = path.startsWith("/api") ? `${API_URL.replace("/api", "")}${path}` : `${API_URL}${path}`;
  
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      credentials: "include",
      cache: "no-store",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    return { ok: false, status: 0, code: "NETWORK", message: NETWORK_MESSAGE };
  }

  if (response.status === 204) {
    return { ok: true, status: 204, data: undefined as T };
  }

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    // JSON নয়
  }

  if (!response.ok) {
    const body = (json ?? {}) as ErrorBody;
    const detail = body.error?.details?.[0];
    const base = body.error?.message ?? body.message ?? fallbackMessage(response.status);
    return {
      ok: false,
      status: response.status,
      code: body.error?.code ?? body.code ?? "ERROR",
      message: detail?.message && body.error?.code === "VALIDATION_ERROR" ? `${base}: ${detail.message}` : base,
    };
  }

  return { ok: true, status: response.status, data: json as T };
}

export const seg = (value: string) => encodeURIComponent(value);