// frontend/src/components/admin/mcq/McqForm.tsx
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Plus, Search, X } from "lucide-react";
import { useAdminContent, type Outcome } from "@/components/admin/AdminContentProvider";
import { Field, FlashMessage, StatusBadge, inputClass, useFlash } from "@/components/admin/shared/ui";
import { getTopicPlacementsIn, liveMcqs, liveTopics } from "@/lib/admin/content-stats";
import {
  LIMITS,
  difficultyLabels,
  difficulties,
  type AdminMcq,
  type Difficulty,
  type McqInput,
} from "@/lib/admin/content-store";
import { findDuplicateMatches } from "@/lib/admin/mcq-utils";
import { optionLabels } from "@/lib/mcq";
import { pyqExams } from "@/lib/previous-questions-data";
import { toBanglaNumber } from "@/lib/pricing";
import { sortExams } from "@/lib/pyq-filters";

type Values = {
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  bookReference: string;
  primarySubjectSlug: string;
  topicSlugs: string[];
  difficulty: Difficulty;
  source: string;
  tagsText: string;
  examLinks: { examId: string; order: string }[];
  status: "draft" | "published";
};

type Props = {
  mode: "create" | "edit";
  mcq?: AdminMcq;
  // নতুন MCQ বানানোর সময় আগে থেকে বাছা টপিক (টপিকের MCQ ট্যাব থেকে আসে)
  initialTopicSlug?: string;
  submitLabel: string;
  onSubmit: (input: McqInput) => Outcome | Promise<Outcome>;
  onSuccess?: (outcome: Outcome) => void;
};

const sortedExams = sortExams(pyqExams);

// ট্যাগের লেখা কমা বা | দিয়ে আলাদা করা
const parseTags = (text: string) =>
  text
    .split(/[,|]/)
    .map((tag) => tag.trim())
    .filter(Boolean);

function toInput(values: Values): McqInput {
  return {
    text: values.text,
    options: values.options,
    correctIndex: values.correctIndex,
    explanation: values.explanation,
    bookReference: values.bookReference,
    primarySubjectSlug: values.primarySubjectSlug,
    topicSlugs: values.topicSlugs,
    difficulty: values.difficulty,
    source: values.source,
    tags: parseTags(values.tagsText),
    examLinks: values.examLinks.map((link) => ({ examId: link.examId, order: Number(link.order) })),
    status: values.status,
  };
}

