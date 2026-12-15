import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import * as Surah from "@/lib/services/arabic-course/surah";
import * as Learner from "@/lib/services/arabic-course/learner";
import SurahLesson from "@/components/arabic-course/SurahLesson";

export default async function SurahLessonPage({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const { userId } = await getSession();
  const [data, s] = await Promise.all([Surah.lesson(userId, Number(n)).catch(() => null), Learner.settings(userId)]);
  if (!data) notFound();
  return <SurahLesson data={data} audioRate={s.prefs.audioRate} translit={s.prefs.translit} />;
}
