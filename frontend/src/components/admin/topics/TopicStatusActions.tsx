// frontend/src/components/admin/topics/TopicStatusActions.tsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, Lock, RotateCcw, Send, Trash2 } from "lucide-react";
import { useAdminContent } from "@/components/admin/AdminContentProvider";
import { FlashMessage, Modal, inputClass, useFlash } from "@/components/admin/shared/ui";
import { getTopicMcqImpact, type TopicUsage } from "@/lib/admin/content-stats";
import { LIMITS, type AdminTopic } from "@/lib/admin/content-store";
import { toBanglaNumber } from "@/lib/pricing";
import { TopicUsagePanel } from "./TopicUsagePanel";

type Props = {
  topic: AdminTopic;
  usage: TopicUsage;
};

type ModalKind = "close" | "delete" | null;

const buttonBase =
  "flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-opacity";

export function TopicStatusActions({ topic, usage }: Props) {
  const content = useAdminContent();
  const router = useRouter();
  const { flash, notify } = useFlash();

  const [modal, setModal] = useState<ModalKind>(null);
  const [reason, setReason] = useState("");
  const [alsoCloseMcqs, setAlsoCloseMcqs] = useState(false);

  // MCQ-র ওপর বন্ধ ও চালু করার প্রভাব
  const impact = getTopicMcqImpact(content.state, topic.slug);

  // মোছা আটকে দেওয়ার কারণ (ব্যাকএন্ড যুক্ত হলে সার্ভারও একই নিয়ম মানবে)
  const blockers: string[] = [];
  if (usage.places.length > 0) {
    blockers.push(`${toBanglaNumber(usage.places.length)}টি অধ্যায়ে যুক্ত আছে। আগে সব সংযোগ সরান।`);
  }
  if (usage.mcqCount > 0) {
    blockers.push(`${toBanglaNumber(usage.mcqCount)}টি MCQ যুক্ত আছে।`);
  }

  const handlePublish = () => notify(content.setTopicStatus(topic.slug, "published"), "টপিক প্রকাশ করা হয়েছে");

  const handleReopen = async () => {
    const outcome = await content.setTopicStatus(topic.slug, "published");
    const mcqNote = outcome.ok && outcome.count ? ` (${toBanglaNumber(outcome.count)}টি MCQ-ও চালু হয়েছে)` : "";
    notify(outcome, `টপিক আবার চালু করা হয়েছে${mcqNote}`);
  };

  const handleClose = async () => {
    const outcome = await content.setTopicStatus(topic.slug, "closed", reason, alsoCloseMcqs);
    const mcqNote = outcome.ok && outcome.count ? ` (${toBanglaNumber(outcome.count)}টি MCQ-ও বন্ধ হয়েছে)` : "";
    notify(outcome, `টপিক বন্ধ করা হয়েছে${mcqNote}`);
    if (outcome.ok) {
      setModal(null);
      setReason("");
      setAlsoCloseMcqs(false);
    }
  };

  const handleDuplicate = async () => {
    const outcome = await content.duplicateTopic(topic.slug);
    if (outcome.ok && outcome.slug) {
      router.push(`/admin/topics/${outcome.slug}`);
      return;
    }
    notify(outcome);
  };

  const handleDelete = async () => {
    const outcome = await content.deleteTopic(topic.slug);
    if (outcome.ok) {
      router.push("/admin/topics");
      return;
    }
    notify(outcome);
    setModal(null);
  };

  const emptyContent = topic.content.trim() === "";

  return (
    <div>
      <FlashMessage flash={flash} />

      <div className="flex flex-wrap items-center gap-2">
        {topic.status === "draft" && (
          <button
            onClick={handlePublish}
            className={`${buttonBase} bg-primary text-primary-foreground hover:opacity-90`}
          >
            <Send size={14} /> প্রকাশ করুন
          </button>
        )}
        {topic.status === "published" && (
          <button
            onClick={() => setModal("close")}
            className={`${buttonBase} border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30`}
          >
            <Lock size={14} /> বন্ধ করুন
          </button>
        )}
        {topic.status === "closed" && (
          <button
            onClick={handleReopen}
            className={`${buttonBase} bg-primary text-primary-foreground hover:opacity-90`}
          >
            <RotateCcw size={14} /> আবার চালু করুন
          </button>
        )}
        <button onClick={handleDuplicate} className={`${buttonBase} border border-border hover:bg-muted`}>
          <Copy size={14} /> কপি করে নতুন টপিক
        </button>
        <button
          onClick={() => setModal("delete")}
          className={`${buttonBase} border border-border text-muted-foreground hover:bg-muted hover:text-red-600`}
        >
          <Trash2 size={14} /> মুছুন
        </button>
      </div>

      {topic.status === "draft" && emptyContent && (
        <p className="mt-2 text-xs text-amber-600">প্রকাশের আগে &quot;বিষয়বস্তু&quot; ট্যাবে লেখা যোগ করুন।</p>
      )}
      {topic.status === "closed" && impact.restorable > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          আবার চালু করলে এই টপিকের সাথে বন্ধ হওয়া {toBanglaNumber(impact.restorable)}টি MCQ-ও চালু হবে।
        </p>
      )}

      {/* বন্ধ করার জানালা */}
      <Modal open={modal === "close"} title="টপিক বন্ধ করুন" onClose={() => setModal(null)}>
        <p className="mb-3 text-sm">
          <strong>{topic.name}</strong> বন্ধ করলে:
        </p>
        <ul className="mb-4 list-inside list-disc space-y-1 text-sm text-muted-foreground">
          <li>সব বিষয়ে লুকায়, সরাসরি লিংকে &quot;এই টপিক এখন বন্ধ&quot; পেজ আসে।</li>
          <li>অধ্যায়-টপিক-MCQ সংখ্যা ও অগ্রগতির মোট থেকে বাদ যায়।</li>
          <li>শিক্ষার্থীর &quot;সম্পন্ন&quot; চিহ্ন, বুকমার্ক ও নোট থেকে যায়। আবার চালু করলে সব ফিরে আসে।</li>
        </ul>

        <TopicUsagePanel usage={usage} compact />

        {/* MCQ-ও বন্ধ করার টিক */}
        <div className="mt-4 rounded-lg border border-border p-3">
          <label
            className={`flex items-start gap-2 text-sm ${
              impact.closable === 0 ? "cursor-not-allowed opacity-60" : "cursor-pointer"
            }`}
          >
            <input
              type="checkbox"
              checked={alsoCloseMcqs && impact.closable > 0}
              disabled={impact.closable === 0}
              onChange={(e) => setAlsoCloseMcqs(e.target.checked)}
              className="mt-0.5 accent-[var(--primary)]"
            />
            <span>
              এই টপিকের MCQ-ও বন্ধ করুন
              <span className="block text-xs text-muted-foreground">
                {impact.published === 0
                  ? "এই টপিকে কোনো প্রকাশিত MCQ নেই।"
                  : `${toBanglaNumber(impact.closable)}টি MCQ বন্ধ হবে (শুধু এই টপিকে যুক্ত ও কোনো বিগত পরীক্ষায় নেই)। বাকি ${toBanglaNumber(impact.keptOpen)}টি খোলা থাকবে, কারণ সেগুলো অন্য টপিক বা বিগত পরীক্ষায় কাজে লাগছে।`}
              </span>
            </span>
          </label>
          <p className="mt-2 text-xs text-muted-foreground">
            টিক না দিলে সব MCQ খোলা থাকে। টপিক আবার চালু করলে এই সাথে-বন্ধ-হওয়া MCQ নিজেই চালু হয়।
          </p>
        </div>

        <div className="mt-4">
          <label htmlFor="close-reason" className="mb-1.5 block text-xs font-medium">
            বন্ধ করার কারণ (ঐচ্ছিক, শুধু Admin দেখবে)
          </label>
          <textarea
            id="close-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={inputClass}
            placeholder="যেমন: তথ্য যাচাই চলছে"
          />
          <p className="mt-1 text-right font-mono text-xs text-muted-foreground">
            {toBanglaNumber(reason.length)}/{toBanglaNumber(LIMITS.reason)}
          </p>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={() => setModal(null)}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            বাতিল
          </button>
          <button
            onClick={handleClose}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            টপিক বন্ধ করুন
          </button>
        </div>
      </Modal>

      {/* মোছার জানালা */}
      <Modal open={modal === "delete"} title="টপিক মুছুন" onClose={() => setModal(null)}>
        <p className="mb-3 text-sm">
          <strong>{topic.name}</strong> মুছতে চান?
        </p>

        <TopicUsagePanel usage={usage} compact />

        {blockers.length > 0 ? (
          <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm dark:border-red-900 dark:bg-red-950/30">
            <p className="mb-1.5 font-medium text-red-700 dark:text-red-300">এই টপিক মোছা যাবে না:</p>
            <ul className="list-inside list-disc space-y-1 text-red-700 dark:text-red-300">
              {blockers.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              মুছে ফেলার বদলে টপিকটি &quot;বন্ধ&quot; করে রাখতে পারেন, এতে কিছু হারায় না।
            </p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            টপিকটি মুছে রিসাইকেল বিনে যাবে (পুনরুদ্ধারের পেজ ধাপ ১৪-য়ে আসবে)। এর স্লাগ আর নতুন টপিকে
            ব্যবহার করা যাবে না।
          </p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={() => setModal(null)}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            বাতিল
          </button>
          {blockers.length === 0 && (
            <button
              onClick={handleDelete}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              হ্যাঁ, মুছুন
            </button>
          )}
        </div>
      </Modal>
    </div>
  );
}