// frontend/src/app/layout.tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import "./globals.css";
import { fontVariableClasses } from "./fonts";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AuthPreviewProvider } from "@/components/providers/AuthPreviewProvider";
import { StudyProgressPreviewProvider } from "@/components/providers/StudyProgressPreviewProvider";
import { SiteChrome } from "@/components/layout/SiteChrome";

export const metadata: Metadata = {
  title: {
    default: "ExamNest — বাংলাদেশের স্মার্ট BCS ও চাকরি প্রস্তুতি প্ল্যাটফর্ম",
    template: "%s | ExamNest",
  },
  description:
    "MCQ Practice, Model Test, Current Affairs, Previous Year Questions, Performance Analysis এবং Smart Learning System — সবকিছু এক জায়গায়।",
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
        <ThemeProvider>
          <AuthPreviewProvider>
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
          </AuthPreviewProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}