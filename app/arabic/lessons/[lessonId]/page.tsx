import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import * as Lesson from "@/lib/services/arabic-course/lesson";
import LessonPlayer from "@/components/arabic-course/LessonPlayer";

export default async function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const { userId } = await getSession();
  const d = await Lesson.open(userId, lessonId).catch((e) => { if (e?.code === "NOT_FOUND") return null; throw e; });
  if (!d) notFound();
  const chapterNo = Number(d.lesson.chapterId.split(".c")[1]);
  return (
    <LessonPlayer
      lesson={d.lesson} words={d.words} draft={d.draft} stale={d.stale} locked={d.locked} passedBefore={d.passedBefore}
      chapter={d.chapter} stagesDone={d.stagesDone} wordStatus={d.wordStatus} prefs={d.prefs} bookmarked={d.bookmarked}
      lessonRef={`${d.lesson.levelId.slice(1)}.${chapterNo}.${d.lesson.order}`}
    />
  );
}