export function McqForm({ mode, mcq, initialTopicSlug, submitLabel, onSubmit, onSuccess }: Props) {
  const { state } = useAdminContent();
  const { flash, notify } = useFlash();

  const topics = useMemo(() => liveTopics(state), [state]);
  const topicSlugSet = useMemo(() => new Set(topics.map((t) => t.slug)), [topics]);
  const pool = useMemo(() => liveMcqs(state), [state]);
  const subjectsSorted = useMemo(
    () => [...state.subjects].sort((a, b) => a.order - b.order),
    [state.subjects],
  );

  // লাইব্রেরিতে আর নেই এমন পুরনো টপিক (সম্পাদনায় নোটিশ দেখানো হয়, সংরক্ষণে বাদ যায়)
  const orphanTopics = mcq ? mcq.topicSlugs.filter((slug) => !topicSlugSet.has(slug)) : [];

  const buildInitial = (): Values => {
    if (mcq) {
      return {
        text: mcq.text,
        options: [...mcq.options],
        correctIndex: mcq.correctIndex,
        explanation: mcq.explanation,
        bookReference: mcq.bookReference,
        primarySubjectSlug: mcq.primarySubjectSlug,
        topicSlugs: mcq.topicSlugs.filter((slug) => topicSlugSet.has(slug)),
        difficulty: mcq.difficulty,
        source: mcq.source,
        tagsText: mcq.tags.join(", "),
        examLinks: mcq.examLinks.map((l) => ({ examId: l.examId, order: String(l.order) })),
        status: "draft",
      };
    }
    // নতুন MCQ: টপিক আগে থেকে বাছা থাকলে সেই টপিকের (প্রথম) বিষয় ধরা হয়
    const prefillTopic = initialTopicSlug && topicSlugSet.has(initialTopicSlug) ? initialTopicSlug : "";
    const prefillSubject = prefillTopic
      ? getTopicPlacementsIn(state, prefillTopic)[0]?.subject.slug
      : undefined;
    return {
      text: "",
      options: ["", "", "", ""],
      correctIndex: 0,
      explanation: "",
      bookReference: "",
      primarySubjectSlug: prefillSubject ?? subjectsSorted[0]?.slug ?? "",
      topicSlugs: prefillTopic ? [prefillTopic] : [],
      difficulty: "",
      source: "",
      tagsText: "",
      examLinks: [],
      status: "draft",
    };
  };

  const [initial] = useState(buildInitial);
  const [values, setValues] = useState<Values>(initial);
  const [topicSearch, setTopicSearch] = useState("");

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const setOption = (index: number, value: string) =>
    setValues((prev) => ({ ...prev, options: prev.options.map((o, i) => (i === index ? value : o)) }));

  const toggleTopic = (slug: string) =>
    setValues((prev) => ({
      ...prev,
      topicSlugs: prev.topicSlugs.includes(slug)
        ? prev.topicSlugs.filter((s) => s !== slug)
        : [...prev.topicSlugs, slug],
    }));

  const setExamLink = (index: number, patch: Partial<{ examId: string; order: string }>) =>
    setValues((prev) => ({
      ...prev,
      examLinks: prev.examLinks.map((link, i) => (i === index ? { ...link, ...patch } : link)),
    }));

  // সম্পাদনায়: সংরক্ষিত মানের সাথে তুলনা করে বদল হয়েছে কিনা
  const baseline = mcq ? JSON.stringify(buildInitial()) : null;
  const dirty = mode === "create" || orphanTopics.length > 0 || JSON.stringify(values) !== baseline;

  // লেখার সাথে সাথে ডুপ্লিকেট খোঁজা
  const matches = useMemo(
    () =>
      findDuplicateMatches(
        { text: values.text, options: values.options, correctIndex: values.correctIndex },
        pool,
        mcq?.id,
      ),
    [values.text, values.options, values.correctIndex, pool, mcq?.id],
  );
  const exactMatches = matches.filter((m) => m.sameOptions);
  const textOnlyMatches = matches.filter((m) => !m.sameOptions);

  const term = topicSearch.trim().toLowerCase();
  const visibleTopics = topics.filter(
    (topic) => !term || `${topic.name} ${topic.slug}`.toLowerCase().includes(term),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await onSubmit(toInput(values));
    notify(outcome, mode === "edit" ? "MCQ সংরক্ষিত হয়েছে" : undefined);
    if (outcome.ok) onSuccess?.(outcome);
  };

  const counter = (value: string, limit: number) => (
    <span className="font-mono text-xs text-muted-foreground">
      {toBanglaNumber(value.length)}/{toBanglaNumber(limit)}
    </span>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* প্রশ্ন ও অপশন */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold">প্রশ্ন ও উত্তর</h2>

        <Field label="প্রশ্ন" htmlFor="mcq-text">
          <textarea
            id="mcq-text"
            rows={3}
            value={values.text}
            onChange={(e) => set("text", e.target.value)}
            className={inputClass}
          />
          <div className="mt-1 text-right">{counter(values.text, LIMITS.mcqText)}</div>
        </Field>

        {exactMatches.length > 0 && (
          <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm dark:border-red-900 dark:bg-red-950/30">
            <p className="mb-1.5 flex items-center gap-1.5 font-medium text-red-700 dark:text-red-300">
              <AlertTriangle size={15} /> হুবহু একই প্রশ্ন আগে থেকেই আছে, সংরক্ষণ করা যাবে না
            </p>
            <ul className="space-y-1 text-red-700 dark:text-red-300">
              {exactMatches.map(({ mcq: other, sameAnswer }) => (
                <li key={other.id}>
                  <Link href={`/admin/mcq/${other.id}`} className="font-mono underline" target="_blank">
                    {other.id}
                  </Link>
                  {!sameAnswer && " — সঠিক উত্তর ভিন্ন!"}
                </li>
              ))}
            </ul>
          </div>
        )}
        {textOnlyMatches.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
            <p className="mb-1.5 flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300">
              <AlertTriangle size={15} /> একই লেখার প্রশ্ন আছে, তবে অপশন ভিন্ন
            </p>
            <ul className="space-y-1 text-amber-700 dark:text-amber-300">
              {textOnlyMatches.map(({ mcq: other, sameAnswer }) => (
                <li key={other.id}>
                  <Link href={`/admin/mcq/${other.id}`} className="font-mono underline" target="_blank">
                    {other.id}
                  </Link>
                  {!sameAnswer && " — সঠিক উত্তর ভিন্ন! যাচাই করুন কোনটি ঠিক"}
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-xs text-muted-foreground">
              এটি সংরক্ষণ করা যাবে, তবে ডুপ্লিকেট পেজে দুটিই দেখা যাবে।
            </p>
          </div>
        )}

        <fieldset className="space-y-2.5">
          <legend className="mb-1 text-xs font-medium">অপশন (সঠিক উত্তরের পাশের বৃত্ত বাছুন)</legend>
          {values.options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct"
                checked={values.correctIndex === index}
                onChange={() => set("correctIndex", index)}
                aria-label={`অপশন ${optionLabels[index]} সঠিক উত্তর`}
                className="accent-[var(--primary)]"
              />
              <span className="w-5 font-mono text-sm">{optionLabels[index]}.</span>
              <input
                value={option}
                onChange={(e) => setOption(index, e.target.value)}
                aria-label={`অপশন ${optionLabels[index]}`}
                className={`${inputClass} ${
                  values.correctIndex === index ? "border-emerald-500" : ""
                }`}
              />
            </div>
          ))}
        </fieldset>

        <Field label="ব্যাখ্যা" htmlFor="mcq-explanation">
          <textarea
            id="mcq-explanation"
            rows={3}
            value={values.explanation}
            onChange={(e) => set("explanation", e.target.value)}
            className={inputClass}
          />
          <div className="mt-1 text-right">{counter(values.explanation, LIMITS.mcqExplanation)}</div>
        </Field>
      </section>

      {/* শ্রেণিবিন্যাস */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold">বিষয় ও টপিক</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="মূল বিষয়"
            htmlFor="mcq-subject"
            hint="বিশ্লেষণ ও গণনায় এই বিষয়ই ধরা হয়, তাই একই MCQ দুবার গোনা হয় না"
          >
            <select
              id="mcq-subject"
              value={values.primarySubjectSlug}
              onChange={(e) => set("primarySubjectSlug", e.target.value)}
              className={inputClass}
            >
              {subjectsSorted.map((subject) => (
                <option key={subject.slug} value={subject.slug}>
                  {subject.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="কঠিনতা" htmlFor="mcq-difficulty">
            <select
              id="mcq-difficulty"
              value={values.difficulty}
              onChange={(e) => set("difficulty", e.target.value as Difficulty)}
              className={inputClass}
            >
              {difficulties.map((d) => (
                <option key={d || "none"} value={d}>
                  {difficultyLabels[d]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium">
            টপিক (এক বা একাধিক, ঐচ্ছিক) · নির্বাচিত {toBanglaNumber(values.topicSlugs.length)}টি
          </p>

          {orphanTopics.length > 0 && (
            <p className="mb-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs dark:border-amber-900 dark:bg-amber-950/30">
              এই MCQ-র পুরনো টপিক ({orphanTopics.join(", ")}) টপিক লাইব্রেরিতে নেই, সংরক্ষণ করলে এই
              সংযোগ বাদ যাবে। নিচের তালিকা থেকে সঠিক টপিক বেছে নিন, দরকারে{" "}
              <Link href="/admin/topics" className="text-primary hover:underline" target="_blank">
                আগে টপিক তৈরি করুন
              </Link>
              ।
            </p>
          )}

          {values.topicSlugs.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {values.topicSlugs.map((slug) => (
                <span
                  key={slug}
                  className="flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs text-primary"
                >
                  {topics.find((t) => t.slug === slug)?.name ?? slug}
                  <button
                    type="button"
                    onClick={() => toggleTopic(slug)}
                    aria-label="টপিক সরান"
                    className="hover:text-red-600"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="relative mb-2">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={topicSearch}
              onChange={(e) => setTopicSearch(e.target.value)}
              placeholder="টপিক খুঁজুন..."
              aria-label="টপিক খুঁজুন"
              className={`${inputClass} pl-9`}
            />
          </div>
          <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
            {visibleTopics.length === 0 && (
              <li className="px-2 py-3 text-center text-sm text-muted-foreground">কোনো টপিক পাওয়া যায়নি।</li>
            )}
            {visibleTopics.map((topic) => (
              <li key={topic.slug}>
                <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
                  <input
                    type="checkbox"
                    checked={values.topicSlugs.includes(topic.slug)}
                    onChange={() => toggleTopic(topic.slug)}
                    className="accent-[var(--primary)]"
                  />
                  <span className="flex-1">{topic.name}</span>
                  <StatusBadge status={topic.status} />
                </label>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* বিগত পরীক্ষার সংযোগ */}
      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="font-semibold">বিগত পরীক্ষার সংযোগ</h2>
          <p className="text-xs text-muted-foreground">
            এই প্রশ্ন কোন পরীক্ষায় মূল প্রশ্নপত্রের কত নম্বরে এসেছিল। একই MCQ একাধিক পরীক্ষায় যুক্ত করা
            যায়।
          </p>
        </div>

        {values.examLinks.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-3 text-center text-sm text-muted-foreground">
            কোনো বিগত পরীক্ষায় যুক্ত নয়।
          </p>
        )}

        {values.examLinks.map((link, index) => (
          <div key={index} className="flex flex-wrap items-center gap-2">
            <select
              value={link.examId}
              onChange={(e) => setExamLink(index, { examId: e.target.value })}
              aria-label="পরীক্ষা"
              className={`${inputClass} min-w-[220px] flex-1`}
            >
              {sortedExams.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.name}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-sm">
              প্রশ্ন নং
              <input
                type="number"
                min={1}
                max={1000}
                value={link.order}
                onChange={(e) => setExamLink(index, { order: e.target.value })}
                aria-label="প্রশ্ন নম্বর"
                className={`${inputClass} w-24`}
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setValues((prev) => ({
                  ...prev,
                  examLinks: prev.examLinks.filter((_, i) => i !== index),
                }))
              }
              aria-label="সংযোগ সরান"
              className="rounded p-2 text-muted-foreground hover:bg-muted hover:text-red-600"
            >
              <X size={16} />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() =>
            setValues((prev) => ({
              ...prev,
              // এখনও যুক্ত হয়নি এমন প্রথম পরীক্ষা আগে থেকে বাছা
              examLinks: [
                ...prev.examLinks,
                {
                  examId:
                    sortedExams.find((e) => !prev.examLinks.some((l) => l.examId === e.id))?.id ??
                    sortedExams[0].id,
                  order: "1",
                },
              ],
            }))
          }
          disabled={values.examLinks.length >= sortedExams.length}
          className="flex items-center gap-1.5 rounded-lg border border-primary px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={14} /> পরীক্ষা যুক্ত করুন
        </button>
      </section>

      {/* অন্যান্য তথ্য */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold">অন্যান্য তথ্য</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="প্রশ্নের উৎস (ঐচ্ছিক)" htmlFor="mcq-source" hint="যেমন বইয়ের নাম বা ওয়েবসাইট">
            <input
              id="mcq-source"
              value={values.source}
              onChange={(e) => set("source", e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="বই রেফারেন্স (ঐচ্ছিক)" htmlFor="mcq-book">
            <input
              id="mcq-book"
              value={values.bookReference}
              onChange={(e) => set("bookReference", e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <Field
          label="ট্যাগ (ঐচ্ছিক)"
          htmlFor="mcq-tags"
          hint={`কমা দিয়ে আলাদা করুন (সর্বোচ্চ ${toBanglaNumber(LIMITS.tags)}টি, যেমন: BCS, গুরুত্বপূর্ণ)`}
        >
          <input
            id="mcq-tags"
            value={values.tagsText}
            onChange={(e) => set("tagsText", e.target.value)}
            className={inputClass}
          />
        </Field>

        {mode === "create" && (
          <Field label="শুরুর অবস্থা" htmlFor="mcq-status">
            <select
              id="mcq-status"
              value={values.status}
              onChange={(e) => set("status", e.target.value as "draft" | "published")}
              className={inputClass}
            >
              <option value="draft">Draft (পর্যালোচনার পর প্রকাশ করবেন)</option>
              <option value="published">এখনই প্রকাশিত</option>
            </select>
          </Field>
        )}
      </section>

      <div>
        <FlashMessage flash={flash} />
        <button
          type="submit"
          disabled={!dirty || exactMatches.length > 0}
          className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitLabel}
        </button>
        {mode === "edit" && !dirty && (
          <span className="ml-3 text-sm text-muted-foreground">কোনো পরিবর্তন নেই</span>
        )}
      </div>
    </form>
  );
}