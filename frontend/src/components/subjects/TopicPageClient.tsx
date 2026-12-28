"use client";

import { useEffect, useState } from "react";
import { TrackTopicVisit } from "@/components/dashboard/TrackTopicVisit";
import { ClosedTopicNotice } from "@/components/subjects/ClosedTopicNotice";
import { TopicReader } from "@/components/subjects/TopicReader";
import {
  getApiSubjectDetail,
  getApiTopicDetail,
  getApiTopicMcqs,
} from "@/lib/api/public-content";
import type {
  ApiSubjectDetail,
} from "@/lib/api/public-content";
import {
  getTopicContent,
  getTopicRef,
} from "@/lib/subjects-data";
import type {
  Chapter,
  Subject,
  Topic,
  TopicContent,
} from "@/lib/subjects-data";

type LiveState =
  | { kind: "loading" }
  | { kind: "closed"; topicName: string; subjectName: string; subjectSlug: string }
  | {
      kind: "live";
      subject: Subject;
      chapter: Chapter;
      topic: Topic;
      content: TopicContent;
    }
  | { kind: "missing" };

function mapDetailToSubject(detail: ApiSubjectDetail): Subject {
  return {
    slug: detail.subject.slug,
    name: detail.subject.name,
    icon: detail.subject.icon,
    color: detail.subject.color,
    chapters: detail.chapters.map((c) => ({
      slug: c.slug,
      name: c.name,
      topics: c.topics.map((t) => ({
        slug: t.slug,
        name: t.name,
        questionCount: t.questionCount,
      })),
    })),
  };
}

export function TopicPageClient({
  subjectSlug,
  topicSlug,
}: {
  subjectSlug: string;
  topicSlug: string;
}) {
  const [state, setState] = useState<LiveState>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [subjectRes, topicRes] = await Promise.all([
        getApiSubjectDetail(subjectSlug),
        getApiTopicDetail(topicSlug),
      ]);

      if (cancelled) return;

      // Live ডাটায় টপিক না পেলে পুরনো স্ট্যাটিক ডেমো-ডাটায় ফলব্যাক
      if (!topicRes.ok) {
        const ref = getTopicRef(subjectSlug, topicSlug);
        if (ref) {
          setState({
            kind: "live",
            subject: ref.subject,
            chapter: ref.chapter,
            topic: ref.topic,
            content: getTopicContent(subjectSlug, topicSlug) ?? {
              important: "",
              content: "",
              shortcut: "",
              bcsNote: "",
              previousQuestions: [],
              practiceQuestions: [],
            },
          });
        } else {
          setState({ kind: "missing" });
        }
        return;
      }

      const topicDetail = topicRes.data;

      if (topicDetail.topic.status === "closed") {
        setState({
          kind: "closed",
          topicName: topicDetail.topic.name,
          subjectName: subjectRes.ok ? subjectRes.data.subject.name : subjectSlug,
          subjectSlug,
        });
        return;
      }

      const mcqsRes = await getApiTopicMcqs(topicSlug);
      if (cancelled) return;

      const topic: Topic = {
        slug: topicDetail.topic.slug,
        name: topicDetail.topic.name,
        questionCount: mcqsRes.ok ? mcqsRes.data.mcqs.length : topicDetail.mcqCount,
      };

      // Live subject detail পেলে ব্যবহার করি; নাহলে স্ট্যাটিক fallback
      let subject: Subject;
      let chapter: Chapter;
      if (subjectRes.ok) {
        subject = mapDetailToSubject(subjectRes.data);
        const ch =
          subjectRes.data.chapters.find((c) =>
            c.topics.some((t) => t.slug === topicSlug),
          ) ?? subjectRes.data.chapters[0];
        chapter = {
          slug: ch.slug,
          name: ch.name,
          topics: ch.topics.map((t) => ({
            slug: t.slug,
            name: t.name,
            questionCount: t.questionCount,
          })),
        };
        if (!ch.topics.some((t) => t.slug === topicSlug)) {
          // টপিক এই subject-এর কোনো অধ্যায়ে নেই (শেয়ার্ড placement নেই)
          chapter = {
            slug: "linked",
            name: topicDetail.placements[0]?.chapterName ?? "সংযুক্ত অধ্যায়",
            topics: [topic],
          };
        }
      } else {
        const ref = getTopicRef(subjectSlug, topicSlug);
        if (!ref) {
          setState({ kind: "missing" });
          return;
        }
        subject = ref.subject;
        chapter = ref.chapter;
      }

      const content: TopicContent = {
        important: topicDetail.topic.important ?? "",
        content: topicDetail.topic.content ?? "",
        shortcut: topicDetail.topic.shortcut ?? "",
        bcsNote: topicDetail.topic.bcsNote ?? "",
        previousQuestions: [],
        practiceQuestions: mcqsRes.ok
          ? mcqsRes.data.mcqs.map((m) => ({
              id: m._id,
              question: m.text,
              options: m.options,
              correctIndex: m.correctIndex,
              explanation: m.explanation,
            }))
          : getTopicContent(subjectSlug, topicSlug)?.practiceQuestions ?? [],
      };

      setState({ kind: "live", subject, chapter, topic, content });
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [subjectSlug, topicSlug]);

  if (state.kind === "loading") {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 text-center text-sm text-muted-foreground">
        লোড হচ্ছে…
      </div>
    );
  }

  if (state.kind === "missing") {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 text-center text-sm text-muted-foreground">
        টপিকটি পাওয়া যায়নি।
      </div>
    );
  }

  if (state.kind === "closed") {
    return (
      <ClosedTopicNotice
        topicName={state.topicName}
        subjectName={state.subjectName}
        subjectSlug={state.subjectSlug}
      />
    );
  }

  return (
    <>
      <TrackTopicVisit subjectSlug={subjectSlug} topicSlug={topicSlug} />
      <TopicReader
        subject={state.subject}
        chapter={state.chapter}
        topic={state.topic}
        content={state.content}
      />
    </>
  );
}
