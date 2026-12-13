// frontend/src/app/subjects/page.tsx
"use client";

import { useEffect, useState } from "react";
import { getSubjects } from "@/lib/api/public-content";
import type { Subject } from "@/lib/subjects-data";
import { PageShell } from "@/components/static/PageShell";

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSubjects().then((res) => {
      if (res.ok) {
        setSubjects(res.data.subjects);
      } else {
        setError(res.message);
      }
      setLoading(false);
    });
  }, []);

  if (loading) return <PageShell>লোড হচ্ছে...</PageShell>;
  if (error) return <PageShell>ত্রুটি: {error}</PageShell>;

  return (
    <PageShell>
      <h1 className="text-2xl font-bold mb-4">সকল বিষয়</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {subjects.map((subject) => (
          <div key={subject.slug} className="p-4 border rounded shadow">
            <h2 className="text-xl font-semibold">{subject.name}</h2>
            <p className="text-gray-600">{subject.description}</p>
          </div>
        ))}
      </div>
    </PageShell>
  );
}