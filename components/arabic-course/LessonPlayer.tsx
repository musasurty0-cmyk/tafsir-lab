"use client";
/**
 * A lesson (spec §9): one continuous scroll in which each stage opens below the
 * last. Earlier content stays readable above; the bar at the foot changes with
 * the stage (Next → Got it → Next card → Continue to quiz → Submit). Every
 * step is saved as a draft, so a reload lands where the learner was.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Check, Lightbulb, Lock, Volume2, ChevronLeft } from "lucide-react";
import type { BuiltLesson, ConceptPart, Form, Sentence, Token } from "@/lib/arabic-course/types";
import type { WordStatus } from "@/lib/arabic-course/fsrs";
import { unanswered, type Answer } from "@/lib/arabic-course/grade";
import Rich from "./Rich";
import Tree from "./Tree";
import Chips from "./Chips";
import Reader, { StatusLegend } from "./Reader";
import { highlight } from "./highlight";
import Inspector, { type InspectWord } from "./Inspector";
import QuestionView from "./Questions";
import { api, useActiveTime, useArabicVoice, useDebouncedSave } from "./hooks";

interface Draft { stage: string; card: number; seen: number[]; answers: Record<string, Answer>; attempt: string; version: number; active: number }
interface WordInfo { id: string; lemma: string; gloss: string; senses: string[]; tr: string; pos: string; chips: string[]; forms: Form[]; root: string | null; pattern: string | null; quranCount: number | null }

export interface LessonPlayerProps {
  lesson: BuiltLesson;
  words: Record<string, WordInfo>;
  draft: Draft;
  stale: boolean;
  locked: boolean;
  passedBefore: boolean;
  chapter: { id: string; titleEn: string; of: number };
  stagesDone: string[];
  wordStatus: Record<string, WordStatus>;
  prefs: { translit: boolean; translation: boolean; advancedChips: boolean; audioRate: number };
  bookmarked: boolean;
  lessonRef: string;
}

export default function LessonPlayer(p: LessonPlayerProps) {
  const router = useRouter();
  const { lesson } = p;
  const nConcepts = lesson.concepts.length;
  // a lesson with no new words (the alphabet, some reading lessons) skips the cards
  const order = useMemo(() => [...lesson.concepts.map((_, i) => `concept-${i}`), ...(lesson.words.length ? ["vocab"] : []), "reading", "quiz"], [lesson, nConcepts]);
  const readingIdx = order.indexOf("reading");
  const [draft, setDraft] = useState<Draft>(p.draft.stage === "done" ? { ...p.draft, stage: "quiz" } : p.draft);
  const [flipped, setFlipped] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<{ s: string; i: number; word: InspectWord } | null>(null);
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [bookmarked, setBookmarked] = useState(p.bookmarked);
  // The bar's title appears once the large page title has scrolled under the bar (iOS large titles).
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const el = titleRef.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setCollapsed(!e.isIntersecting), { rootMargin: "-60px 0px 0px 0px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  const stagesDone = useMemo(() => new Set(p.stagesDone), [p.stagesDone]);
  const active = useActiveTime("lesson");
  const voice = useArabicVoice(p.prefs.audioRate);
  const stageIdx = Math.max(0, order.indexOf(draft.stage));
  const saver = useDebouncedSave<Draft>(useCallback((d) => api(`lessons/${lesson.id}/draft`, d), [lesson.id]));
  const bottom = useRef<HTMLDivElement>(null);

  // no side effects inside a state updater: build the next draft, then set and save it
  const latest = useRef(draft);
  latest.current = draft;
  const update = (d: Partial<Draft>) => {
    const next = { ...latest.current, ...d, active: latest.current.active + Math.floor(active.current) };
    active.current = 0;
    latest.current = next;
    setDraft(next);
    if (!p.locked) saver.push(next);
  };

  // when a new stage opens, bring it into view
  const prevStage = useRef(stageIdx);
  useEffect(() => {
    if (stageIdx > prevStage.current) document.getElementById(`stage-${order[stageIdx]}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    prevStage.current = stageIdx;
  }, [stageIdx, order]);

  const vocab = lesson.words.map((id) => p.words[id]).filter(Boolean);
  const card = vocab[Math.min(draft.card, vocab.length - 1)];

  const advance = () => update({ stage: order[Math.min(order.length - 1, stageIdx + 1)] });

  const submit = async () => {
    const miss = unanswered(lesson.quiz, draft.answers);
    setMissing(miss);
    if (miss.length) { document.getElementById(`q-${miss[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setSubmitting(true); setError(null);
    try {
      await saver.flush();
      const r = await api<{ attemptId: string }>(`lessons/${lesson.id}/submit`, { answers: draft.answers, idemKey: `lesson:${lesson.id}:${draft.attempt}`, active: draft.active + Math.floor(active.current) });
      router.push(`/arabic/lessons/${lesson.id}/results?a=${r.attemptId}`);
    } catch (e) { setError((e as Error).message); setSubmitting(false); }
  };

  const restart = async () => {
    const r = await api<{ draft: Draft }>(`lessons/${lesson.id}/draft`, { restart: true });
    setDraft(r.draft); setFlipped(false); setMissing([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openToken = (s: Sentence, t: Token) => {
    const w = t.lex ? p.words[t.lex] : undefined;
    setPick({ s: s.id, i: t.i, word: {
      surface: t.t, gloss: t.gloss, tr: t.tr, chips: t.chips, seg: t.seg, itemId: t.lex, lemma: w?.lemma, root: w?.root, pattern: w?.pattern,
      senses: w?.senses, quranCount: w?.quranCount, ref: p.lessonRef, unknown: !t.lex,
    } });
  };
  const status = { ...p.wordStatus };
  for (const [id, on] of Object.entries(added)) if (on && !status[id]) status[id] = "new";

  const bar = (() => {
    if (p.locked) return null;
    const st = order[stageIdx];
    if (st.startsWith("concept-")) {
      const last = stageIdx === nConcepts - 1;
      return <button className="ac-btn" onClick={advance}>{last ? <>Got it <Check size={20} /></> : <>Next <ArrowRight size={20} /></>}</button>;
    }
    if (st === "vocab") {
      const lastCard = draft.card >= vocab.length - 1;
      return <button className="ac-btn" onClick={() => { if (lastCard) advance(); else { setFlipped(false); update({ card: draft.card + 1 }); } }}>
        {lastCard ? <>Read it <ArrowRight size={20} /></> : <>Next card <ArrowRight size={20} /></>}
      </button>;
    }
    if (st === "reading") return <button className="ac-btn" onClick={advance}>Continue to quiz <ArrowRight size={20} /></button>;
    return (
      <>
        {missing.length > 0 && <p className="ac-actionbar__note" role="alert">Answer every question first: {missing.length} left.</p>}
        {error && <p className="ac-actionbar__note" role="alert">{error}. Your answers are saved; try again.</p>}
        <button className="ac-btn ac-btn--go" onClick={submit} disabled={submitting} aria-busy={submitting}>{submitting ? "Marking…" : <>Submit <Check size={20} /></>}</button>
      </>
    );
  })();

  return (
    <div className="ac-page" style={{ paddingBottom: 160 }}>
      <header className="ac-top" data-collapsed={collapsed}>
        <Link href={`/arabic/chapters/${p.chapter.id}`} className="ac-circle" aria-label="Back to the chapter" onClick={() => saver.flush()}><ChevronLeft /></Link>
        <div className="ac-top__title"><b>{lesson.titleEn}</b><small className="ac-ar" lang="ar">{lesson.titleAr}</small></div>
        <button type="button" className="ac-circle" aria-pressed={bookmarked} aria-label={bookmarked ? "Remove bookmark" : "Bookmark this lesson"}
          onClick={async () => { const on = !bookmarked; setBookmarked(on); await api("bookmarks", { kind: "lesson", ref: lesson.id, on }).catch(() => setBookmarked(!on)); }}>
          {bookmarked ? <BookmarkCheck /> : <Bookmark />}
        </button>
      </header>

      {p.stale && !p.locked && (
        <div className="ac-card" role="status" style={{ marginBottom: 14 }}>
          This lesson has been updated since you started it. <button className="ac-link" onClick={restart}>Start it again</button>; your past results are kept.
        </div>
      )}
      {p.passedBefore && <p className="ac-muted" style={{ margin: "0 0 8px" }}>You passed this lesson before. Retaking it will not change your words or reviews.</p>}

      <h1 className="ac-h1 ac-lesson-title" ref={titleRef}>{lesson.titleEn}<span className="ac-ar ac-ar--lg" lang="ar">{lesson.titleAr}</span></h1>

      <div className="ac-card ac-objective">
        <div className="ac-tile__label">Objective</div>
        <p><Rich text={lesson.objective} /></p>
      </div>

      {p.locked ? (
        <div className="ac-empty"><Lock /><h2>This lesson opens after the one before it.</h2><p>Pass the earlier lessons in {p.chapter.titleEn} first, or turn on “Unlock every lesson” in settings.</p>
          <Link className="ac-btn ac-btn--quiet" href={`/arabic/chapters/${p.chapter.id}`}>Back to the chapter</Link></div>
      ) : (
        <>
          <div className="ac-eyebrow">New concepts</div>
          {lesson.concepts.slice(0, Math.min(nConcepts, stageIdx + 1)).map((c, i) => (
            <section key={c.id} id={`stage-concept-${i}`} className="ac-card ac-concept ac-reveal" aria-labelledby={`c-${c.id}`}>
              <h3 id={`c-${c.id}`}><Rich text={c.title} /></h3>
              {c.tree && <Tree tree={c.tree} />}
              {c.parts.filter((x) => x.kind !== "tip").map((part, k) => <Part key={k} part={part} />)}
              {c.parts.filter((x) => x.kind === "tip").map((part, k) => <Part key={`t${k}`} part={part} />)}
            </section>
          ))}

          {stageIdx >= nConcepts && vocab.length > 0 && card && (
            <section id="stage-vocab" className="ac-reveal" aria-label="Vocabulary">
              <div className="ac-eyebrow">Vocabulary</div>
              <div className="ac-counter" aria-live="polite">{Math.min(draft.card, vocab.length - 1) + 1} of {vocab.length}</div>
              <div
                role="button" tabIndex={0} className="ac-flash"
                aria-label={flipped ? `${card.gloss}. Tap to show the Arabic` : `${card.lemma}. Tap to reveal the meaning`}
                onClick={() => { setFlipped((f) => !f); if (!draft.seen.includes(draft.card)) update({ seen: [...draft.seen, draft.card] }); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }}
              >
                <Chips ids={card.chips} stagesDone={stagesDone} ctx={{ teaching: lesson.stages, advanced: p.prefs.advancedChips }} />
                {!flipped ? (
                  <>
                    <div className="ac-flash__ar" lang="ar">{card.lemma}</div>
                    {card.forms.length > 0 && <div className="ac-flash__forms" lang="ar">{card.forms.map((f) => f.ar).join("، ")}</div>}
                    <button type="button" className="ac-speak" disabled={!voice.available} title={voice.label}
                      aria-label={voice.available ? `Hear ${card.lemma} (${voice.label})` : "Audio unavailable on this device"}
                      onClick={(e) => { e.stopPropagation(); voice.speak(card.lemma, card.id); }}><Volume2 /></button>
                  </>
                ) : (
                  <>
                    <div className="ac-flash__en">{card.gloss}</div>
                    {p.prefs.translit && <div className="ac-tr">{card.tr}</div>}
                    {card.senses.length > 0 && <div className="ac-muted">Also: {card.senses.join("; ")}</div>}
                    {card.forms.length > 0 && <div className="ac-muted" style={{ fontSize: 14 }}>{card.forms.map((f) => `${f.gloss ?? f.kind}`).join(" · ")}</div>}
                  </>
                )}
              </div>
              <p className="ac-flash__hint">{flipped ? "tap to flip back" : "tap to reveal"}</p>
              {draft.card > 0 && stageIdx === nConcepts && <button className="ac-link" onClick={() => { setFlipped(false); update({ card: draft.card - 1 }); }}><ArrowLeft size={16} /> Previous card</button>}
            </section>
          )}

          {stageIdx >= readingIdx && (
            <section id="stage-reading" className="ac-reveal" aria-label="Reading">
              <div className="ac-eyebrow">Reading</div>
              <p className="ac-muted" style={{ margin: "-4px 0 12px" }}>{lesson.reading.title ? `${lesson.reading.title}. ` : ""}Read this text. Tap any word to see its meaning.</p>
              <Reader sentences={lesson.reading.sentences} status={status} selected={pick ? { s: pick.s, i: pick.i } : null} onPick={openToken} showEnglish={p.prefs.translation} audioRate={p.prefs.audioRate} />
              <div style={{ marginTop: 12 }}><StatusLegend /></div>
            </section>
          )}

          {stageIdx >= readingIdx + 1 && (
            <section id="stage-quiz" className="ac-reveal" aria-label="Quiz">
              <div className="ac-eyebrow">Quiz</div>
              <p className="ac-muted" style={{ margin: "-4px 0 0", fontSize: 13 }}>Answer every question, then submit. You need {70}% to pass.</p>
              {lesson.quiz.map((q, i) => (
                <QuestionView key={`${draft.attempt}-${q.id}`} q={q} n={i + 1} seed={draft.attempt} answer={draft.answers[q.id]} missing={missing.includes(q.id)}
                  onChange={(a) => { update({ answers: { ...draft.answers, [q.id]: a } }); if (missing.includes(q.id)) setMissing((m) => m.filter((x) => x !== q.id)); }} />
              ))}
            </section>
          )}
          <div ref={bottom} />
        </>
      )}

      {saver.state === "error" && <p className="ac-muted" role="status" style={{ marginTop: 16 }}>Not saved yet. We will keep trying while you continue.</p>}
      <div className="ac-actionbar">{bar && <div>{bar}</div>}</div>

      {pick && (
        <Inspector word={pick.word} stagesDone={stagesDone} teaching={lesson.stages} advanced={p.prefs.advancedChips} showTranslit={p.prefs.translit}
          inVocab={!!(pick.word.itemId && (p.wordStatus[pick.word.itemId] || added[pick.word.itemId]))}
          onVocabChange={(id, on) => setAdded((a) => ({ ...a, [id]: on }))}
          onClose={() => setPick(null)} />
      )}
    </div>
  );
}

function Part({ part }: { part: ConceptPart }) {
  switch (part.kind) {
    case "text": return <div className="ac-prose"><p><Rich text={part.text} /></p></div>;
    case "bullets": return <div className="ac-prose"><ul>{part.items.map((x, i) => <li key={i}><Rich text={x} /></li>)}</ul></div>;
    case "tip": return <div className="ac-tip"><Lightbulb aria-hidden="true" /><Rich text={part.text} /></div>;
    case "examples": return (
      <div className="ac-examples">
        {part.items.map((x, i) => (
          <div key={i} className="ac-example">
            <span className="ac-muted" style={{ fontSize: 14.5 }}>{x.en}</span>
            <span className="ac-ar ac-ar--md" lang="ar">{highlight(x.ar, x.target)}</span>
          </div>
        ))}
      </div>
    );
    case "table": return (
      <div style={{ overflowX: "auto" }}>
        <table className="ac-table">
          <thead><tr>{part.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>{part.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Rich text={c} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  }
}

export { highlight } from "./highlight";
