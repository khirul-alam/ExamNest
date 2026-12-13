// frontend/scripts/apply-admin-api-patch.mjs
// Admin UI-কে ব্যাকএন্ড API-র সাথে জোড়ার জন্য ৯টি বড় ফাইলে ছোট ছোট পরিবর্তন করে।
// চালানোর কমান্ড (frontend ফোল্ডার থেকে): node scripts/apply-admin-api-patch.mjs
// প্রতিটি পরিবর্তনের আগের লেখা ফাইলে ঠিক একবার না পেলে সেই ফাইল না ছুঁয়ে থেমে যায়।
// আবার চালালে আগে প্রয়োগ হওয়া পরিবর্তন বাদ দিয়ে যায়। কাজ শেষে এই স্ক্রিপ্ট মুছে ফেলা যায়।
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd(), "src");

// [ফাইল, [ [আগের লেখা, নতুন লেখা], ... ]]
const patches = [
  [
    "lib/admin/csv.ts",
    [
      [
        `// ব্রাউজারে ডেমো চালানোর সীমা। ব্যাকএন্ড যুক্ত হলে সার্ভারে এগুলো বাড়ানো যাবে।
export const MAX_CSV_BYTES = 2 * 1024 * 1024;
export const MAX_CSV_ROWS = 500;`,
        `// সার্ভারের সীমার সাথে মিল (backend/src/lib/csv.ts)
export const MAX_CSV_BYTES = 5 * 1024 * 1024;
export const MAX_CSV_ROWS = 2000;`,
      ],
    ],
  ],
  [
    "components/admin/AdminShell.tsx",
    [
      [
        `import { useAuthPreview } from "@/components/providers/AuthPreviewProvider";`,
        `import { useAdminSession } from "@/components/admin/AdminGate";`,
      ],
      [`const { logout } = useAuthPreview();`, `const { logout, user } = useAdminSession();`],
      [
        `              Super Admin (প্রিভিউ)`,
        `              {user.role === "super_admin" ? "Super Admin" : "Content Admin"}`,
      ],
      [
        `  const handleLogout = () => {
    logout();
    router.push("/");
  };`,
        `  const handleLogout = async () => {
    await logout();
    router.push("/admin-login");
  };`,
      ],
    ],
  ],
  [
    "components/admin/mcq/McqForm.tsx",
    [
      [
        `onSubmit: (input: McqInput) => Outcome;`,
        `onSubmit: (input: McqInput) => Outcome | Promise<Outcome>;`,
      ],
      [
        `  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = onSubmit(toInput(values));`,
        `  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await onSubmit(toInput(values));`,
      ],
    ],
  ],
  [
    "components/admin/mcq/McqEditor.tsx",
    [
      [
        `  const handleDelete = () => {
    const outcome = content.deleteMcq(mcq.id);`,
        `  const handleDelete = async () => {
    const outcome = await content.deleteMcq(mcq.id);`,
      ],
    ],
  ],
  [
    "components/admin/mcq/McqAdminList.tsx",
    [
      [
        `  const runBulkStatus = (next: ContentStatus, okText: string) => {
    const outcome = content.bulkSetMcqStatus(activeSelected, next);`,
        `  const runBulkStatus = async (next: ContentStatus, okText: string) => {
    const outcome = await content.bulkSetMcqStatus(activeSelected, next);`,
      ],
      [
        `  const runBulkTopic = () => {
    if (!bulkTopic) return;
    const outcome = content.bulkAddTopic(activeSelected, bulkTopic);`,
        `  const runBulkTopic = async () => {
    if (!bulkTopic) return;
    const outcome = await content.bulkAddTopic(activeSelected, bulkTopic);`,
      ],
    ],
  ],
  [
    "components/admin/mcq/McqImport.tsx",
    [
      [`  analyzeCsv,\n`, ``],
      [`  type ImportRow,\n`, ``],
      [`import type { McqInput } from "@/lib/admin/content-store";\n`, ``],
      [
        `  const [result, setResult] = useState<{ added: number; skipped: number } | null>(null);`,
        `  const [result, setResult] = useState<{ added: number; skipped: number } | null>(null);
  // সার্ভারে যাচাই বা যোগ চলার সময় বোতাম বন্ধ থাকে
  const [busy, setBusy] = useState(false);`,
      ],
      [`  const handleAnalyze = () => {`, `  const handleAnalyze = async () => {`],
      [
        `    const analysis = analyzeCsv(content.state, text, defaultStatus);
    if (!analysis.ok) {
      setInputError(analysis.message);
      return;
    }
    setInputError("");
    setReport(analysis);`,
        `    setBusy(true);
    const preview = await content.previewCsvImport(text, defaultStatus);
    setBusy(false);
    if (!preview.ok) {
      setInputError(preview.message);
      return;
    }
    setInputError("");
    setReport(preview.report);`,
      ],
      [
        `  const handleImport = () => {
    if (!report) return;
    const inputs = report.rows
      .filter((row): row is ImportRow & { input: McqInput } => row.status === "new" && Boolean(row.input))
      .map((row) => row.input);

    const outcome = content.importMcqs(inputs);`,
        `  const handleImport = async () => {
    if (!report) return;
    setBusy(true);
    // সার্ভার নিজে আবার যাচাই করে শুধু বৈধ নতুন সারিগুলো যোগ করে
    const outcome = await content.commitCsvImport(text, defaultStatus);
    setBusy(false);`,
      ],
      [
        `              onClick={handleAnalyze}
              className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              যাচাই করুন (ড্রাই-রান)`,
        `              onClick={handleAnalyze}
              disabled={busy}
              className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "যাচাই চলছে..." : "যাচাই করুন (ড্রাই-রান)"}`,
      ],
      [
        `            ডেমো: এই MCQ শুধু এই ব্রাউজারে জমা থাকে, শিক্ষার্থীর সাইটে এখনও যায় না।`,
        `            যোগ হওয়া MCQ ভান্ডারে সংরক্ষিত হয়েছে।`,
      ],
      [
        `                disabled={report.counts.new === 0}`,
        `                disabled={report.counts.new === 0 || busy}`,
      ],
      [
        `                {toBanglaNumber(report.counts.new)}টি MCQ যোগ করুন`,
        `                {busy ? "যোগ হচ্ছে..." : toBanglaNumber(report.counts.new) + "টি MCQ যোগ করুন"}`,
      ],
    ],
  ],
  [
    "components/admin/dashboard/AdminDashboard.tsx",
    [
      [
        `          বিষয়, অধ্যায় ও টপিকের সংখ্যা আপনার Admin-এর কনটেন্ট থেকে হিসাব হচ্ছে। MCQ, পরীক্ষা, কারেন্ট
          অ্যাফেয়ার্স ও চাকরির সংখ্যা ডেমো ডেটা ফাইল থেকে। ব্যবহারকারী, আয় ও পেমেন্টের আসল তথ্য ব্যাকএন্ড
          যুক্ত হলে আসবে, তাই সেখানে কোনো নমুনা সংখ্যা দেখানো হয় না।`,
        `          বিষয়, অধ্যায়, টপিক ও MCQ-র সংখ্যা ডাটাবেজের কনটেন্ট থেকে হিসাব হচ্ছে। পরীক্ষা, কারেন্ট
          অ্যাফেয়ার্স ও চাকরির সংখ্যা এখনও ডেমো ডেটা ফাইল থেকে। ব্যবহারকারী, আয় ও পেমেন্টের আসল তথ্য
          পরের ধাপে আসবে, তাই সেখানে কোনো নমুনা সংখ্যা দেখানো হয় না।`,
      ],
    ],
  ],
  [
    "components/admin/topics/TopicStatusActions.tsx",
    [
      [
        `  const handleReopen = () => {
    const outcome = content.setTopicStatus(topic.slug, "published");`,
        `  const handleReopen = async () => {
    const outcome = await content.setTopicStatus(topic.slug, "published");`,
      ],
      [
        `  const handleClose = () => {
    const outcome = content.setTopicStatus(topic.slug, "closed", reason, alsoCloseMcqs);`,
        `  const handleClose = async () => {
    const outcome = await content.setTopicStatus(topic.slug, "closed", reason, alsoCloseMcqs);`,
      ],
      [
        `  const handleDuplicate = () => {
    const outcome = content.duplicateTopic(topic.slug);`,
        `  const handleDuplicate = async () => {
    const outcome = await content.duplicateTopic(topic.slug);`,
      ],
      [
        `  const handleDelete = () => {
    const outcome = content.deleteTopic(topic.slug);`,
        `  const handleDelete = async () => {
    const outcome = await content.deleteTopic(topic.slug);`,
      ],
    ],
  ],
  [
    "components/admin/topics/TopicsAdminList.tsx",
    [
      [
        `  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = content.createTopic(form);`,
        `  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await content.createTopic(form);`,
      ],
    ],
  ],
  [
    "components/admin/subjects/SubjectsAdminList.tsx",
    [
      [
        `  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = content.createSubject(form);`,
        `  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await content.createSubject(form);`,
      ],
    ],
  ],
  [
    "components/admin/subjects/SubjectEditor.tsx",
    [
      [
        `  const handleAddChapter = (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = content.addChapter(slug, chapterName);`,
        `  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await content.addChapter(slug, chapterName);`,
      ],
    ],
  ],
  [
    "components/admin/subjects/ChapterBlock.tsx",
    [
      [
        `  const handleRename = () => {
    const outcome = content.updateChapter(chapter.slug, { name: nameValue });`,
        `  const handleRename = async () => {
    const outcome = await content.updateChapter(chapter.slug, { name: nameValue });`,
      ],
      [
        `        onPick={(topicSlug) => {
          const outcome = content.addPlacement(chapter.slug, topicSlug);`,
        `        onPick={async (topicSlug) => {
          const outcome = await content.addPlacement(chapter.slug, topicSlug);`,
      ],
    ],
  ],
];

