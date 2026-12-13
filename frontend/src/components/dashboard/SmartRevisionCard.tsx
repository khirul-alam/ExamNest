// frontend/src/components/dashboard/SmartRevisionCard.tsx
"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";

type DueMcq = {
  _id: string;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

type Recommendation = {
  hasData: boolean;
  message?: string;
  overallAccuracy?: number;
  predictedScore?: number;
  weakSubjects: Array<{ subjectSlug: string; accuracy: number; total: number }>;
  weakTopics: Array<{ topicSlug: string; subjectSlug: string; accuracy: number; total: number }>;
  recommendedActions: string[];
  totalPracticed?: number;
};

export function SmartRevisionCard() {
  const [dueMcqs, setDueMcqs] = useState<DueMcq[]>([]);
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ count: number; mcqs: DueMcq[] }>("/revision/due?limit=5"),
      apiFetch<Recommendation>("/revision/ai-recommendations"),
    ]).then(([dueRes, recRes]) => {
      if (dueRes.ok) setDueMcqs(dueRes.data.mcqs);
      if (recRes.ok) setRec(recRes.data);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="p-4 border rounded-lg bg-white dark:bg-zinc-900">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-zinc-200 rounded w-1/2"></div>
          <div className="h-4 bg-zinc-200 rounded w-3/4"></div>
          <div className="h-4 bg-zinc-200 rounded w-2/3"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 border rounded-lg bg-white dark:bg-zinc-900 space-y-4">
      {/* AI Recommendation */}
      <div>
        <h3 className="text-lg font-bold mb-2">🤖 AI রেকমেন্ডেশন</h3>
        {rec && rec.hasData ? (
          <div className="space-y-3">
            <div className="flex gap-4 text-sm">
              <div className="flex flex-col items-center">
                <span className="text-2xl font-bold text-emerald-600">{rec.overallAccuracy}%</span>
                <span className="text-xs text-zinc-500">সঠিকতার হার</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-2xl font-bold text-blue-600">{rec.predictedScore}</span>
                <span className="text-xs text-zinc-500">আনুমানিক স্কোর (২০০)</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-2xl font-bold text-amber-600">{rec.weakSubjects.length}</span>
                <span className="text-xs text-zinc-500">দুর্বল বিষয়</span>
              </div>
            </div>

            {rec.weakSubjects.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-zinc-500 mb-1">⚠️ দুর্বল বিষয়:</p>
                <div className="flex flex-wrap gap-2">
                  {rec.weakSubjects.map((s) => (
                    <span key={s.subjectSlug} className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
                      {s.subjectSlug} ({s.accuracy}%)
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-zinc-500 mb-1">📋 রেকমেন্ডেশন:</p>
              <ul className="list-disc list-inside text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
                {rec.recommendedActions.map((action, i) => (
                  <li key={i}>{action}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">{rec?.message ?? "প্র্যাকটিস শুরু করলে AI রেকমেন্ডেশন দেখা যাবে"}</p>
        )}
      </div>

      {/* Due Revision MCQs */}
      <div>
        <h3 className="text-lg font-bold mb-2">🔁 আজকের স্পেসড রিভিশন</h3>
        {dueMcqs.length > 0 ? (
          <div className="space-y-2">
            {dueMcqs.map((q) => (
              <div key={q._id} className="text-sm bg-zinc-50 dark:bg-zinc-800 p-3 rounded">
                <p className="font-medium">{q.text}</p>
                <p className="text-xs text-zinc-500 mt-1">সঠিক উত্তর: {q.options[q.correctIndex]}</p>
              </div>
            ))}
            <button
              onClick={() => window.location.href = "/exam"}
              className="w-full text-center text-sm bg-emerald-600 text-white py-2 rounded hover:bg-emerald-700"
            >
              রিভিশন শুরু করুন →
            </button>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">আজ কোনো রিভিশন MCQ নেই। প্র্যাকটিস করলে আগামীকালের রিভিশন তৈরি হবে।</p>
        )}
      </div>
    </div>
  );
}
