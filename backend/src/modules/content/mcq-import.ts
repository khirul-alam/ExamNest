// backend/src/modules/content/mcq-import.ts
import { writeAuditLog } from "../../lib/audit.js";
import { toBanglaNumber } from "../../lib/bangla.js";
import { MAX_CSV_BYTES, MAX_CSV_ROWS, parseCsv, type Delimiter } from "../../lib/csv.js";
import { Errors } from "../../lib/errors.js";
import type { Ctx } from "./content.ctx.js";
import { Mcq } from "./mcq.model.js";
import {
  cleanMcqInput,
  loadValidationEnv,
  optionLabels,
  validateMcqInput,
  type Difficulty,
  type McqInput,
} from "./mcq.service.js";
import { findDuplicateMatches, normalizeText, type PoolMcq } from "./mcq-utils.js";
import { Subject } from "./subject.model.js";
import { Topic } from "./topic.model.js";

// ---- কলামের সংজ্ঞা ----

type Field =
  | "question"
  | "optionA"
  | "optionB"
  | "optionC"
  | "optionD"
  | "correct"
  | "explanation"
  | "subject"
  | "topics"
  | "difficulty"
  | "source"
  | "bookReference"
  | "tags"
  | "exams"
  | "status";

type FieldDef = {
  field: Field;
  column: string; // নমুনা CSV-র শিরোনাম
  required: boolean;
  aliases: string[]; // গ্রহণযোগ্য বিকল্প শিরোনাম (ছোট হাতের, ফাঁকা জায়গা _ দিয়ে)
  desc: string;
  example: string;
};

const fieldDefs: FieldDef[] = [
  { field: "question", column: "question", required: true, aliases: ["question", "text", "প্রশ্ন"], desc: "প্রশ্নের লেখা", example: "বিশ্বের বৃহত্তম গ্রহ কোনটি?" },
  { field: "optionA", column: "option_a", required: true, aliases: ["option_a", "optiona", "opt_a", "a", "ক", "অপশন_ক"], desc: "অপশন ক", example: "পৃথিবী" },
  { field: "optionB", column: "option_b", required: true, aliases: ["option_b", "optionb", "opt_b", "b", "খ", "অপশন_খ"], desc: "অপশন খ", example: "বৃহস্পতি" },
  { field: "optionC", column: "option_c", required: true, aliases: ["option_c", "optionc", "opt_c", "c", "গ", "অপশন_গ"], desc: "অপশন গ", example: "শনি" },
  { field: "optionD", column: "option_d", required: true, aliases: ["option_d", "optiond", "opt_d", "d", "ঘ", "অপশন_ঘ"], desc: "অপশন ঘ", example: "মঙ্গল" },
  { field: "correct", column: "correct", required: true, aliases: ["correct", "answer", "correct_answer", "সঠিক_উত্তর", "উত্তর"], desc: "সঠিক উত্তর: ক/খ/গ/ঘ, A/B/C/D বা ১-৪", example: "খ" },
  { field: "explanation", column: "explanation", required: false, aliases: ["explanation", "ব্যাখ্যা"], desc: "ব্যাখ্যা", example: "বৃহস্পতি সৌরজগতের বৃহত্তম গ্রহ।" },
  { field: "subject", column: "subject", required: true, aliases: ["subject", "বিষয়", "মূল_বিষয়"], desc: "মূল বিষয়: স্লাগ বা নাম", example: "general-science" },
  { field: "topics", column: "topics", required: false, aliases: ["topics", "topic", "টপিক"], desc: "টপিক: স্লাগ বা নাম, একাধিক হলে | দিয়ে আলাদা", example: "language-movement|constitution-principles" },
  { field: "difficulty", column: "difficulty", required: false, aliases: ["difficulty", "কঠিনতা"], desc: "easy/medium/hard বা সহজ/মাঝারি/কঠিন", example: "easy" },
  { field: "source", column: "source", required: false, aliases: ["source", "উৎস"], desc: "প্রশ্নের উৎস", example: "পাঠ্যবই" },
  { field: "bookReference", column: "book_reference", required: false, aliases: ["book_reference", "book", "বই_রেফারেন্স", "বই"], desc: "বই রেফারেন্স", example: "সাধারণ বিজ্ঞান, পৃষ্ঠা ১২" },
  { field: "tags", column: "tags", required: false, aliases: ["tags", "tag", "ট্যাগ"], desc: "ট্যাগ, একাধিক হলে | দিয়ে আলাদা", example: "গ্রহ|বিজ্ঞান" },
  { field: "exams", column: "exams", required: false, aliases: ["exams", "exam", "পরীক্ষা"], desc: "বিগত পরীক্ষা: পরীক্ষার-আইডি:প্রশ্ননম্বর, একাধিক হলে |", example: "bcs-2022-admin:12" },
  { field: "status", column: "status", required: false, aliases: ["status", "অবস্থা"], desc: "draft বা published (ফাঁকা থাকলে আপনার বাছা অবস্থা)", example: "draft" },
];

