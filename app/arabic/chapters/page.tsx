import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import ChapterList from "@/components/arabic-course/ChapterList";

export default async function ChaptersPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level } = await searchParams;
  const { userId } = await getSession();
  const c = await Learner.course(userId);
  const next = c.cat.lessons.find((l) => l.id === c.state.next);
  const levels = c.cat.levels.map((lv) => ({ ...lv, chapters: c.cat.chapters.filter((ch) => ch.levelId === lv.id).length }));
  const current = levels.find((l) => l.id === level) ?? levels.find((l) => l.id === next?.levelId) ?? levels.find((l) => l.chapters > 0) ?? levels[0];
  const chapters = c.cat.chapters.filter((ch) => ch.levelId === current.id).map((ch) => {
    const st = ch.lessons.map((id) => c.state.lessons.get(id));
    return { id: ch.id, titleEn: ch.titleEn, titleAr: ch.titleAr, icon: ch.icon, lessons: ch.lessons.length, passed: st.filter((s) => s === "passed").length, locked: st.length > 0 && st.every((s) => s === "locked") };
  });
  return <ChapterList levels={levels} current={current.id} chapters={chapters} />;
}
