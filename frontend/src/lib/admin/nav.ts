// frontend/src/lib/admin/nav.ts
import {
  Briefcase,
  Building2,
  Clock,
  CreditCard,
  Database,
  FileText,
  Flag,
  Globe,
  History,
  Layers,
  LayoutDashboard,
  Library,
  Megaphone,
  Settings,
  ShieldCheck,
  Tag,
  Target,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  // কোন ধাপে তৈরি হবে (null মানে এখন তৈরি আছে)
  step: number | null;
  description: string;
  features: string[];
};

export type AdminNavGroup = { title: string; items: AdminNavItem[] };

export const adminNav: AdminNavGroup[] = [
  {
    title: "ওভারভিউ",
    items: [
      {
        href: "/admin",
        label: "ড্যাশবোর্ড",
        icon: LayoutDashboard,
        step: null,
        description: "প্ল্যাটফর্মের সার্বিক অবস্থা এক জায়গায়।",
        features: [],
      },
      {
        href: "/admin/reports",
        label: "রিপোর্ট",
        icon: TrendingUp,
        step: null,
        description: "ব্যবহারকারী, বিষয়, MCQ, পরীক্ষা, আয় ও পেমেন্টের বিস্তারিত রিপোর্ট।",
        features: [
          "তারিখ, বিষয়, প্রতিষ্ঠান ও পরীক্ষা অনুযায়ী ফিল্টার",
          "অনুসন্ধান ও সাজানো",
          "CSV, Excel, PDF এক্সপোর্ট ও প্রিন্ট",
        ],
      },
    ],
  },
  {
    title: "কনটেন্ট",
    items: [
      {
        href: "/admin/subjects",
        label: "বিষয় ও অধ্যায়",
        icon: Layers,
        step: null,
        description: "বিষয় তৈরি ও সম্পাদনা, অধ্যায় ব্যবস্থাপনা এবং অধ্যায়ের নিচে টপিক সাজানো।",
        features: [
          "বাংলা ও ইংরেজি নাম, আইকন, বিবরণ, ফ্রি/প্রিমিয়াম, সক্রিয়/বন্ধ",
          "অধ্যায় যোগ ও টেনে ক্রম বদল",
          "অধ্যায়ের নিচে লাইব্রেরি থেকে টপিক যুক্ত করা বা নতুন বানানো",
          "কোনো বিষয়ে একটি টপিক লুকানো বা দেখানো",
        ],
      },
      {
        href: "/admin/topics",
        label: "টপিক লাইব্রেরি",
        icon: Library,
        step: null,
        description:
          "সব টপিক একটি কেন্দ্রীয় লাইব্রেরিতে। একটি টপিক একাধিক বিষয়ে যুক্ত করা যায় এবং বন্ধ রাখা যায়।",
        features: [
          "বিষয়বস্তু, গুরুত্বপূর্ণ তথ্য, শর্টকাট ও BCS নোট সম্পাদনা",
          "কোথায় ব্যবহৃত (বিষয় ও অধ্যায়) ও কত MCQ যুক্ত",
          "Draft, Published ও বন্ধ করা (কারণসহ)",
          "কোথাও-যুক্ত-নয় এমন টপিক খুঁজে বের করা",
        ],
      },
      {
        href: "/admin/mcq",
        label: "MCQ ভান্ডার",
        icon: Database,
        step: null,
        description: "একটি কেন্দ্রীয় ভান্ডারে সব MCQ। একটি প্রশ্ন একবার তৈরি হয়ে সব জায়গায় যুক্ত হয়।",
        features: [
          "প্রশ্ন, ৪ অপশন, উত্তর, ব্যাখ্যা, কঠিনতা, উৎস ও ট্যাগ",
          "মূল বিষয়, এক বা একাধিক টপিক ও বিগত পরীক্ষার সংযোগ",
          "CSV থেকে বাল্ক ইমপোর্ট (আগে ড্রাই-রান প্রিভিউ)",
          "ডুপ্লিকেট শনাক্তকরণ",
        ],
      },
      {
        href: "/admin/model-tests",
        label: "মডেল টেস্ট",
        icon: Target,
        step: null,
        description: "ম্যানুয়াল ও নিয়মভিত্তিক মডেল টেস্ট তৈরি।",
        features: [
          "নিজে MCQ বেছে বা বিষয়ভিত্তিক নিয়ম দিয়ে স্বয়ংক্রিয় নির্বাচন",
          "সময়, পাস মার্ক, ফ্রি/প্রিমিয়াম, শুরু-শেষের সময়",
          "প্রশ্ন ও অপশন এলোমেলো করা",
        ],
      },
      {
        href: "/admin/previous-questions",
        label: "বিগত প্রশ্ন",
        icon: Clock,
        step: null,
        description: "প্রতিষ্ঠান → পদ → পরীক্ষা → প্রশ্ন-সংযোগ।",
        features: [
          "প্রতিষ্ঠান ও পদ ব্যবস্থাপনা",
          "প্রতিটি পরীক্ষার নিজস্ব পরিচয়, বছর ও ধরন",
          "পরীক্ষায় MCQ যুক্ত করা ও মূল প্রশ্ন নম্বর ঠিক করা",
        ],
      },
      {
        href: "/admin/current-affairs",
        label: "কারেন্ট অ্যাফেয়ার্স",
        icon: Globe,
        step: null,
        description: "প্রতিদিনের কারেন্ট অ্যাফেয়ার্স যুক্ত ও সম্পাদনা।",
        features: ["ক্যাটাগরি, সূত্র ও গুরুত্বপূর্ণ চিহ্ন", "Draft ও প্রকাশের সময়সূচি"],
      },
      {
        href: "/admin/jobs",
        label: "চাকরির বিজ্ঞপ্তি",
        icon: Briefcase,
        step: null,
        description: "চাকরির বিজ্ঞপ্তি যুক্ত ও ব্যবস্থাপনা।",
        features: [
          "পদসংখ্যা, বেতন, যোগ্যতা, শেষ তারিখ",
          "আবেদনের লিংক (শুধু http/https গ্রহণযোগ্য)",
          "মেয়াদ শেষ হলে নিজে থেকে আবেদন বন্ধ",
        ],
      },
    ],
  },
  {
    title: "ব্যবসা",
    items: [
      {
        href: "/admin/users",
        label: "ব্যবহারকারী",
        icon: Users,
        step: null,
        description: "ব্যবহারকারীর তালিকা ও বিস্তারিত।",
        features: [
          "নাম, যোগাযোগ, নিবন্ধনের তারিখ, অ্যাকাউন্ট ও সাবস্ক্রিপশনের অবস্থা",
          "পরীক্ষার ইতিহাস ও গড়/সর্বোচ্চ নম্বর",
          "সক্রিয়/স্থগিত করা, পাসওয়ার্ড রিসেট লিংক পাঠানো",
        ],
      },
      {
        href: "/admin/corporate",
        label: "কর্পোরেট",
        icon: Building2,
        step: null,
        description: "কোচিং সেন্টার ও প্রতিষ্ঠানের অ্যাকাউন্ট।",
        features: [
          "মেয়াদ, আসন সংখ্যা (ন্যূনতম ২০) ও মোট মূল্য",
          "ইমেইল, CSV ও মোবাইল নম্বরে ছাত্র যোগ",
          "চালান, পেমেন্টের অবস্থা ও মেয়াদ শেষ",
        ],
      },
      {
        href: "/admin/plans",
        label: "প্ল্যান ও মূল্য",
        icon: Tag,
        step: null,
        description: "সাবস্ক্রিপশন প্ল্যান ও মূল্য ব্যবস্থাপনা (দামের সংস্করণসহ)।",
        features: [
          "দাম বদলালে নতুন সংস্করণ, চলমান সাবস্ক্রিপশনের দাম অপরিবর্তিত",
          "দামের পরিবর্তনের ইতিহাস (কে, কখন, আগের ও নতুন মূল্য)",
          "ছাড় ও কুপন",
        ],
      },
      {
        href: "/admin/subscriptions",
        label: "সাবস্ক্রিপশন",
        icon: CreditCard,
        step: null,
        description: "চলমান, মেয়াদোত্তীর্ণ ও বাতিল সাবস্ক্রিপশন।",
        features: ["অবস্থা অনুযায়ী ফিল্টার", "মেয়াদ বাড়ানো বা বদল"],
      },
      {
        href: "/admin/payments",
        label: "পেমেন্ট",
        icon: Wallet,
        step: null,
        description: "লেনদেনের তালিকা (পেমেন্ট রেকর্ড অপরিবর্তনীয়)।",
        features: ["সফল, ব্যর্থ ও ফেরতের তালিকা", "তারিখ ও পদ্ধতি অনুযায়ী ফিল্টার"],
      },
    ],
  },
  {
    title: "সিস্টেম",
    items: [
      {
        href: "/admin/feedback",
        label: "রিপোর্ট ও মতামত",
        icon: Flag,
        step: null,
        description: "শিক্ষার্থীদের পাঠানো ভুল রিপোর্ট ও মতামত।",
        features: [
          "ভুলের ধরন, বিবরণ ও স্ক্রিনশট",
          "অবস্থা: Pending → Reviewing → Resolved/Rejected",
          "সরাসরি প্রশ্ন বা টপিক সম্পাদনায় যাওয়া",
        ],
      },
      {
        href: "/admin/notices",
        label: "ঘোষণা",
        icon: Megaphone,
        step: null,
        description: "নোটিশ বার, ব্যানার ও ঘোষণা।",
        features: ["স্ক্রলিং নোটিশের লেখা সম্পাদনা", "ব্যানার ও বিজ্ঞাপনের স্লট নিয়ন্ত্রণ"],
      },
      {
        href: "/admin/admins",
        label: "অ্যাডমিন ও অনুমতি",
        icon: ShieldCheck,
        step: null,
        description: "অ্যাডমিন অ্যাকাউন্ট ও ভূমিকা-ভিত্তিক অনুমতি।",
        features: [
          "Super Admin, Content Admin, পরে Finance ও Support",
          "লগইনের ইতিহাস",
          "গুরুত্বপূর্ণ কাজে পাসওয়ার্ড আবার চাওয়া",
        ],
      },
      {
        href: "/admin/audit-logs",
        label: "Audit Log",
        icon: History,
        step: null,
        description: "কে, কখন, কী বদলেছেন তার সম্পূর্ণ ইতিহাস।",
        features: ["দাম, MCQ-র উত্তর ও টপিক বন্ধ করার মতো পরিবর্তন", "আগের ও নতুন মান পাশাপাশি"],
      },
      {
        href: "/admin/recycle-bin",
        label: "রিসাইকেল বিন",
        icon: Trash2,
        step: null,
        description: "মোছা কনটেন্ট পুনরুদ্ধার।",
        features: ["বিষয়, টপিক ও MCQ-র soft delete পুনরুদ্ধার", "স্থায়ীভাবে মোছার আগে নিশ্চিতকরণ"],
      },
      {
        href: "/admin/settings",
        label: "সেটিংস",
        icon: Settings,
        step: null,
        description: "প্ল্যাটফর্মের সাধারণ তথ্য ও নিয়মের সেটিংস।",
        features: [
          "যোগাযোগের ইমেইল, ফোন ও ঠিকানা",
          "ফ্রি ট্রায়াল ৭ দিন, পাস মার্ক, নেগেটিভ মার্কিং ও কর্পোরেট ন্যূনতম আসন",
          "প্রতিটি পরীক্ষার ফলাফলে সেই সময়ের মান জমা থাকে",
        ],
      },
    ],
  },
];

export const adminNavItems: AdminNavItem[] = adminNav.flatMap((group) => group.items);

// এখন সত্যিই তৈরি আছে এমন রুট
export function isAdminRouteBuilt(href: string): boolean {
  const item = adminNavItems.find((i) => i.href === href);
  return item ? item.step === null : false;
}

// পথ থেকে মেনু-আইটেম খুঁজে বের করা। "/admin" শুধু হুবহু মিললে ধরা হয়,
// নইলে "/admin/যা-খুশি" সবই মিলে যেত।
export function findAdminNavItem(path: string): AdminNavItem | undefined {
  const matches = adminNavItems.filter((item) =>
    item.href === "/admin" ? path === "/admin" : path === item.href || path.startsWith(`${item.href}/`),
  );
  return matches.sort((a, b) => b.href.length - a.href.length)[0];
}