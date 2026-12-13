// frontend/src/app/subjects/[subject]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getChapters } from "@/lib/api/public-content";
import type { Chapter } from "@/lib/subjects-data";
import { PageShell } from "@/components/static/PageShell";

export default function ChapterListPage() {
  const params = useParams();
  const subjectSlug = params.subject as string;
  
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getChapters(subjectSlug).then((res) => {
      if (res.ok) {
        setChapters(res.data.chapters);
      } else {
        setError(res.message);
      }
      setLoading(false);
    });
  }, [subjectSlug]);

  if (loading) return <PageShell>লোড হচ্ছে...</PageShell>;
  if (error) return <PageShell>ত্রুটি: {error}</PageShell>;

  return (
    <PageShell>
      <h1 className="text-2xl font-bold mb-4">অধ্যায়সমূহ: {subjectSlug}</h1>
      <div className="space-y-4">
        {chapters.map((chapter) => (
          <div key={chapter.slug} className="p-4 border rounded shadow">
            <h2 className="text-lg font-semibold">{chapter.name}</h2>
          </div>
        ))}
      </div>
    </PageShell>
  );
}