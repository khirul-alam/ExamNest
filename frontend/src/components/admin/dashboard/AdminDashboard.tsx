// frontend/src/components/admin/dashboard/AdminDashboard.tsx
"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  CreditCard,
  FileText,
  Globe,
  Info,
  Layers,
  Library,
  ListChecks,
  Loader2,
  Share2,
  Target,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { StatusBadge, formatDateTime } from "@/components/admin/shared/ui";
import {
  getAttentionItems,
  getContentOverview,
  getSharedTopics,
  getSubjectContentRows,
  getUnplacedTopics,
} from "@/lib/admin/content-stats";
import { dateKey } from "@/lib/dashboard-metrics";
import { formatBanglaDate } from "@/lib/format";
import { toBanglaNumber } from "@/lib/pricing";
import { weekDays } from "@/lib/study-schedule";
import { useToday } from "@/lib/useToday";

type Card = { icon: LucideIcon; label: string; value: number; sub: string; color: string };

// ব্যাকএন্ড ও পেমেন্ট না থাকায় এই তথ্যগুলোর আসল ডাটা নেই; তাই কোনো নমুনা সংখ্যা দেখানো হয় না
const businessCards: { icon: LucideIcon; label: string }[] = [
  { icon: Users, label: "মোট ব্যবহারকারী" },
  { icon: Wallet, label: "মাসিক আয়" },
  { icon: CreditCard, label: "সক্রিয় সাবস্ক্রিপশন" },
  { icon: TrendingUp, label: "আজকের নিবন্ধন" },
];

function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="mb-4 flex items-center gap-2 font-semibold">
        {Icon && <Icon size={18} className="text-primary" />}
        {title}
      </h2>
      {children}
    </section>
  );
}

