// backend/src/lib/password-policy.ts

// সবচেয়ে প্রচলিত দুর্বল পাসওয়ার্ড (ছোট হাতের অক্ষরে তুলনা হয়)
const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "passw0rd", "p@ssw0rd", "p@ssword1",
  "12345678", "123456789", "1234567890", "qwerty123", "qwertyuiop", "qwerty12",
  "iloveyou", "welcome1", "welcome123", "admin123", "admin1234", "letmein123",
  "abc12345", "abcd1234", "11111111", "00000000", "bangladesh", "bangladesh1",
  "examnest", "examnest123", "monkey123", "dragon123", "football1", "sunshine1",
]);

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

// ফেরত দেয় ত্রুটির বার্তা; পাসওয়ার্ড ঠিক থাকলে null
export function validatePasswordPolicy(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `পাসওয়ার্ড কমপক্ষে ${PASSWORD_MIN_LENGTH} অক্ষরের হতে হবে`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `পাসওয়ার্ড সর্বোচ্চ ${PASSWORD_MAX_LENGTH} অক্ষরের হতে পারবে`;
  }
  if (!/[A-Z]/.test(password)) return "পাসওয়ার্ডে অন্তত একটি বড় হাতের ইংরেজি অক্ষর (A-Z) থাকতে হবে";
  if (!/[a-z]/.test(password)) return "পাসওয়ার্ডে অন্তত একটি ছোট হাতের ইংরেজি অক্ষর (a-z) থাকতে হবে";
  if (!/[0-9]/.test(password)) return "পাসওয়ার্ডে অন্তত একটি সংখ্যা (0-9) থাকতে হবে";
  if (!/[^A-Za-z0-9]/.test(password)) return "পাসওয়ার্ডে অন্তত একটি বিশেষ চিহ্ন (যেমন @ # ! $) থাকতে হবে";
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return "এটি খুব সাধারণ পাসওয়ার্ড; অন্য একটি বেছে নিন";
  }
  return null;
}