// ফ্রন্টএন্ডের ইমপোর্ট পেজে কলামের তালিকা দেখানোর জন্য
export const columnDocs = fieldDefs.map((def) => ({
  column: def.column,
  required: def.required,
  desc: def.desc,
  example: def.example,
}));

const csvHeader = fieldDefs.map((def) => def.column);

// শিরোনাম তুলনার জন্য এক রূপে আনা
const normHeader = (value: string) => value.normalize("NFC").trim().toLowerCase().replace(/[\s\-]+/g, "_");

// ---- ফলাফলের ধরন ----

export type ImportRowStatus = "new" | "duplicate" | "error";

export type ImportRow = {
  rowNumber: number; // স্প্রেডশিটের সারি নম্বর (শিরোনাম = ১)
  cells: string[];
  status: ImportRowStatus;
  errors: string[]; // ভুল বা বাদ পড়ার কারণ
  warnings: string[]; // যোগ হবে, তবে লক্ষ্য রাখার মতো
  preview: string; // প্রশ্নের লেখা
  input?: McqInput; // শুধু "নতুন" সারির জন্য
};

export type ImportSuccess = {
  ok: true;
  header: string[];
  delimiter: Delimiter;
  fileWarnings: string[];
  rows: ImportRow[];
  counts: { total: number; new: number; duplicate: number; error: number; withWarnings: number };
};

export type ImportReport = ImportSuccess | { ok: false; message: string };

// ---- মান পড়ার সহায়ক ----

const correctTokens: Record<string, number> = {
  ক: 0, খ: 1, গ: 2, ঘ: 3,
  a: 0, b: 1, c: 2, d: 3,
  "1": 0, "2": 1, "3": 2, "4": 3,
  "১": 0, "২": 1, "৩": 2, "৪": 3,
};

function parseCorrect(token: string): number | null {
  const key = token.trim().toLowerCase().replace(/[().\s]/g, "");
  return key in correctTokens ? correctTokens[key] : null;
}

const difficultyTokens: Record<string, Difficulty> = {
  easy: "easy", সহজ: "easy",
  medium: "medium", মাঝারি: "medium", মধ্যম: "medium",
  hard: "hard", কঠিন: "hard",
};

const statusTokens: Record<string, "draft" | "published"> = {
  draft: "draft", ড্রাফট: "draft", খসড়া: "draft",
  published: "published", publish: "published", প্রকাশিত: "published",
};

const splitList = (value: string, separators: RegExp) =>
  value
    .split(separators)
    .map((item) => item.trim())
    .filter(Boolean);

// ফাইলের আগের সারিকে MCQ-র মতো সাজানো (ডুপ্লিকেট তুলনার জন্য)
function pseudoMcq(input: McqInput, rowNumber: number): PoolMcq {
  return {
    id: `row-${rowNumber}`,
    text: input.text,
    options: input.options,
    correctIndex: input.correctIndex,
    examLinks: input.examLinks,
  };
}

