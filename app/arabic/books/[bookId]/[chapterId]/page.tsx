import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";
import BookReader from "@/components/arabic-course/BookReader";

export default async function ChapterReader({ params }: { params: Promise<{ bookId: string; chapterId: string }> }) {
  const { bookId, chapterId } = await params;
  const { userId } = await getSession();
  const cat = await Content.catalog();
  const b = cat.books.find((x) => x.id === bookId);
  const i = b?.chapters.findIndex((c) => c.id === chapterId) ?? -1;
  if (!b || i < 0) notFound();
  const [chapter, c, ws, lex, read] = await Promise.all([Content.bookChapter(bookId, chapterId), Learner.course(userId), Learner.words(userId), Content.lexicon(), Learner.readingState(userId, bookId)]);
  const ids = new Set<string>();
  for (const s of chapter.sentences) for (const t of s.tokens) { if (t.lex) ids.add(t.lex); for (const g of t.seg ?? []) if (g.lex) ids.add(g.lex); }
  const words = Object.fromEntries([...ids].map((id) => lex.get(id)).filter(Boolean).map((l) => [l!.id, { lemma: l!.lemma, gloss: l!.gloss, senses: l!.senses, root: l!.root, pattern: l!.pattern, quranCount: l!.quran ? Learner.unitInfo(l!.quran)?.freq ?? null : null }]));
  const next = b.chapters[i + 1] ?? null;
  return <BookReader book={{ id: b.id, titleEn: b.titleEn }} chapter={chapter} next={next ? { id: next.id, titleEn: next.titleEn } : null} words={words}
    status={Object.fromEntries(ws.map((w) => [w.itemId, w.status]))} stagesDone={[...c.stagesDone]} prefs={c.settings.prefs}
    done={read.some((r) => r.ref === `${bookId}/${chapterId}` && r.complete)} />;
}
