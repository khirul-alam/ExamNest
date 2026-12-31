// frontend/src/app/layout.tsx
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { fontVariableClasses } from "./fonts";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AuthPreviewProvider } from "@/components/providers/AuthPreviewProvider";
import { SubjectsDataProvider } from "@/lib/api/subjects-store";
import { StudyProgressPreviewProvider } from "@/components/providers/StudyProgressPreviewProvider";
import { ServiceWorkerProvider } from "@/components/providers/ServiceWorkerProvider";
import { SiteChrome } from "@/components/layout/SiteChrome";

export const metadata: Metadata = {
  title: {
    default: "ExamNest — বাংলাদেশের স্মার্ট BCS ও চাকরি প্রস্তুতি প্ল্যাটফর্ম",
    template: "%s | ExamNest",
  },
  description:
    "MCQ Practice, Model Test, Current Affairs, Previous Year Questions, Performance Analysis এবং Smart Learning System — সবকিছু এক জায়গায়।",
  // PWA: ব্রাউজার/অ্যাপ-সেটআপ মেটাডাটা
  applicationName: "ExamNest",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ExamNest",
  },
  formatDetection: { telephone: false },
};

// PWA: ভিউপোর্ট ও থিম কালার মেটাডাটা (Next.js viewport API)
export const viewport: Viewport = {
  themeColor: "#0d6e4f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

// পেজ লোডের আগেই সেভ করা থিম বসিয়ে দেওয়া হয়, যাতে স্ক্রিন ঝলকায় না
const themeScript = `
  try {
    var saved = localStorage.getItem("examnest-theme");
    if (saved === "dark") document.documentElement.classList.add("dark");
  } catch (e) {}
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="bn" suppressHydrationWarning className={fontVariableClasses}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-screen flex-col font-bengali">
        <ServiceWorkerProvider />
        <ThemeProvider>
          <AuthPreviewProvider>
            <SubjectsDataProvider>
              <StudyProgressPreviewProvider>
                {/*
                  SiteChrome বর্তমান পথ (usePathname) জানে। যেসব রুটের পথ বিল্ডের সময় জানা নেই
                  (যেমন /admin/subjects/[slug]), সেগুলোর জন্য Suspense দরকার, নইলে Next.js রুটটিকে
                  "blocking" বলে। ফলব্যাক শুধু জায়গা ধরে রাখে, যাতে পেজ লাফায় না।
                */}
                <Suspense fallback={<div className="flex-1" />}>
                  <SiteChrome>{children}</SiteChrome>
                </Suspense>
              </StudyProgressPreviewProvider>
            </SubjectsDataProvider>
          </AuthPreviewProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}