// বার্তায় থাকা অস্থায়ী আইডি (row-৫) পাঠকযোগ্য করা
const humanizeRowRefs = (message: string) =>
  message.replace(/(?:MCQ )?row-(\d+)/g, (_, n: string) => `ফাইলের সারি ${toBanglaNumber(Number(n))}`);

const poolLabel = (id: string) =>
  id.startsWith("row-") ? `ফাইলের সারি ${toBanglaNumber(Number(id.slice(4)))}` : id;

// ---- ড্রাই-রান ----

type Pending = { rowNumber: number; cells: string[]; question: string; input: McqInput };

// CSV-র লেখা যাচাই করে প্রতিটি সারি "নতুন / ডুপ্লিকেট / ভুল" ভাগ করে। ডাটাবেজে কিছুই বদলায় না।
export async function analyzeCsv(text: string, defaultStatus: "draft" | "published"): Promise<ImportReport> {
  if (Buffer.byteLength(text, "utf8") > MAX_CSV_BYTES) {
    return { ok: false, message: `ফাইলটি অনেক বড়। সর্বোচ্চ ${toBanglaNumber(MAX_CSV_BYTES / (1024 * 1024))} MB হতে পারবে` };
  }

  const parsed = parseCsv(text);
  if (!parsed.ok) return { ok: false, message: parsed.message };

  const [headerRow, ...dataRows] = parsed.rows;
  if (!headerRow) return { ok: false, message: "ফাইলটি খালি" };

  // শিরোনাম থেকে কোন ঘর কোন কলাম
  const indexOf = new Map<Field, number>();
  const unknownColumns: string[] = [];
  const duplicatedColumns: string[] = [];

  headerRow.forEach((cell, index) => {
    const key = normHeader(cell);
    if (!key) return;
    const def = fieldDefs.find((d) => d.aliases.includes(key));
    if (!def) {
      unknownColumns.push(cell.trim());
      return;
    }
    if (indexOf.has(def.field)) duplicatedColumns.push(def.column);
    else indexOf.set(def.field, index);
  });

  if (duplicatedColumns.length > 0) {
    return { ok: false, message: `একই কলাম একাধিকবার আছে: ${duplicatedColumns.join(", ")}` };
  }
  const missing = fieldDefs.filter((d) => d.required && !indexOf.has(d.field)).map((d) => d.column);
  if (missing.length > 0) {
    return {
      ok: false,
      message: `প্রয়োজনীয় কলাম পাওয়া যায়নি: ${missing.join(", ")}। প্রথম সারিতে শিরোনাম থাকতে হবে, নমুনা CSV দেখুন`,
    };
  }
  if (dataRows.length === 0) return { ok: false, message: "কোনো ডাটা সারি নেই (শুধু শিরোনাম আছে)" };
  if (dataRows.length > MAX_CSV_ROWS) {
    return {
      ok: false,
      message: `একবারে সর্বোচ্চ ${toBanglaNumber(MAX_CSV_ROWS)}টি সারি যোগ করা যায়। ফাইলে আছে ${toBanglaNumber(dataRows.length)}টি, ভাগ করে নিন`,
    };
  }

  // বিষয় ও টপিক খোঁজার সারণি (স্লাগ বা নাম দিয়ে)
  const [subjects, topics] = await Promise.all([
    Subject.find({}, { slug: 1, name: 1, nameEn: 1 }).lean(),
    Topic.find({ deletedAt: { $exists: false } }, { slug: 1, name: 1 }).lean(),
  ]);
  const subjectBySlug = new Set(subjects.map((s) => s.slug));
  const subjectByName = new Map<string, string>();
  for (const subject of subjects) {
    subjectByName.set(normalizeText(subject.name), subject.slug);
    if (subject.nameEn) subjectByName.set(normalizeText(subject.nameEn), subject.slug);
  }
  const topicBySlug = new Set(topics.map((t) => t.slug));
  const topicByName = new Map(topics.map((t) => [normalizeText(t.name), t.slug]));

  const resolveSubject = (token: string): string | null => {
    const slug = token.trim().toLowerCase();
    if (subjectBySlug.has(slug)) return slug;
    return subjectByName.get(normalizeText(token)) ?? null;
  };
  const resolveTopic = (token: string): string | null => {
    const slug = token.trim().toLowerCase();
    if (topicBySlug.has(slug)) return slug;
    return topicByName.get(normalizeText(token)) ?? null;
  };

  const rows: ImportRow[] = [];
  const pending: Pending[] = [];

  // ধাপ ১: প্রতিটি সারি পড়া (ফর্ম্যাটের ভুল ধরা)
  dataRows.forEach((cells, i) => {
    const rowNumber = i + 2;
    const get = (field: Field) => {
      const index = indexOf.get(field);
      return index === undefined ? "" : (cells[index] ?? "").trim();
    };
    const question = get("question");

    // শিরোনামের চেয়ে বেশি ঘরে লেখা থাকলে সাধারণত লেখার ভেতরের কমার কারণে ঘর সরে গেছে
    if (cells.slice(headerRow.length).some((value) => value.trim() !== "")) {
      rows.push({
        rowNumber,
        cells,
        status: "error",
        errors: [
          'সারিতে শিরোনামের চেয়ে বেশি ঘর আছে। লেখার ভেতরে কমা থাকলে পুরো ঘরটি " " (উদ্ধৃতি চিহ্ন) দিয়ে মুড়ুন',
        ],
        warnings: [],
        preview: question,
      });
      return;
    }

    const errors: string[] = [];

    if (!question) errors.push("প্রশ্ন লেখা নেই");

    const options = [get("optionA"), get("optionB"), get("optionC"), get("optionD")];
    options.forEach((option, index) => {
      if (!option) errors.push(`অপশন ${optionLabels[index]} খালি`);
    });

    const correctToken = get("correct");
    const correctIndex = parseCorrect(correctToken);
    if (correctIndex === null) {
      errors.push(
        correctToken
          ? `সঠিক উত্তর "${correctToken}" বোঝা যায়নি (ক/খ/গ/ঘ, A/B/C/D বা ১-৪ লিখুন)`
          : "সঠিক উত্তর লেখা নেই",
      );
    }

    const subjectToken = get("subject");
    const subjectSlug = resolveSubject(subjectToken);
    if (!subjectSlug) {
      errors.push(subjectToken ? `বিষয় "${subjectToken}" পাওয়া যায়নি` : "বিষয় লেখা নেই");
    }

    const topicSlugs: string[] = [];
    const unknownTopics: string[] = [];
    for (const token of splitList(get("topics"), /\|/)) {
      const slug = resolveTopic(token);
      if (slug) topicSlugs.push(slug);
      else unknownTopics.push(token);
    }
    if (unknownTopics.length > 0) {
      errors.push(`টপিক পাওয়া যায়নি: ${unknownTopics.join(", ")} (টপিক লাইব্রেরির স্লাগ বা নামের সাথে মিলতে হবে)`);
    }

    let difficulty: Difficulty = "";
    const difficultyToken = get("difficulty");
    if (difficultyToken) {
      const parsedDifficulty = difficultyTokens[difficultyToken.toLowerCase()];
      if (parsedDifficulty) difficulty = parsedDifficulty;
      else errors.push(`কঠিনতা "${difficultyToken}" বোঝা যায়নি (easy, medium, hard বা সহজ, মাঝারি, কঠিন)`);
    }

    const examLinks: { examId: string; order: number }[] = [];
    for (const token of splitList(get("exams"), /\|/)) {
      const match = /^([a-z0-9-]+)\s*[:=]\s*(\d+)$/i.exec(token);
      if (match) examLinks.push({ examId: match[1].toLowerCase(), order: Number(match[2]) });
      else errors.push(`পরীক্ষার সংযোগ "${token}" সঠিক নয় (পরীক্ষার-আইডি:প্রশ্ননম্বর লিখুন)`);
    }

    let status: "draft" | "published" = defaultStatus;
    const statusToken = get("status");
    if (statusToken) {
      const parsedStatus = statusTokens[statusToken.toLowerCase()];
      if (parsedStatus) status = parsedStatus;
      else errors.push(`অবস্থা "${statusToken}" বোঝা যায়নি (draft বা published লিখুন)`);
    }

    if (errors.length > 0 || correctIndex === null || !subjectSlug) {
      rows.push({ rowNumber, cells, status: "error", errors, warnings: [], preview: question });
      return;
    }

    const input = cleanMcqInput({
      text: question,
      options,
      correctIndex,
      explanation: get("explanation"),
      bookReference: get("bookReference"),
      primarySubjectSlug: subjectSlug,
      topicSlugs,
      difficulty,
      source: get("source"),
      tags: splitList(get("tags"), /[|,]/),
      examLinks,
      status,
    });
    pending.push({ rowNumber, cells, question, input });
  });

  // ধাপ ২: ডাটাবেজের সাথে একবারে মিলিয়ে নেওয়া, তারপর ফাইলের আগের সারির সাথে একে একে যাচাই
  const env = await loadValidationEnv(pending.map((p) => p.input));
  const accepted: PoolMcq[] = []; // এই ফাইলের আগের সারি থেকে যোগ হতে চলা MCQ

  for (const item of pending) {
    const { rowNumber, cells, question, input } = item;
    const issue = validateMcqInput(input, env, accepted);

    if (issue?.kind === "duplicate") {
      const target = issue.duplicateOf ?? "";
      const where = target.startsWith("row-")
        ? `ফাইলের সারি ${toBanglaNumber(Number(target.slice(4)))}-এর সাথে`
        : `ভান্ডারের ${target}-এর সাথে`;
      const answerNote = issue.message.includes("সঠিক উত্তর ভিন্ন") ? " (সঠিক উত্তর ভিন্ন!)" : "";
      rows.push({
        rowNumber,
        cells,
        status: "duplicate",
        errors: [`${where} হুবহু একই প্রশ্ন${answerNote}। বাদ যাবে`],
        warnings: [],
        preview: question,
      });
      continue;
    }
    if (issue) {
      rows.push({
        rowNumber,
        cells,
        status: "error",
        errors: [humanizeRowRefs(issue.message)],
        warnings: [],
        preview: question,
      });
      continue;
    }

    // যোগ হবে, তবে লক্ষ্য রাখার মতো বিষয়
    const warnings: string[] = [];
    const sameTextMatches = findDuplicateMatches(input, [
      ...(env.byTextKey.get(normalizeText(input.text)) ?? []),
      ...accepted,
    ]).filter((match) => !match.sameOptions);
    for (const match of sameTextMatches.slice(0, 2)) {
      warnings.push(
        `একই লেখার প্রশ্ন আছে (${poolLabel(match.mcq.id)}), অপশন ${match.sameAnswer ? "ভিন্ন" : "ও সঠিক উত্তর ভিন্ন"}। যোগ হবে, পরে ডুপ্লিকেট পেজে যাচাই করুন`,
      );
    }
    if (input.topicSlugs.length === 0) warnings.push("কোনো টপিক নেই");
    if (!input.explanation) warnings.push("ব্যাখ্যা নেই");

    accepted.push(pseudoMcq(input, rowNumber));
    rows.push({ rowNumber, cells, status: "new", errors: [], warnings, preview: question, input });
  }

  rows.sort((a, b) => a.rowNumber - b.rowNumber);

  const fileWarnings: string[] = [];
  if (unknownColumns.length > 0) {
    fileWarnings.push(`চেনা যায়নি এমন কলাম উপেক্ষা করা হয়েছে: ${unknownColumns.join(", ")}`);
  }

  return {
    ok: true,
    header: headerRow,
    delimiter: parsed.delimiter,
    fileWarnings,
    rows,
    counts: {
      total: rows.length,
      new: rows.filter((r) => r.status === "new").length,
      duplicate: rows.filter((r) => r.status === "duplicate").length,
      error: rows.filter((r) => r.status === "error").length,
      withWarnings: rows.filter((r) => r.warnings.length > 0).length,
    },
  };
}

