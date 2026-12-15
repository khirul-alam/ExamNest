// backend/src/modules/notes/note.service.ts
import { Note } from "./note.model.js";

export type NoteInput = {
  title: string;
  body: string;
  topicKey?: string;
};

export async function listNotes(userId: string) {
  return Note.find({ userId }).sort({ updatedAt: -1 }).lean();
}

export async function createNote(userId: string, input: NoteInput) {
  const created = await Note.create({
    userId,
    title: input.title.slice(0, 100),
    body: input.body.slice(0, 2000),
    topicKey: input.topicKey ?? "",
  });
  return created.toObject();
}

export async function updateNote(userId: string, id: string, input: NoteInput) {
  const note = await Note.findOne({ _id: id, userId });
  if (!note) return null;
  note.title = input.title.slice(0, 100);
  note.body = input.body.slice(0, 2000);
  note.topicKey = input.topicKey ?? "";
  await note.save();
  return note.toObject();
}

export async function deleteNote(userId: string, id: string): Promise<boolean> {
  const result = await Note.deleteOne({ _id: id, userId });
  return result.deletedCount > 0;
}
