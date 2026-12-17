// frontend/src/lib/useNotes.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";

export type Note = {
  _id: string;
  userId: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NotesListResult = {
  notes: Note[];
};

export type NoteResult = {
  note: Note;
};

export type TogglePinResult = {
  note: Note;
};

export type DeleteResult = {
  success: boolean;
};

export function useNotes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<NotesListResult>("/notes");
      if (res.ok) {
        setNotes(res.data.notes);
      } else {
        setError(res.message || "নোট লোড করতে ব্যর্থ");
      }
    } catch {
      setError("নেটওয়ার্ক ত্রুটি");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const createNote = useCallback(async (title: string, content: string, tags: string[] = []) => {
    const res = await apiFetch<NoteResult>("/notes", {
      method: "POST",
      body: { title, content, tags },
    });
    if (res.ok) {
      setNotes((prev) => [res.data.note, ...prev]);
      return res.data.note;
    }
    return null;
  }, []);

  const updateNote = useCallback(async (id: string, title: string, content: string, tags: string[]) => {
    const res = await apiFetch<NoteResult>(`/notes/${id}`, {
      method: "PATCH",
      body: { title, content, tags },
    });
    if (res.ok) {
      setNotes((prev) => prev.map((n) => (n._id === id ? res.data.note : n)));
      return res.data.note;
    }
    return null;
  }, []);

  const deleteNote = useCallback(async (id: string) => {
    const res = await apiFetch<DeleteResult>(`/notes/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n._id !== id));
      return true;
    }
    return false;
  }, []);

  const togglePin = useCallback(async (id: string) => {
    const res = await apiFetch<TogglePinResult>(`/notes/${id}/pin`, {
      method: "PATCH",
    });
    if (res.ok) {
      setNotes((prev) => prev.map((n) => (n._id === id ? res.data.note : n)));
      return res.data.note;
    }
    return null;
  }, []);

  const refresh = useCallback(() => loadNotes(), [loadNotes]);

  return {
    notes,
    loading,
    error,
    createNote,
    updateNote,
    deleteNote,
    togglePin,
    refresh,
  };
}