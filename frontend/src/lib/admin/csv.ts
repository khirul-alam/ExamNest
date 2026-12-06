// frontend/src/lib/admin/csv.ts

// ব্রাউজারে ডেমো চালানোর সীমা। ব্যাকএন্ড যুক্ত হলে সার্ভারে এগুলো বাড়ানো যাবে।
export const MAX_CSV_BYTES = 2 * 1024 * 1024;
export const MAX_CSV_ROWS = 500;

export type Delimiter = "," | ";" | "\t";

export type CsvResult =
  | { ok: true; rows: string[][]; delimiter: Delimiter }
  | { ok: false; message: string };

// প্রথম লাইন দেখে কমা, সেমিকোলন না ট্যাব দিয়ে আলাদা করা তা বোঝা
// (Excel অঞ্চলভেদে সেমিকোলন দেয়, Excel থেকে কপি-পেস্ট করলে ট্যাব আসে)
function detectDelimiter(text: string): Delimiter {
  const counts: Record<Delimiter, number> = { ",": 0, ";": 0, "\t": 0 };
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;
    if (ch === "\n" || ch === "\r") break;
    if (ch === "," || ch === ";" || ch === "\t") counts[ch] += 1;
  }

  if (counts["\t"] > counts[","] && counts["\t"] >= counts[";"]) return "\t";
  if (counts[";"] > counts[","]) return ";";
  return ",";
}

// CSV পড়া: উদ্ধৃতি চিহ্নের ভেতরে কমা ও নতুন লাইন চলে, "" মানে একটি " চিহ্ন, শুরুর BOM বাদ
export function parseCsv(input: string): CsvResult {
  const text = input.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(text);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let i = 0;

  const pushCell = () => {
    row.push(cell);
    cell = "";
  };
  // সম্পূর্ণ ফাঁকা সারি বাদ
  const pushRow = () => {
    pushCell();
    if (row.some((value) => value.trim() !== "")) rows.push(row);
    row = [];
  };

  while (i < text.length) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      cell += ch;
      i += 1;
      continue;
    }

    // উদ্ধৃতি চিহ্ন শুধু ঘরের শুরুতে থাকলেই ঘর মোড়ায়, মাঝখানে থাকলে সাধারণ অক্ষর
    if (ch === '"' && cell === "") {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === delimiter) {
      pushCell();
      i += 1;
      continue;
    }
    if (ch === "\r") {
      if (text[i + 1] === "\n") i += 1;
      pushRow();
      i += 1;
      continue;
    }
    if (ch === "\n") {
      pushRow();
      i += 1;
      continue;
    }
    cell += ch;
    i += 1;
  }

  if (inQuotes) {
    return {
      ok: false,
      message: 'একটি ঘরের উদ্ধৃতি চিহ্ন (") বন্ধ করা হয়নি। প্রতিটি " চিহ্নের জোড়া থাকতে হবে',
    };
  }
  if (cell !== "" || row.length > 0) pushRow();

  return { ok: true, rows, delimiter };
}

// একটি ঘর CSV-র জন্য সাজানো। = + - @ দিয়ে শুরু হলে Excel সেটিকে ফর্মুলা ধরতে পারে,
// তাই আগে ' বসানো হয় (ফর্মুলা ইনজেকশন ঠেকাতে)
export function csvCell(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  if (/[",\n\r;\t]/.test(v) || v !== v.trim()) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

// UTF-8 BOM সহ ফাইল নামানো, যাতে Excel বাংলা ঠিকঠাক খোলে
export function downloadCsv(filename: string, rows: string[][]): void {
  const blob = new Blob(["\uFEFF" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}