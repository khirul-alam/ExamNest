// backend/src/middleware/require-session.ts
import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { getAuth } from "../lib/auth.js";
import { Errors } from "../lib/errors.js";
import { isRole, type Role } from "../lib/roles.js";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

declare module "express-serve-static-core" {
  interface Request {
    sessionUser?: SessionUser;
  }
}

// সেশন না থাকলে 401
export async function requireSession(req: Request, _res: Response, next: NextFunction) {
  try {
    const session = await getAuth().api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session) return next(Errors.unauthorized());

    const rawRole = (session.user as { role?: unknown }).role;
    req.sessionUser = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      // অজানা বা ফাঁকা role হলে সবচেয়ে কম অনুমতির "user"
      role: isRole(rawRole) ? rawRole : "user",
    };
    next();
  } catch (error) {
    next(error);
  }
}
