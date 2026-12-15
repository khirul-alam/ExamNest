// backend/src/modules/bookmarks/bookmark.service.ts
import { Bookmark } from "./bookmark.model.js";

export type BookmarkType = "question" | "topic" | "note";

export async function listBookmarks(userId: string, type?: BookmarkType) {
  const query: Record<string, unknown> = { userId };
  if (type) query.type = type;
  return Bookmark.find(query).sort({ createdAt: -1 }).lean();
}

export async function isBookmarked(userId: string, type: BookmarkType, refId: string) {
  return Boolean(await Bookmark.findOne({ userId, type, refId }));
}

export async function addBookmark(userId: string, type: BookmarkType, refId: string, refSlug?: string) {
  await Bookmark.updateOne(
    { userId, type, refId },
    { $setOnInsert: { userId, type, refId, refSlug, createdAt: new Date() } },
    { upsert: true },
  );
}

export async function removeBookmark(userId: string, type: BookmarkType, refId: string) {
  await Bookmark.deleteOne({ userId, type, refId });
}

export async function bookmarkedIds(userId: string, type: BookmarkType): Promise<string[]> {
  const docs = await Bookmark.find({ userId, type }).select("refId").lean();
  return docs.map((d) => d.refId as string);
}
