"use client";
/** A book chapter (screens 19, 20, 41): tap any word; the + adds it to the vocabulary; Done marks the chapter read. */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronLeft } from "lucide-react";
import Reader, { StatusLegend } from "./Reader";
import Inspector, { type InspectWord } from "./Inspector";
import { api, useActiveTime } from "./hooks";
import type { BuiltBookChapter, Sentence, Token } from "@/lib/arabic-course/types";
import type { WordStatus } from "@/lib/arabic-course/fsrs";

interface WordInfo { lemma: string; gloss: string; senses: string[]; root: string | null; pattern: string | null; quranCount: number | null }

export default function BookReader({ book, chapter, next, words, status, stagesDone, prefs, done }: {
  book: { id: string; titleEn: string }; chapter: BuiltBookChapter; next: { id: string; titleEn: string } | null;
  words: Record<string, WordInfo>; status: Record<string, WordStatus>; stagesDone: string[];
  prefs: { translit: boolean; translation: boolean; advancedChips: boolean; audioRate: number }; done: boolean;
}) {
  useActiveTime("reading");
  const router = useRouter();
  const stages = useMemo(() => new Set(stagesDone), [stagesDone]);
  const [pick, setPick] = useState<{ s: string; i: number; word: InspectWord } | null>(null);
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { api("reading", { bookId: book.id, chapterId: chapter.id, anchor: chapter.sentences[0]?.id }).catch(() => {}); }, [book.id, chapter.id, chapter.sentences]);
  const open = (s: Sentence, t: Token) => {
    const w = t.lex ? words[t.lex] : undefined;
    setPick({ s: s.id, i: t.i, word: { surface: t.t, gloss: t.gloss, tr: t.tr, chips: t.chips, seg: t.seg, itemId: t.lex, lemma: w?.lemma, root: w?.root, pattern: w?.pattern, senses: w?.senses, quranCount: w?.quranCount, unknown: !t.lex, ref: chapter.ref ?? undefined } });
  };
  const finish = async (go: string) => {
    setBusy(true);
    await api("reading", { bookId: book.id, chapterId: chapter.id, complete: true }).catch(() => {});
    router.push(go);
  };
  const st = { ...status };
  for (const [id, on] of Object.entries(added)) if (on && !st[id]) st[id] = "new";
  return (
    <div className="ac-page" style={{ paddingBottom: 170 }}>
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href={`/arabic/books/${book.id}`} className="ac-circle" aria-label="Back to the book"><ChevronLeft /></Link>
        <div className="ac-top__title"><b>{book.titleEn}</b><small>{chapter.titleEn}</small></div><span />
      </header>
      <div style={{ textAlign: "center", margin: "4px 0 14px" }}>
        <div className="ac-ar ac-ar--lg">{chapter.titleAr}</div>
        <div style={{ fontWeight: 600, color: "var(--a-ink-2)" }}>{chapter.titleEn}</div>
        <div className="ac-muted" style={{ fontSize: 14, marginTop: 6 }}>Tap any word to see its meaning.</div>
      </div>
      <Reader sentences={chapter.sentences} status={st} selected={pick ? { s: pick.s, i: pick.i } : null} onPick={open} showEnglish={prefs.translation} audioRate={prefs.audioRate} />
      <div style={{ marginTop: 12, display: "flex", justifyContent: "center" }}><StatusLegend /></div>
      {(chapter.ref || chapter.note) && <p className="ac-muted" style={{ fontSize: 12.5, textAlign: "center" }}>{[chapter.ref, chapter.note].filter(Boolean).join(" · ")}</p>}
      <div className="ac-actionbar"><div className="ac-stack" style={{ gap: 10 }}>
        {next ? <button className="ac-btn ac-btn--go" disabled={busy} onClick={() => finish(`/arabic/books/${book.id}/${next.id}`)}>Next chapter <ArrowRight size={20} /></button>
          : <button className="ac-btn ac-btn--go" disabled={busy} onClick={() => finish(`/arabic/books/${book.id}`)}>End of book <Check size={20} /></button>}
        <button className="ac-btn" disabled={busy} onClick={() => finish(`/arabic/books/${book.id}`)}>{done ? "Read again: done" : "Done"} <Check size={18} /></button>
      </div></div>
      {pick && (
        <Inspector word={pick.word} stagesDone={stages} advanced={prefs.advancedChips} showTranslit={prefs.translit}
          inVocab={!!pick.word.itemId && (!!status[pick.word.itemId] || !!added[pick.word.itemId])}
          onVocabChange={(id, on) => setAdded((a) => ({ ...a, [id]: on }))} onClose={() => setPick(null)} />
      )}
    </div>
  );
}
