// frontend/src/components/exam/ExamRunner.tsx
"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import { PageShell } from "@/components/static/PageShell";

interface Question {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export default function ExamRunner({ topicSlug }: { topicSlug: string }) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    apiFetch<{ mcqs: Question[] }>(`/content/topics/${topicSlug}/mcqs`).then((res) => {
      if (res.ok) setQuestions(res.data.mcqs);
      else setError(res.message);
      setLoading(false);
    });
  }, [topicSlug]);

  const submitExam = async () => {
    let score = 0;
    questions.forEach(q => {
      if (answers[q.id] === q.correctIndex) score++;
    });

    const res = await apiFetch("/content/mcqs/submit-result", {
      method: "POST",
      body: { topicSlug, score, total: questions.length }
    });

    if (res.ok) setSubmitted(true);
    else alert("রেজাল্ট সেভ করতে সমস্যা হয়েছে");
  };

  if (loading) return <PageShell>প্রশ্ন লোড হচ্ছে...</PageShell>;
  if (submitted) return <PageShell>পরীক্ষা সম্পন্ন হয়েছে! আপনার স্কোর জমা হয়েছে।</PageShell>;

  const question = questions[currentIndex];

  return (
    <PageShell>
      {/* ... (পূর্বের প্রশ্ন প্রদর্শনের অংশ) ... */}
      <button onClick={submitExam} className="mt-4 px-6 py-2 bg-green-600 text-white rounded">পরীক্ষা জমা দিন</button>
    </PageShell>
  );
}