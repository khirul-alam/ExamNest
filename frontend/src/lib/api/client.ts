// frontend/src/lib/api/client.ts

// ব্যাকএন্ডের ঠিকানা (.env.local-এ NEXT_PUBLIC_API_URL; না দিলে লোকাল সার্ভার)
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").replace(/\/$/, "");

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; code: string; message: string };

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
};

// সার্ভারের ত্রুটির ছাঁচ: { error: { code, message, details? } } (Better Auth: { code, message })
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

// ব্যাকএন্ডে অনুরোধ: সেশন কুকি সঙ্গে যায়; ব্যর্থ হলে বাংলা বার্তাসহ ফলাফল ফেরত দেয় (ত্রুটি ছোঁড়ে না)
export async function apiFetch<T = unknown>(path: string, options: Options = {}): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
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
    // JSON নয়; নিচে স্ট্যাটাস অনুযায়ী বার্তা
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

// ফর্মে পাঠানোর জন্য পথের অংশ নিরাপদ করা (স্লাগ বা আইডি)
export const seg = (value: string) => encodeURIComponent(value);