export function AdminDashboard() {
  const { ready, state } = useAdminContent();
  const today = useToday();

  // সব সংখ্যা Admin-এর কনটেন্ট স্টোর থেকে হিসাব হয়, তাই বিষয়-অধ্যায়-টপিকে কিছু বদলালে এখানেও বদলায়
  const data = useMemo(
    () => ({
      overview: getContentOverview(state),
      subjectRows: getSubjectContentRows(state),
      sharedTopics: getSharedTopics(state),
      unplacedTopics: getUnplacedTopics(state),
      attention: getAttentionItems(state),
      recent: state.history.slice(0, 5),
    }),
    [state],
  );

  if (!ready) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const { overview, subjectRows, sharedTopics, unplacedTopics, attention, recent } = data;

  const todayLabel = today
    ? `${weekDays[(today.getDay() + 1) % 7].label}, ${formatBanglaDate(dateKey(today))}`
    : "";

  const contentCards: Card[] = [
    {
      icon: Layers,
      label: "বিষয়",
      value: overview.subjects.total,
      sub: `${toBanglaNumber(overview.subjects.withContent)}টিতে শিক্ষার্থীর জন্য কনটেন্ট আছে`,
      color: "#0d6e4f",
    },
    {
      icon: Library,
      label: "টপিক (লাইব্রেরি)",
      value: overview.topics.total,
      sub: `প্রকাশিত ${toBanglaNumber(overview.topics.published)} · Draft ${toBanglaNumber(overview.topics.draft)} · বন্ধ ${toBanglaNumber(overview.topics.closed)}`,
      color: "#2563eb",
    },
    {
      icon: Target,
      label: "MCQ (স্বতন্ত্র)",
      value: overview.mcq.total,
      sub: `${toBanglaNumber(overview.mcq.withoutTopic)}টির টপিক লাইব্রেরিতে নেই`,
      color: "#7c3aed",
    },
    {
      icon: FileText,
      label: "বিগত পরীক্ষা",
      value: overview.exams,
      sub: "প্রতিষ্ঠান → পদ → পরীক্ষা",
      color: "#dc2626",
    },
    {
      icon: Target,
      label: "মডেল টেস্ট",
      value: overview.modelTests,
      sub: "ডেমো তালিকা",
      color: "#d97706",
    },
    {
      icon: Globe,
      label: "কারেন্ট অ্যাফেয়ার্স",
      value: overview.currentAffairs,
      sub: "ডেমো আইটেম",
      color: "#0891b2",
    },
    {
      icon: Briefcase,
      label: "চাকরির বিজ্ঞপ্তি",
      value: overview.jobs,
      sub: "ডেমো বিজ্ঞপ্তি",
      color: "#be185d",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">ড্যাশবোর্ড</h1>
        <p className="text-sm text-muted-foreground">{todayLabel}</p>
        <p className="mt-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs">
          বিষয়, অধ্যায় ও টপিকের সংখ্যা আপনার Admin-এর কনটেন্ট থেকে হিসাব হচ্ছে। MCQ, পরীক্ষা, কারেন্ট
          অ্যাফেয়ার্স ও চাকরির সংখ্যা ডেমো ডেটা ফাইল থেকে। ব্যবহারকারী, আয় ও পেমেন্টের আসল তথ্য ব্যাকএন্ড
          যুক্ত হলে আসবে, তাই সেখানে কোনো নমুনা সংখ্যা দেখানো হয় না।
        </p>
      </div>

      {/* আজকের কাজ */}
      <Panel title="আজকের কাজ" icon={ListChecks}>
        {attention.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-emerald-600">
            <CheckCircle2 size={16} /> মনোযোগ দরকার এমন কিছু নেই।
          </p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {attention.map((item) => {
              const Icon = item.tone === "warn" ? AlertTriangle : Info;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 rounded-lg bg-muted px-3 py-2.5 text-sm transition-colors hover:bg-border"
                  >
                    <Icon
                      size={16}
                      className={item.tone === "warn" ? "text-amber-600" : "text-blue-500"}
                    />
                    <span className="flex-1">
                      <strong className="font-mono">{toBanglaNumber(item.count)}টি</strong>{" "}
                      {item.label}
                    </span>
                  </Link>
                </li>
              );
            })}
            <li>
              <span className="flex items-center gap-3 rounded-lg border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">
                <Info size={16} />
                <span className="flex-1">
                  অপেক্ষমাণ ভুল-রিপোর্ট: ব্যাকএন্ড যুক্ত হলে এখানে আসবে
                </span>
              </span>
            </li>
          </ul>
        )}
      </Panel>

      {/* কনটেন্টের সারাংশ */}
      <div>
        <h2 className="mb-3 font-semibold">কনটেন্টের সারাংশ</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
          {contentCards.map(({ icon: Icon, label, value, sub, color }) => (
            <div key={label} className="rounded-xl border border-border bg-card p-4">
              <div
                className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${color}1a`, color }}
              >
                <Icon size={18} />
              </div>
              <div className="font-mono text-2xl font-bold">{toBanglaNumber(value)}</div>
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="mt-1 text-xs" style={{ color }}>
                {sub}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ব্যবসা (আসল ডাটা নেই) */}
      <div>
        <h2 className="mb-3 font-semibold">ব্যবসা ও ব্যবহারকারী</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {businessCards.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="rounded-xl border border-dashed border-border bg-card p-4"
            >
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon size={18} />
              </div>
              <div className="font-mono text-2xl font-bold text-muted-foreground">—</div>
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="mt-1 text-xs text-muted-foreground">ব্যাকএন্ড যুক্ত হলে</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* বিষয়ভিত্তিক কনটেন্ট */}
        <div className="lg:col-span-2">
          <Panel title="বিষয়ভিত্তিক কনটেন্ট" icon={Layers}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="pb-2 pr-3 font-medium">বিষয়</th>
                    <th className="pb-2 pr-3 text-center font-medium">অধ্যায়</th>
                    <th className="pb-2 pr-3 text-center font-medium">টপিক</th>
                    <th className="pb-2 pr-3 text-center font-medium">MCQ (টপিকের মাধ্যমে)</th>
                    <th className="pb-2 pr-3 text-center font-medium">MCQ (মূল বিষয়)</th>
                    <th className="pb-2 text-center font-medium">মডেল টেস্ট</th>
                  </tr>
                </thead>
                <tbody>
                  {subjectRows.map((row) => (
                    <tr key={row.slug} className="border-b border-border last:border-0">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/admin/subjects/${row.slug}`}
                          className="flex items-center gap-2 hover:text-primary"
                        >
                          <span>{row.icon}</span>
                          <span className="font-medium">{row.name}</span>
                          {row.chapters === 0 && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              শীঘ্রই আসছে
                            </span>
                          )}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 text-center font-mono">
                        {toBanglaNumber(row.chapters)}
                      </td>
                      <td className="py-2.5 pr-3 text-center font-mono">
                        {toBanglaNumber(row.topics)}
                      </td>
                      <td className="py-2.5 pr-3 text-center font-mono">
                        {toBanglaNumber(row.mcqViaTopics)}
                      </td>
                      <td className="py-2.5 pr-3 text-center font-mono">
                        {toBanglaNumber(row.mcqPrimary)}
                      </td>
                      <td className="py-2.5 text-center">
                        {row.modelTestReady ? (
                          <CheckCircle2 size={15} className="mx-auto text-emerald-600" />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              <strong>টপিকের মাধ্যমে:</strong> বিষয়ের দৃশ্যমান টপিকে যুক্ত MCQ (শেয়ার্ড টপিকের MCQ দুই
              বিষয়েই গোনা হয়)। <strong>মূল বিষয়:</strong> যে MCQ-র মূল বিষয় এটি, বিশ্লেষণ ও
              মডেল টেস্টে এই সংখ্যাই ধরা হয়, তাই একই MCQ দুবার গোনা হয় না।
            </p>
          </Panel>
        </div>

        <div className="space-y-6">
          {/* শেয়ার্ড টপিক */}
          <Panel title="একাধিক বিষয়ে থাকা টপিক" icon={Share2}>
            {sharedTopics.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                এখনও কোনো টপিক একাধিক বিষয়ে যুক্ত নয়।
              </p>
            ) : (
              <ul className="space-y-3">
                {sharedTopics.map(({ topic, subjects }) => (
                  <li key={topic.slug} className="rounded-lg bg-muted p-3">
                    <p className="mb-1.5 flex items-center gap-2 text-sm font-medium">
                      {topic.name}
                      <StatusBadge status={topic.status} />
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {subjects.map((name) => (
                        <span
                          key={name}
                          className="rounded-full border border-border bg-card px-2 py-0.5 text-xs"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              এই টপিক একবার সম্পাদনা করলে সব বিষয়ে বদলায়। শিক্ষার্থীর অগ্রগতিও টপিকের নিজস্ব, তাই
              একবার সম্পন্ন করলে সবখানেই সম্পন্ন।
            </p>
          </Panel>

          {/* কোথাও যুক্ত নয় */}
          <Panel title="কোথাও যুক্ত নয় এমন টপিক" icon={Library}>
            {unplacedTopics.length === 0 ? (
              <p className="text-sm text-muted-foreground">সব টপিক কোনো না কোনো অধ্যায়ে যুক্ত।</p>
            ) : (
              <ul className="space-y-1.5">
                {unplacedTopics.map((topic) => (
                  <li
                    key={topic.slug}
                    className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm"
                  >
                    {topic.name}
                    <StatusBadge status={topic.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {/* সাম্প্রতিক কার্যক্রম */}
          <Panel title="সাম্প্রতিক কার্যক্রম" icon={Activity}>
            {recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                এখনও কোনো পরিবর্তন করা হয়নি। বিষয়, অধ্যায় বা টপিকে কিছু বদলালে এখানে আসবে।
              </p>
            ) : (
              <ul className="space-y-2.5">
                {recent.map((entry) => (
                  <li key={entry.id} className="text-sm">
                    <p>{entry.text}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {formatDateTime(entry.at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}