// ---- নিশ্চিত করে যোগ ----

// ক্লায়েন্টের ড্রাই-রানের ওপর ভরসা না করে সার্ভার আবার যাচাই করে, তারপর শুধু বৈধ নতুন সারিগুলো যোগ করে
export async function commitImport(ctx: Ctx, text: string, defaultStatus: "draft" | "published") {
  const report = await analyzeCsv(text, defaultStatus);
  if (!report.ok) throw Errors.rule(report.message);

  const fresh = report.rows.filter((r) => r.status === "new" && r.input);
  if (fresh.length === 0) throw Errors.rule("কোনো বৈধ নতুন MCQ পাওয়া যায়নি");

  await Mcq.insertMany(fresh.map((r) => ({ ...r.input, status: r.input?.status ?? defaultStatus })));

  await writeAuditLog({
    actor: ctx.actor,
    req: ctx.req,
    action: "mcq.import",
    entityType: "mcq",
    entityId: "import",
    after: { added: fresh.length, duplicate: report.counts.duplicate, error: report.counts.error, total: report.counts.total },
  });

  const issueRows = report.rows.filter((r) => r.status !== "new");
  return {
    added: fresh.length,
    skipped: issueRows.length,
    counts: report.counts,
    // বাদ পড়া সারির কারণ (ঠিক করে আবার আপলোডের জন্য)
    issues: issueRows.map((r) => ({ rowNumber: r.rowNumber, status: r.status, errors: r.errors, preview: r.preview })),
    issueRows: buildIssueRows(report),
  };
}

