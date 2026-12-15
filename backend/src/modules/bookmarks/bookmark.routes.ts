// backend/src/modules/bookmarks/bookmark.routes.ts
import { Router } from "express";
import { z } from "zod";
import { requireSession } from "../../middleware/require-session.js";
import * as bookmarks from "./bookmark.service.js";

export const bookmarkRouter = Router();

bookmarkRouter.use(requireSession);

const typeSchema = z.enum(["question", "topic", "note"]);

// List: /api/bookmarks?type=question
bookmarkRouter.get("/", async (req, res) => {
  const userId = req.sessionUser!.id;
  const type = typeof req.query.type === "string" ? typeSchema.safeParse(req.query.type).data : undefined;
  res.json({ bookmarks: await bookmarks.listBookmarks(userId, type) });
});

// Toggle: POST /api/bookmarks/toggle { type, refId, refSlug? }
bookmarkRouter.post("/toggle", async (req, res) => {
  const userId = req.sessionUser!.id;
  const body = z.object({
    type: typeSchema,
    refId: z.string(),
    refSlug: z.string().optional(),
  }).parse(req.body);

  const exists = await bookmarks.isBookmarked(userId, body.type, body.refId);
  if (exists) {
    await bookmarks.removeBookmark(userId, body.type, body.refId);
    res.json({ bookmarked: false });
  } else {
    await bookmarks.addBookmark(userId, body.type, body.refId, body.refSlug);
    res.json({ bookmarked: true });
  }
});

// List IDs: /api/bookmarks/ids?type=question
bookmarkRouter.get("/ids", async (req, res) => {
  const userId = req.sessionUser!.id;
  const type = typeof req.query.type === "string" ? typeSchema.safeParse(req.query.type).data : undefined;
  res.json({ ids: await bookmarks.bookmarkedIds(userId, type ?? "question") });
});
