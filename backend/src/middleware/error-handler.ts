// backend/src/middleware/error-handler.ts
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { isProduction } from "../config/env.js";
import { AppError } from "../lib/errors.js";

// অজানা রুট: সবসময় একই ছাঁচের 404
export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "পাওয়া যায়নি" } });
}

// সব ত্রুটি একই ছাঁচে: { error: { code, message } }
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({ error: { code: error.code, message: error.message } });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "পাঠানো তথ্য সঠিক নয়",
        details: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    });
    return;
  }

  // body-parser-এর ত্রুটি (ভুল JSON, বড় বডি)
  const status = (error as { status?: number }).status;
  if (status === 400 || status === 413) {
    res.status(status).json({
      error: {
        code: status === 413 ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST",
        message: status === 413 ? "পাঠানো তথ্য অনেক বড়" : "অনুরোধ সঠিক নয়",
      },
    });
    return;
  }

  console.error("❌ অপ্রত্যাশিত ত্রুটি:", error);
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "সার্ভারে সমস্যা হয়েছে",
      ...(isProduction ? {} : { debug: String(error) }),
    },
  });
}
