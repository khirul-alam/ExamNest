// backend/src/middleware/require-role.ts
import type { NextFunction, Request, Response } from "express";
import { Errors } from "../lib/errors.js";
import { ADMIN_ROLES, type Role } from "../lib/roles.js";
import { requireSession } from "./require-session.js";

// নির্দিষ্ট ভূমিকা লাগবে: সেশন না থাকলে 401, ভূমিকা না মিললে 404
export function requireRole(...allowed: readonly Role[]) {
  return [
    requireSession,
    (req: Request, _res: Response, next: NextFunction) => {
      const user = req.sessionUser;
      if (!user) return next(Errors.unauthorized());
      if (!allowed.includes(user.role)) return next(Errors.notFound());
      next();
    },
  ];
}

// যেকোনো অ্যাডমিন ভূমিকা (super_admin, content_admin)
export const requireAdmin = requireRole(...ADMIN_ROLES);

// শুধু Super Admin
export const requireSuperAdmin = requireRole("super_admin");
