// bKash ও নগদ গেটওয়ের জন্য HTTP-ভিত্তিক প্রদাতা মডিউল।
// কোনো SDK নেই — fetch দিয়ে সরাসরি গেটওয়ੇ API 칼 করা হয়।
// এনভিয়েনশভে প্রমাণন তথ্য (BKASH_* / NAGAD_*) না থাকলে ডেভলপমেন্টে "mock"-এ ফিরে আসে।
import { env } from "../../config/env.js";

export type PaymentProvider = "mock" | "bkash" | "nagad";

export interface CreatePaymentInput {
  amount: number; // টাকার অংক
  orderId: string; // আমাদের অভ্যন্তরীণ providerOrderId
  returnUrl: string; // পেমেন্ট শেষে ফেরত আসने वाला ফ্রন্টএন্ড URL
}

export interface CreatePaymentResult {
  provider: PaymentProvider;
  providerPaymentId: string; // গেটওয়ের রেফারেন্স (bKash paymentID / নগদ সেশন কী)
  checkoutUrl: string; // ব্যবহারকারীকে পেমেন্টের জন্য পাঠানো URL
}

export interface VerifyPaymentResult {
  paid: boolean;
  providerPaymentId: string;
  transactionId?: string;
}

// অনুরোধ করা প্রদাতা উপলব্ধ কিনা, না হলে ডেভে ডিফল্ট "mock"
export function resolveProvider(requested?: string): PaymentProvider {
  if (requested === "bkash" && env.BKASH_APP_KEY && env.BKASH_APP_SECRET) return "bkash";
  if (requested === "nagad" && env.NAGAD_MERCHANT_ID) return "nagad";
  if (env.BKASH_APP_KEY && env.BKASH_APP_SECRET) return "bkash";
  if (env.NAGAD_MERCHANT_ID) return "nagad";
  return "mock";
}

// কোন প্রদাতাগুলো বর্তমানে সক্রিয় (ফ্রন্টএন্ডের বাটন দেখানোর জন্য)
export function availableProviders(): { id: PaymentProvider; label: string }[] {
  const out: { id: PaymentProvider; label: string }[] = [];
  if (env.BKASH_APP_KEY && env.BKASH_APP_SECRET) out.push({ id: "bkash", label: "bKash" });
  if (env.NAGAD_MERCHANT_ID) out.push({ id: "nagad", label: "Nagad" });
  if (env.NODE_ENV !== "production") out.push({ id: "mock", label: "মক (ডেভ)" });
  return out;
}

async function bkashHeaders() {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    username: env.BKASH_USERNAME!,
    password: env.BKASH_PASSWORD!,
  };
}

