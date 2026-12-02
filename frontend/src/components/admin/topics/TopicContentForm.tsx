// frontend/src/components/admin/topics/TopicContentForm.tsx
"use client";

import { useState } from "react";
import { Eye, EyeOff, Share2 } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { Field, FlashMessage, inputClass, useFlash } from "@/components/admin/shared/ui";
import { LIMITS, type AdminTopic } from "@/lib/admin/content-store";
import { toBanglaNumber } from "@/lib/pricing";

type Props = {
  topic: AdminTopic;
  // এই টপিক কয়টি বিষয়ে যুক্ত (২ বা বেশি হলে শেয়ার্ড সতর্কতা)
  subjectCount: number;
};

const sectionTitles = {
  important: "💡 গুরুত্বপূর্ণ তথ্য",
  content: "📖 বিষয়বস্তু",
  shortcut: "⚡ Shortcut Technique",
  bcsNote: "🎯 BCS Special Notes",
} as const;

// প্যারেন্টে key={topic.slug} দেওয়া থাকে, তাই টপিক বদলালে ফর্ম নতুন করে বসে
export function TopicContentForm({ topic, subjectCount }: Props) {
  const content = useAdminContent();
  const { flash, notify } = useFlash();
  const [showPreview, setShowPreview] = useState(false);

  const [form, setForm] = useState({
    name: topic.name,
    important: topic.important,
    content: topic.content,
    shortcut: topic.shortcut,
    bcsNote: topic.bcsNote,
  });

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((key) => form[key] !== topic[key]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    notify(content.updateTopic(topic.slug, form), "টপিক সংরক্ষিত হয়েছে");
  };

  // টেক্সট ঘরের নিচে অক্ষর গণনা
  const counter = (value: string, limit: number) => (
    <span className="font-mono text-xs text-muted-foreground">
      {toBanglaNumber(value.length)}/{toBanglaNumber(limit)}
    </span>
  );

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {subjectCount >= 2 && (
        <p className="flex items-start gap-2 rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-sm dark:border-blue-900 dark:bg-blue-950/30">
          <Share2 size={16} className="mt-0.5 shrink-0 text-blue-600" />
          <span>
            এই টপিক <strong>{toBanglaNumber(subjectCount)}টি বিষয়ে</strong> ব্যবহৃত। এখানে বদলালে সব
            বিষয়েই বদলাবে। শুধু একটি বিষয়ের জন্য আলাদা রূপ চাইলে &quot;কপি করে নতুন টপিক&quot;
            বানান।
          </span>
        </p>
      )}

      <FlashMessage flash={flash} />

      <Field label="টপিকের নাম" htmlFor="tc-name">
        <input
          id="tc-name"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          className={inputClass}
        />
      </Field>

      <Field label={sectionTitles.important} htmlFor="tc-important">
        <textarea
          id="tc-important"
          rows={4}
          value={form.important}
          onChange={(e) => setForm((f) => ({ ...f, important: e.target.value }))}
          className={inputClass}
        />
        <div className="mt-1 text-right">{counter(form.important, LIMITS.section)}</div>
      </Field>

      <Field
        label={sectionTitles.content}
        htmlFor="tc-content"
        hint="অনুচ্ছেদ আলাদা করতে মাঝে একটি ফাঁকা লাইন দিন। প্রকাশের জন্য এটি বাধ্যতামূলক।"
      >
        <textarea
          id="tc-content"
          rows={12}
          value={form.content}
          onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
          className={inputClass}
        />
        <div className="mt-1 text-right">{counter(form.content, LIMITS.content)}</div>
      </Field>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label={sectionTitles.shortcut} htmlFor="tc-shortcut">
          <textarea
            id="tc-shortcut"
            rows={4}
            value={form.shortcut}
            onChange={(e) => setForm((f) => ({ ...f, shortcut: e.target.value }))}
            className={inputClass}
          />
          <div className="mt-1 text-right">{counter(form.shortcut, LIMITS.section)}</div>
        </Field>
        <Field label={sectionTitles.bcsNote} htmlFor="tc-bcs">
          <textarea
            id="tc-bcs"
            rows={4}
            value={form.bcsNote}
            onChange={(e) => setForm((f) => ({ ...f, bcsNote: e.target.value }))}
            className={inputClass}
          />
          <div className="mt-1 text-right">{counter(form.bcsNote, LIMITS.section)}</div>
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!dirty}
          className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          সংরক্ষণ করুন
        </button>
        {dirty && (
          <button
            type="button"
            onClick={() =>
              setForm({
                name: topic.name,
                important: topic.important,
                content: topic.content,
                shortcut: topic.shortcut,
                bcsNote: topic.bcsNote,
              })
            }
            className="text-sm text-muted-foreground hover:underline"
          >
            পরিবর্তন বাতিল
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="ml-auto flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
        >
          {showPreview ? <EyeOff size={14} /> : <Eye size={14} />}
          {showPreview ? "প্রিভিউ লুকান" : "শিক্ষার্থী যেভাবে দেখবে"}
        </button>
      </div>

      {showPreview && (
        <div className="space-y-3 rounded-xl border border-border bg-muted/50 p-4">
          <p className="text-xs text-muted-foreground">
            এটি সংরক্ষণের আগের লেখার প্রিভিউ। শুধু যে অংশে লেখা আছে সেটিই দেখানো হয়।
          </p>
          <h3 className="font-display text-lg font-bold">{form.name || "টপিকের নাম"}</h3>
          {(["important", "content", "shortcut", "bcsNote"] as const).map((key) =>
            form[key].trim() ? (
              <section key={key} className="rounded-lg border border-border bg-card">
                <h4 className="border-b border-border px-4 py-2 text-sm font-semibold">
                  {sectionTitles[key]}
                </h4>
                <p className="whitespace-pre-line px-4 py-3 text-sm leading-relaxed">{form[key]}</p>
              </section>
            ) : null,
          )}
          {!form.content.trim() && (
            <p className="text-sm text-muted-foreground">এখনও কোনো বিষয়বস্তু লেখা হয়নি।</p>
          )}
        </div>
      )}
    </form>
  );
}