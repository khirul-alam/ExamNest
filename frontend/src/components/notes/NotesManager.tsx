// frontend/src/components/notes/NotesManager.tsx
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Search, StickyNote, Trash2 } from "lucide-react";
import { formatBanglaDate } from "@/lib/format";
import { toBanglaNumber } from "@/lib/pricing";
import { useSubjectsData } from "@/lib/api/subjects-store";
import { useNotes, type Note } from "@/lib/useNotes";

export function NotesManager() {
  const { allSubjects } = useSubjectsData();

  // নোটের সাথে জুড়ে দেওয়ার জন্য টপিকের তালিকা
  const topicOptions = useMemo(
    () =>
      allSubjects.flatMap((subject) =>
        subject.chapters.flatMap((chapter) =>
          chapter.topics.map((topic) => ({
            key: `${subject.slug}/${topic.slug}`,
            label: `${subject.name} — ${topic.name}`,
          })),
        ),
      ),
    [allSubjects],
  );

  const {
    notes,
    loading,
    error: notesError,
    createNote: createNoteApi,
    updateNote: updateNoteApi,
    deleteNote: deleteNoteApi,
    togglePin,
    refresh,
  } = useNotes();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [topicKey, setTopicKey] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resetForm = () => {
    setTitle("");
    setBody("");
    setTopicKey("");
    setEditingId(null);
    setError("");
  };

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();

    if (!cleanTitle) return setError("নোটের শিরোনাম লিখুন");
    if (!cleanBody) return setError("নোটের বিষয়বস্তু লিখুন");

    setSubmitting(true);
    setError("");

    try {
      const tags = topicKey ? [topicKey] : [];
      if (editingId) {
        const updated = await updateNoteApi(editingId, cleanTitle, cleanBody, tags);
        if (updated) {
          resetForm();
        } else {
          setError("নোট আপডেট করতে ব্যর্থ");
        }
      } else {
        const created = await createNoteApi(cleanTitle, cleanBody, tags);
        if (created) {
          resetForm();
        } else {
          setError("নোট তৈরি করতে ব্যর্থ");
        }
      }
    } catch {
      setError("নেটওয়ার্ক ত্রুটি");
    } finally {
      setSubmitting(false);
    }
  }, [title, body, topicKey, editingId, createNoteApi, updateNoteApi]);

  const startEdit = (note: Note) => {
    setEditingId(note._id);
    setTitle(note.title);
    setBody(note.content);
    setTopicKey(note.tags[0] || "");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // মুছতে দুবার চাপতে হয় (ভুল করে মোছা ঠেকাতে)
  const handleDelete = useCallback(async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setDeletingId(id);
    try {
      const success = await deleteNoteApi(id);
      if (!success) {
        setError("নোট মুছতে ব্যর্থ");
      }
    } catch {
      setError("নেটওয়ার্ক ত্রুটি");
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
    }
  }, [confirmDeleteId, editingId, deleteNoteApi]);

  const visibleNotes = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...notes]
      .filter((n) => !term || `${n.title} ${n.content}`.toLowerCase().includes(term))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [notes, search]);

  const topicLabel = (key: string) => topicOptions.find((o) => o.key === key)?.label;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-6 flex items-center gap-3">
        <StickyNote size={22} className="text-primary" />
        <div>
          <h1 className="font-display text-2xl font-bold">আমার নোট</h1>
          <p className="text-sm text-muted-foreground">
            পড়ার সময় গুরুত্বপূর্ণ পয়েন্ট লিখে রাখুন
          </p>
        </div>
      </div>

      {notesError && (
        <p className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600">
          {notesError}
        </p>
      )}

      {/* নোট লেখার ফর্ম */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="mb-8 space-y-3 rounded-xl border border-border bg-card p-4"
      >
        <h2 className="text-sm font-semibold">{editingId ? "নোট সম্পাদনা" : "নতুন নোট"}</h2>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="শিরোনাম"
          aria-label="নোটের শিরোনাম"
          className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm outline-none focus:border-primary"
          disabled={submitting}
        />

        <select
          value={topicKey}
          onChange={(e) => setTopicKey(e.target.value)}
          aria-label="সংশ্লিষ্ট টপিক"
          className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm outline-none focus:border-primary"
          disabled={submitting}
        >
          <option value="">কোনো টপিকের সাথে যুক্ত নয়</option>
          {topicOptions.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>

        <div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={5}
            placeholder="নোট লিখুন..."
            aria-label="নোটের বিষয়বস্তু"
            className="w-full resize-y rounded-lg border border-border bg-muted px-3 py-2 text-sm outline-none focus:border-primary"
            disabled={submitting}
          />
          <p className="mt-1 text-right font-mono text-xs text-muted-foreground">
            {toBanglaNumber(body.length)}
          </p>
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? "সংরক্ষণ হচ্ছে..."
              : editingId
              ? "হালনাগাদ করুন"
              : "নোট সংরক্ষণ করুন"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              disabled={submitting}
              className="rounded-lg border border-border px-5 py-2 text-sm"
            >
              বাতিল
            </button>
          )}
        </div>
      </form>

      {/* নোটের তালিকা */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">সব নোট ({toBanglaNumber(notes.length)})</h2>
        <div className="relative w-full max-w-xs">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নোট খুঁজুন..."
            aria-label="নোট খুঁজুন"
            className="w-full rounded-lg border border-border bg-muted py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      ) : visibleNotes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {notes.length === 0 ? "এখনও কোনো নোট লেখা হয়নি।" : "কোনো নোট পাওয়া যায়নি।"}
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleNotes.map((note) => {
            const label = topicLabel(note.tags[0] || "");
            return (
              <li key={note._id} className="rounded-xl border border-border bg-card p-4">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{note.title}</h3>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => startEdit(note)}
                      aria-label="সম্পাদনা"
                      className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-primary"
                      disabled={submitting}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(note._id)}
                      aria-label="মুছুন"
                      disabled={submitting || deletingId === note._id}
                      className={`flex items-center gap-1 rounded p-1.5 text-xs hover:bg-muted ${
                        confirmDeleteId === note._id ? "text-red-600" : "text-muted-foreground"
                      }`}
                    >
                      <Trash2 size={14} />
                      {confirmDeleteId === note._id && "নিশ্চিত?"}
                    </button>
                  </div>
                </div>

                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {note.content}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
                  <span>{formatBanglaDate(note.updatedAt)}</span>
                  {label && (
                    <Link
                      href={`/subjects/${note.tags[0]}`}
                      className="font-sans text-primary hover:underline"
                    >
                      📌 {label}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}