// ---- নামানোর ফাইল ----

// নমুনা CSV: বিষয় ও টপিকের স্লাগ ডাটাবেজ থেকে নেওয়া, তাই যাচাইয়ে পাস করে
export async function buildSampleRows(): Promise<string[][]> {
  const [subjects, topics] = await Promise.all([
    Subject.find().sort({ order: 1 }).lean(),
    Topic.find({ deletedAt: { $exists: false } }).sort({ createdAt: 1 }).lean(),
  ]);
  const science = subjects.find((s) => s.slug === "general-science")?.slug;
  const affairs = subjects.find((s) => s.slug === "bangladesh-affairs")?.slug;
  const firstSubject = subjects[0]?.slug ?? "";
  const topicA = topics[0]?.slug ?? "";
  const topicB = topics[1]?.slug ?? "";

  return [
    csvHeader,
    [
      "বিশ্বের বৃহত্তম গ্রহ কোনটি?", "পৃথিবী", "বৃহস্পতি", "শনি", "মঙ্গল", "খ",
      "বৃহস্পতি সৌরজগতের বৃহত্তম গ্রহ।", science ?? firstSubject, topicA, "easy", "", "", "গ্রহ|বিজ্ঞান", "", "",
    ],
    [
      "বাংলাদেশের মুদ্রার নাম কী?", "টাকা", "রুপি", "ডলার", "রিয়াল", "ক",
      "বাংলাদেশের মুদ্রার নাম টাকা।", affairs ?? firstSubject, [topicA, topicB].filter(Boolean).join("|"), "medium", "", "", "", "", "draft",
    ],
    [
      "স্বাভাবিক বায়ুচাপে পানি কত ডিগ্রি সেলসিয়াসে ফোটে?", "৫০", "৭৫", "১০০", "১২৫", "গ",
      "স্বাভাবিক বায়ুচাপে পানি ১০০° সেলসিয়াসে ফোটে।", science ?? firstSubject, "", "", "", "", "", "", "published",
    ],
  ];
}

// ভুল ও ডুপ্লিকেট সারিগুলো কারণসহ CSV আকারে (ঠিক করে আবার আপলোডের জন্য)
export function buildIssueRows(report: ImportSuccess): string[][] {
  const bad = report.rows.filter((row) => row.status !== "new");
  return [
    ["সারি", "অবস্থা", "বার্তা", ...report.header],
    ...bad.map((row) => [
      String(row.rowNumber),
      row.status === "duplicate" ? "ডুপ্লিকেট" : "ভুল",
      row.errors.join(" | "),
      ...row.cells,
    ]),
  ];
}