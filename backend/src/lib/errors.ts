// backend/src/lib/errors.ts

// সব ত্রুটি একই ছাঁচে ফেরত দেওয়ার জন্য নিজস্ব ত্রুটির ক্লাস
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const Errors = {
  unauthorized: () => new AppError(401, "UNAUTHORIZED", "লগইন করা নেই"),
  // অ্যাডমিন নয় এমন কেউ যেন অ্যাডমিন API-র অস্তিত্বই না জানে, তাই 403 নয়, 404
  notFound: () => new AppError(404, "NOT_FOUND", "পাওয়া যায়নি"),
  badRequest: (message = "অনুরোধ সঠিক নয়") => new AppError(400, "BAD_REQUEST", message),
  // নির্দিষ্ট তথ্য (বিষয়, টপিক ইত্যাদি) খুঁজে না পেলে; বার্তা সঙ্গে যায়
  missing: (message: string) => new AppError(404, "NOT_FOUND", message),
  // ব্যবসায়িক নিয়ম ভাঙলে (যেমন: যুক্ত টপিক মোছা); বার্তা অ্যাডমিনকে দেখানো হয়
  rule: (message: string) => new AppError(409, "RULE_VIOLATION", message),
};