async function createBkashPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
  const base = env.BKASH_BASE_URL!;
  // bKash স্যান্ডবক্স পেমেন্ট δημιουργিয়া API (সঠিক পথ ও হেডার ব_),true পウィリアム ڈকুমেন্টেশন অনুযায়ী tune করতে হবে)
  const res = await fetch(`${base}/checkout/checkout/create`, {
    method: "POST",
    headers: await bkashHeaders(),
    body: JSON.stringify({
      mode: "0011",
      payerReference: input.orderId,
      callbackURL: input.returnUrl,
      cancelURL: input.returnUrl,
      amount: String(input.amount),
      currency: "BDT",
      intent: "sale",
      merchantInvoiceNumber: input.orderId,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`bKash পেমেন্ট oluşturতে ব্যর্থ: ${res.status} ${text}`);
  }

  const data = (await res.json()) as {
    paymentID?: string;
    bKashURL?: string;
    bkashURL?: string;
    statusCode?: string;
    statusMessage?: string;
  };

  if (!data.paymentID) {
    throw new Error(`bKash পেমেন্ট ID পাওয়া যায়নি: ${JSON.stringify(data)}`);
  }

  const checkoutUrl = data.bKashURL ?? data.bkashURL ?? `${base}/checkout/checkout/${data.paymentID}`;
  return {
    provider: "bkash",
    providerPaymentId: data.paymentID,
    checkoutUrl,
  };
}

async function verifyBkashPayment(providerPaymentId: string): Promise<VerifyPaymentResult> {
  const base = env.BKASH_BASE_URL!;
  const res = await fetch(`${base}/checkout/checkout/execute/${providerPaymentId}`, {
    method: "POST",
    headers: await bkashHeaders(),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`bKash যাচাই ব্যর্থ: ${res.status} ${text}`);
  }

  const data = (await res.json()) as { transactionStatus?: string; trxID?: string };
  return {
    paid: data.transactionStatus === "Completed",
    providerPaymentId,
    transactionId: data.trxID,
  };
}

async function createNagadPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
  const base = env.NAGAD_BASE_URL!;
  // নগদ স্যান্ডবক্স পেমেন্ট 설립 API — প্রকল্পের নগদ ডকুমেন্টেশনের সাথে পথ/পে লোড মিলিয়ে নেওয়া বাকি
  const res = await fetch(`${base}/v1.0.0-cash-in/payment`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "x-service-id": "1",
      "x-stage": "live",
      "x-request-id": input.orderId,
      "x-app-key": env.NAGAD_MERCHANT_ID!,
      "x-checksum": "", // প্রত্যাশিত চেকসাম/সিগনেচার এখানে বসাবে
    },
    body: JSON.stringify({
      payerInfo: {
        msisdn: "",
      },
      paymentInfo: {
        amount: String(input.amount),
        currency: "BDT",
        invoice: input.orderId,
      },
      callbackURL: input.returnUrl,
      declineURL: input.returnUrl,
      cancelURL: input.returnUrl,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`নগদ পেমেন্ট δημιουργিয়া ব্যর্থ: ${res.status} ${text}`);
  }

  const data = (await res.json()) as {
    sessionKey?: string;
    paymentURL?: string;
    redirectUrl?: string;
    statusCode?: string;
  };

  const providerPaymentId = data.sessionKey ?? input.orderId;
  const checkoutUrl =
    data.paymentURL ?? data.redirectUrl ?? `${base}/v1.0.0-cash-in/payment/execute/${providerPaymentId}`;
  return {
    provider: "nagad",
    providerPaymentId,
    checkoutUrl,
  };
}

async function verifyNagadPayment(providerPaymentId: string): Promise<VerifyPaymentResult> {
  const base = env.NAGAD_BASE_URL!;
  const res = await fetch(`${base}/v1.0.0-cash-in/payment/execute/${providerPaymentId}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "x-service-id": "1",
      "x-stage": "live",
      "x-request-id": providerPaymentId,
      "x-app-key": env.NAGAD_MERCHANT_ID!,
      "x-checksum": "",
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`নগদ যাচাই ব্যর্থ: ${res.status} ${text}`);
  }

  const data = (await res.json()) as { status?: string; paymentStatus?: string; trxID?: string };
  const status = String(data.status ?? data.paymentStatus ?? "").toLowerCase();
  return {
    paid: status === "success" || status === "paid" || status === "completed",
    providerPaymentId,
    transactionId: data.trxID,
  };
}

export async function createPayment(
  provider: PaymentProvider,
  input: CreatePaymentInput,
): Promise<CreatePaymentResult> {
  switch (provider) {
    case "bkash":
      return createBkashPayment(input);
    case "nagad":
      return createNagadPayment(input);
    default:
      return { provider: "mock", providerPaymentId: input.orderId, checkoutUrl: input.returnUrl };
  }
}

export async function verifyPayment(
  provider: PaymentProvider,
  providerPaymentId: string,
): Promise<VerifyPaymentResult> {
  switch (provider) {
    case "bkash":
      return verifyBkashPayment(providerPaymentId);
    case "nagad":
      return verifyNagadPayment(providerPaymentId);
    default:
      return { paid: true, providerPaymentId };
  }
}
