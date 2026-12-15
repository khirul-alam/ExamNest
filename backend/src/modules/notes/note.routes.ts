// backend/src/modules/notes/note.routes.ts
import { Router } from "express";
import { z } from "zod";
import { requireSession } from "../../middleware/require-session.js";
import { Errors } from "../../lib/errors.js";
import * as notes from "./note.service.js";

export const noteRouter = Router();

noteRouter.use(requireSession);

const noteBody = z.object({
  title: z.string().min(1).max(100),
  body: z.string().max(2000).default(""),
  topicKey: z.string().optional(),
});

// GET /api/notes
noteRouter.get("/", async (req, res) => {
  res.json({ notes: await notes.listNotes(req.sessionUser!.id) });
});

// POST /api/notes
noteRouter.post("/", async (req, res) => {
  const body = noteBody.parse(req.body);
  res.status(201).json({ note: await notes.createNote(req.sessionUser!.id, body) });
});

// PATCH /api/notes/:id
noteRouter.patch("/:id", async (req, res) => {
  const body = noteBody.parse(req.body);
  const updated = await notes.updateNote(req.sessionUser!.id, req.params.id, body);
  if (!updated) throw Errors.missing("নোটটি পাওয়া যায়নি");
  res.json({ note: updated });
});

// DELETE /api/notes/:id
noteRouter.delete("/:id", async (req, res) => {
  const ok = await notes.deleteNote(req.sessionUser!.id, req.params.id);
  if (!ok) throw Errors.missing("নোটটি পাওয়া যায়নি");
  res.status(204).end();
});
