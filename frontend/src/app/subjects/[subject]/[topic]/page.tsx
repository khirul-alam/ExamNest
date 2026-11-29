// frontend/src/app/subjects/[subject]/[topic]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrackTopicVisit } from "@/components/dashboard/TrackTopicVisit";
import { ClosedTopicNotice } from "@/components/subjects/ClosedTopicNotice";
import { TopicReader } from "@/components/subjects/TopicReader";
import {
  allTopicParams,
  getSubject,
  getTopicContent,
  getTopicPlacements,
  getTopicRecord,
  getTopicRef,
} from "@/lib/subjects-data";

type Props = { params: Promise<{ subject: string; topic: string }> };

export function generateStaticParams() {
  return allTopicParams();
}

// শুধু "বন্ধ" টপিক, এবং শুধু সেই বিষয়ে যেখানে এটি সত্যিই যুক্ত (যা-খুশি ঠিকানা দিয়ে টপিক খোঁজা ঠেকাতে)
function findClosedTopic(subjectSlug: string, topicSlug: string) {
  const record = getTopicRecord(topicSlug);
  if (!record || record.status !== "closed") return null;

  const subject = getSubject(subjectSlug);
  const placed = getTopicPlacements(topicSlug).some((p) => p.subject.slug === subjectSlug);
  return subject && placed ? { record, subject } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject, topic } = await params;
  const ref = getTopicRef(subject, topic);
  if (ref) return { title: `${ref.topic.name} — ${ref.subject.name}` };

  // বন্ধ টপিক সার্চ ইঞ্জিনে ইন্ডেক্স হবে না
  if (findClosedTopic(subject, topic)) {
    return { title: "টপিক এখন বন্ধ", robots: { index: false, follow: false } };
  }
  return { title: "টপিক" };
}

export default async function TopicPage({ params }: Props) {
  const { subject, topic } = await params;
  const ref = getTopicRef(subject, topic);

  if (!ref) {
    const closed = findClosedTopic(subject, topic);
    if (closed) {
      return (
        <ClosedTopicNotice
          topicName={closed.record.name}
          subjectName={closed.subject.name}
          subjectSlug={closed.subject.slug}
        />
      );
    }
    // Draft বা অজানা টপিক: শিক্ষার্থীর কাছে অস্তিত্বই নেই
    notFound();
  }

  const content = getTopicContent(subject, topic);

  return (
    <>
      {/* এই টপিক খোলা হয়েছে বলে মনে রাখে (Dashboard-এর "পড়া চালিয়ে যান"-এর জন্য) */}
      <TrackTopicVisit subjectSlug={ref.subject.slug} topicSlug={ref.topic.slug} />
      <TopicReader
        subject={ref.subject}
        chapter={ref.chapter}
        topic={ref.topic}
        content={content}
      />
    </>
  );
}