// backend/src/lib/roles.ts

// ভূমিকা (role) তালিকা; finance ও support পরে যুক্ত হবে
export const ROLES = ["user", "super_admin", "content_admin"] as const;
export type Role = (typeof ROLES)[number];

// অ্যাডমিন প্যানেলে ঢোকার অনুমতি আছে এমন ভূমিকা
export const ADMIN_ROLES: readonly Role[] = ["super_admin", "content_admin"];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function isAdminRole(value: unknown): boolean {
  return isRole(value) && ADMIN_ROLES.includes(value);
}