let failed = false;

for (const [file, hunks] of patches) {
  const path = resolve(root, file);
  let raw;
  try {
    raw = readFileSync(path, "utf-8");
  } catch {
    console.error(`❌ ${file}: ফাইল পাওয়া যায়নি`);
    failed = true;
    continue;
  }

  // Windows-এর CRLF থাকলে তুলনার জন্য LF করে নেওয়া, লেখার সময় আবার CRLF
  const crlf = raw.includes("\r\n");
  let text = crlf ? raw.replace(/\r\n/g, "\n") : raw;
  let applied = 0;
  let skipped = 0;
  let problem = "";

  for (const [oldText, newText] of hunks) {
    // আগেই প্রয়োগ হয়ে থাকলে বাদ (নতুন লেখা ফাইলে আছে, অথবা মোছার অংশ আর নেই)
    const alreadyDone = newText === "" ? !text.includes(oldText) : text.includes(newText);
    if (alreadyDone) {
      skipped += 1;
      continue;
    }

    const count = text.split(oldText).length - 1;
    if (count === 1) {
      text = text.replace(oldText, () => newText);
      applied += 1;
    } else {
      problem = `আগের লেখা ${count} জায়গায় পাওয়া গেছে (১ জায়গায় থাকার কথা): ${oldText.split("\n")[0].trim().slice(0, 70)}`;
      break;
    }
  }

  if (problem) {
    console.error(`❌ ${file}: ${problem}\n   ফাইলটি বদলানো হয়নি।`);
    failed = true;
    continue;
  }

  if (applied > 0) writeFileSync(path, crlf ? text.replace(/\n/g, "\r\n") : text, "utf-8");
  console.log(`✅ ${file}: ${applied}টি পরিবর্তন প্রয়োগ${skipped ? `, ${skipped}টি আগেই করা ছিল` : ""}`);
}

if (failed) {
  console.error("\n⚠️ কিছু ফাইলে সমস্যা হয়েছে। ওপরের ❌ লাইন আমাকে পাঠান।");
  process.exitCode = 1;
} else {
  console.log("\n✅ সব পরিবর্তন সম্পন্ন।");
}