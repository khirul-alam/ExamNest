// frontend/src/components/admin/topics/TopicMcqTab.tsx
import { Info } from "lucide-react";
import { questionPool } from "@/lib/exam-data";
import { optionLabels } from "@/lib/mcq";
import { getQuestionSources } from "@/lib/previous-questions-data";
import { toBanglaNumber } from "@/lib/pricing";
import { getSubject } from "@/lib/subjects-data";

// এই টপিকে যুক্ত MCQ-র তালিকা (শুধু দেখা, MCQ যোগ ও সম্পাদনা ধাপ ১১-য়ে আসবে)
export function TopicMcqTab({ topicSlug }: { topicSlug: string }) {
  const questions = questionPool.filter((q) => q.topicSlug === topicSlug);

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-xs text-muted-foreground">
        <Info size={14} className="mt-0.5 shrink-0" />
        <span>
          MCQ একটি কেন্দ্রীয় ভান্ডারে থাকে এবং একাধিক জায়গায় ব্যবহৃত হয়। তাই টপিক বন্ধ করলে MCQ বন্ধ
          হয় না। MCQ যোগ, সম্পাদনা ও বন্ধ করা ধাপ ১১-র &quot;MCQ ভান্ডার&quot;-এ হবে।
        </span>
      </p>

      {questions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          এই টপিকে এখনও কোনো MCQ যুক্ত নেই।
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-medium">প্রশ্ন</th>
                <th className="px-3 py-3 font-medium">সঠিক উত্তর</th>
                <th className="px-3 py-3 font-medium">মূল বিষয়</th>
                <th className="px-3 py-3 text-center font-medium">বিগত পরীক্ষায়</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((question) => (
                <tr key={question.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <span className="line-clamp-2">{question.text}</span>
                    <span className="font-mono text-xs text-muted-foreground">{question.id}</span>
                  </td>
                  <td className="px-3 py-3 text-emerald-600 dark:text-emerald-400">
                    {optionLabels[question.correctIndex]}. {question.options[question.correctIndex]}
                  </td>
                  <td className="px-3 py-3">{getSubject(question.subjectSlug)?.name ?? question.subjectSlug}</td>
                  <td className="px-3 py-3 text-center font-mono">
                    {toBanglaNumber(getQuestionSources(question.id).length)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}