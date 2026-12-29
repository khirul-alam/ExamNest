// backend/src/lib/auth.ts
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { admin } from "better-auth/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { env, isProduction } from "../config/env.js";
import { getNativeDb } from "../db/connect.js";
import { sendMail } from "./mailer.js";
import { validatePasswordPolicy } from "./password-policy.js";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./password-policy.js";

// যে পথগুলোতে নতুন পাসওয়ার্ড আসে এবং সেগুলোর বডিতে পাসওয়ার্ডের ঘরের নাম
const PASSWORD_FIELD_BY_PATH: Record<string, string> = {
  "/sign-up/email": "password",
  "/reset-password": "newPassword",
  "/change-password": "newPassword",
  "/set-password": "newPassword",
};

function buildAuth() {
  const { db, client } = getNativeDb();

  return betterAuth({
    appName: "ExamNest",
    baseURL: env.SERVER_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: mongodbAdapter(db, { client }),

    // অ্যাডমিন প্লাগিন: listUsers, banUser, unbanUser ইত্যাদি এন্ডপয়েন্ট দেয়
    // এই অ্যাপের role-এর নাম "admin" না — "super_admin"/"content_admin"
    // প্লাগিন চায়: adminRoles-এর প্রতিটি role প্লাগিনের roles কনফিগেশনে defined হতে হবে
    plugins: [
      admin({
        adminRoles: ["super_admin", "content_admin"],
        roles: {
          super_admin: adminAc,
          content_admin: adminAc,
          user: userAc,
        },
      }),
    ],

    // শুধু ফ্রন্টএন্ড থেকে আসা অনুরোধ বিশ্বাসযোগ্য —
    // ডেভে ব্রাউজার 127.0.0.1:3000-এও চলে, তাই দুটোই গ্রহণযোগ্য
    trustedOrigins: isProduction
      ? [env.CLIENT_URL]
      : [env.CLIENT_URL, "http://127.0.0.1:3000"],

    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      // ইমেইল সেবা বসার পর এটি true করা হবে (এখন true করলে কেউ লগইন করতে পারবে না)
      requireEmailVerification: false,
      sendResetPassword: async ({ user, url }) => {
        void sendMail({
          to: user.email,
          subject: "ExamNest — পাসওয়ার্ড রিসেট",
          text: "পাসওয়ার্ড রিসেট করতে লিংকে ক্লিক করুন",
          link: url,
        });
      },
    },

    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        void sendMail({
          to: user.email,
          subject: "ExamNest — ইমেইল যাচাই",
          text: "ইমেইল যাচাই করতে লিংকে ক্লিক করুন",
          link: url,
        });
      },
    },

    user: {
      additionalFields: {
        // input: false মানে ব্যবহারকারী নিজে সাইন-আপ বা প্রোফাইল আপডেটে role পাঠালেও তা গ্রহণ হবে না
        role: {
          type: "string",
          required: false,
          defaultValue: "user",
          input: false,
        },
      },
    },

    session: {
      expiresIn: 60 * 60 * 24 * 7, // ৭ দিন
      updateAge: 60 * 60 * 24, // প্রতিদিন একবার নবায়ন
      cookieCache: { enabled: false }, // ভূমিকা বদলালে যেন সঙ্গে সঙ্গে কার্যকর হয়
    },

    // Google দিয়ে লগইন — CLIENT_ID/SECRET .env-এ থাকলেই চালু
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
            },
          },
        }
      : {}),

    // Better Auth-এর নিজস্ব রেট লিমিট (সাইন-ইন ইত্যাদিতে কড়া)
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 20 },
        "/sign-up/email": { window: 60, max: 15 },
        "/request-password-reset": { window: 60, max: 3 },
      },
    },

    advanced: {
      useSecureCookies: isProduction,
      // লোকাল ডেভেলপমেন্টে সব অনুরোধ 127.0.0.1 থেকে আসে, তাই একই বাকেট শেয়ার হয়;
      // প্রোডাকশনে প্রক্সি পিছনে থেকে Ip-headers পেলে বাস্তব ক্লায়েন্ট IP অনুযায়ী বাকেট আলাদা হবে।
      ipAddress: {
        trustedProxies: ["127.0.0.1", "::1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"],
      },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProduction,
      },
      ...(env.COOKIE_DOMAIN
        ? { crossSubDomainCookies: { enabled: true, domain: env.COOKIE_DOMAIN } }
        : {}),
    },

    // সার্ভারে পাসওয়ার্ড নীতি: সব পাসওয়ার্ড-সংক্রান্ত পথে প্রয়োগ হয়
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const field = PASSWORD_FIELD_BY_PATH[ctx.path];
        if (!field) return;

        const body = (ctx.body ?? {}) as Record<string, unknown>;
        const password = body[field];
        if (typeof password !== "string") return;

        const message = validatePasswordPolicy(password);
        if (message) {
          throw new APIError("BAD_REQUEST", { message, code: "WEAK_PASSWORD" });
        }
      }),
    },
  });
}

export type Auth = ReturnType<typeof buildAuth>;

let authInstance: Auth | null = null;

// ডাটাবেজ কানেক্ট হওয়ার পর একবার চালাতে হবে
export function initAuth(): Auth {
  authInstance ??= buildAuth();
  return authInstance;
}

export function getAuth(): Auth {
  if (!authInstance) throw new Error("initAuth() আগে চালাতে হবে");
  return authInstance;
}
