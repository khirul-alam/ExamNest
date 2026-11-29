// frontend/src/components/subjects/ClosedTopicNotice.tsx
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

type Props = {
  topicName: string;
  subjectName: string;
  subjectSlug: string;
};

// Admin কোনো টপিক বন্ধ রাখলে, সরাসরি লিংকে গেলে শিক্ষার্থী এই পেজ দেখে।
// বন্ধ করার কারণ এখানে দেখানো হয় না (শুধু Admin-এর জন্য)।
export function ClosedTopicNotice({ topicName, subjectName, subjectSlug }: Props) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <Lock size={36} className="mx-auto mb-3 text-muted-foreground" />
      <h1 className="mb-2 font-display text-xl font-bold">এই টপিক এখন বন্ধ আছে</h1>
      <p className="mb-1 text-sm font-medium">{topicName}</p>
      <p className="mb-6 text-sm text-muted-foreground">
        টপিকটি সাময়িকভাবে বন্ধ রাখা হয়েছে। অনুগ্রহ করে পরে আবার দেখুন।
      </p>
      <Link
        href={`/subjects/${subjectSlug}`}
        className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
      >
        <ArrowLeft size={14} /> {subjectName}-এর অন্যান্য টপিক দেখুন
      </Link>
    </div>
  );
}