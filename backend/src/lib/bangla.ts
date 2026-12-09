// backend/src/lib/bangla.ts

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

// ইংরেজি সংখ্যাকে বাংলা সংখ্যায় রূপান্তর (ত্রুটির বার্তার জন্য)
export function toBanglaNumber(value: number | string): string {
  return String(value).replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)]);
}