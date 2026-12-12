import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { fetchChapter, fetchVerses } from "@/lib/quran-api";
import { JUZ_STARTS } from "@/lib/quran-meta";
import * as Learner from "@/lib/services/arabic-course/learner";
import QuranReader from "@/components/arabic-course/QuranReader";

export default async function QuranSurah({ params, searchParams }: { params: Promise<{ surahId: string }>; searchParams: Promise<{ page?: string; word?: string }> }) {
  const { surahId } = await params;
  const { page: pageQ, word } = await searchParams;
  const n = Number(surahId);
  if (!Number.isInteger(n) || n < 1 || n > 114) notFound();
  const { userId } = await getSession();
  const [chapter, verses, c, ws] = await Promise.all([fetchChapter(n), fetchVerses(n), Learner.course(userId), Learner.words(userId)]);
  const pages = verses.map((v) => v.page_number ?? 0).filter(Boolean);
  const firstPage = Math.min(...pages), lastPage = Math.max(...pages);
  // the page holding the word asked for (from "In the Qurʾān"), else the asked page, else the first
  const wordAyah = word ? Number(word.split(":")[1]) : null;
  const wordPage = wordAyah ? verses.find((v) => v.verse_number === wordAyah)?.page_number : undefined;
  const asked = Number(pageQ);
  const startPage = wordPage ?? (asked >= firstPage && asked <= lastPage ? asked : firstPage);
  // juzʾ of each page, from the first verse on it
  const juzOf: Record<number, number> = {};
  for (const v of verses) {
    if (!v.page_number || juzOf[v.page_number]) continue;
    let j = 1;
    for (let i = 0; i < JUZ_STARTS.length; i++) { const [s, a] = JUZ_STARTS[i]; if (n > s || (n === s && v.verse_number >= a)) j = i + 1; }
    juzOf[v.page_number] = j;
  }
  const unitStatus: Record<string, string> = {};
  for (const w of ws) if (w.quran && !unitStatus[w.quran]) unitStatus[w.quran] = w.status;
  return <QuranReader chapter={chapter} firstPage={firstPage} lastPage={lastPage} startPage={startPage} juzOf={juzOf}
    unitStatus={unitStatus as never} stagesDone={[...c.stagesDone]} prefs={c.settings.prefs} focusWord={word ?? null} />;
}
