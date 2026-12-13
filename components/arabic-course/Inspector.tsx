"use client";
/**
 * The word inspector (spec §13): one component for lessons, books and the
 * Qur'an. A bottom sheet on phones, a right-hand drawer on desktop. Shows the
 * meaning in this sentence first, chips the learner has unlocked, the parts of
 * a compound word, and a + that puts the word in their vocabulary.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import Chips from "./Chips";
import { api } from "./hooks";
import type { Segment } from "@/lib/arabic-course/types";

export interface InspectWord {
  surface: string;
  gloss?: string;           // contextual meaning
  tr?: string;
  chips?: string[];
  seg?: Segment[];
  itemId?: string;          // what + adds: a lexeme id or "q:<unit>"
  lemma?: string;
  root?: string | null;
  pattern?: string | null;
  senses?: string[];
  ref?: string;             // e.g. lesson number
  quranCount?: number | null;
  source?: string;          // provenance line
  unknown?: boolean;        // no analysis available
}

export default function Inspector({ word, stagesDone, teaching, advanced, inVocab, onClose, onVocabChange, showTranslit = true }: {
  word: InspectWord;
  stagesDone: Set<string>;
  teaching?: string[];
  advanced?: boolean;
  inVocab: boolean;
  onClose: () => void;
  onVocabChange?: (itemId: string, on: boolean) => void;
  showTranslit?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [dragY, setDragY] = useState(0);
  const start = useRef<number | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    opener.current = document.activeElement;
    sheet.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); (opener.current as HTMLElement | null)?.focus?.(); };
  }, [onClose]);

  // the tick draws the moment you tap; it undoes itself if the save fails
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const saved = optimistic ?? inVocab;
  const toggle = async () => {
    if (!word.itemId || busy) return;
    const next = !saved;
    setOptimistic(next); setBusy(true); setErr(null);
    try {
      const r = await api<{ inVocab: boolean }>("words", { action: next ? "add" : "remove", itemId: word.itemId });
      onVocabChange?.(word.itemId, r.inVocab);
    } catch (e) { setErr((e as Error).message); }
    setOptimistic(null); setBusy(false);
  };

  const openRule = (n: number) => { window.location.href = `/arabic/bank/grammar/rules/r${n}`; };

  return (
    <>
      <div className="ac-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={sheet}
        className="ac-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Word: ${word.surface}`}
        tabIndex={-1}
        style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button,a")) return; start.current = e.clientY; }}
        onPointerMove={(e) => { if (start.current !== null) setDragY(Math.max(-80, e.clientY - start.current)); }}
        onPointerUp={() => { if (dragY > 90) onClose(); else if (dragY < -40) setMore(true); setDragY(0); start.current = null; }}
        onPointerCancel={() => { setDragY(0); start.current = null; }}
      >
        {/* the handle is the way to the details, as on iOS: tap it or pull the sheet up */}
        <button type="button" className="ac-sheet__handle" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-label={more ? "Show less" : "Show more about this word"} />
        {word.itemId && (
          <button type="button" className="ac-sheet__action" data-on={saved} onClick={toggle} aria-busy={busy}
            aria-label={saved ? "In your vocabulary. Remove the word you saved" : "Add to your vocabulary"} title={saved ? "In vocabulary" : "Add to vocabulary"}>
            {/* one drawing: the plus folds away as the tick draws itself in */}
            <svg viewBox="0 0 24 24" className="ac-addtick" aria-hidden="true">
              <path className="ac-addtick__v" d="M12 5.5v13" />
              <path className="ac-addtick__h" d="M5.5 12h13" />
              <path className="ac-addtick__ok" d="M5.5 12.6l4.3 4.3 8.7-9.4" pathLength={1} />
            </svg>
          </button>
        )}
        {!(word.seg && word.seg.length > 1) && <Chips ids={word.chips} stagesDone={stagesDone} ctx={{ teaching, advanced }} onOpen={openRule} />}
        <div className="ac-sheet__word" lang="ar">{word.surface}</div>
        {showTranslit && word.tr && <div className="ac-tr">{word.tr}</div>}
        {word.gloss ? <div className="ac-sheet__gloss">{word.gloss}</div> : <div className="ac-muted">{word.unknown ? "No analysis for this word yet." : "No meaning recorded for this word here."}</div>}
        {word.unknown && !word.gloss && <Link className="ac-link" style={{ marginTop: 8 }} href={`/arabic/dictionary?q=${encodeURIComponent(word.surface.replace(/[\u064B-\u0652\u0670]/g, ""))}`}>Look it up in the dictionary ›</Link>}
        {word.seg && word.seg.length > 1 && (
          <div className="ac-segs" aria-label="Parts of the word">
            {word.seg.map((s, i) => (
              <div key={i} style={{ display: "contents" }}>
                {i > 0 && <span className="ac-seg__plus" aria-hidden="true">+</span>}
                <div className="ac-seg" title={s.gloss || undefined}>
                  <div className="ac-seg__ar" lang="ar">{s.t}</div>
                  <Chips ids={s.chips} stagesDone={stagesDone} ctx={{ teaching, advanced }} />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="ac-sheet__meta">
          {word.itemId && <span className="ac-muted ac-saved-note" data-shown={saved} aria-hidden={!saved} style={{ fontSize: 13 }}>In your vocabulary</span>}
        </div>
        {err && <p className="ac-error" role="alert" style={{ marginTop: 10 }}>{err}</p>}
        {(word.lemma || word.root || word.senses?.length || word.quranCount) && (
          <>
            {more && (
              <dl className="ac-sheet__more">
                {word.lemma && word.lemma !== word.surface && (<><dt>Dictionary form</dt><dd className="ac-ar ac-ar--md" style={{ textAlign: "left" }}>{word.lemma}</dd></>)}
                {word.senses?.length ? (<><dt>Also means</dt><dd>{word.senses.join("; ")}</dd></>) : null}
                {word.root && (<><dt>Root</dt><dd><Link className="ac-link" href={`/arabic/dictionary/roots/${encodeURIComponent(word.root)}`}><span className="ac-ar ac-ar--md" style={{ letterSpacing: ".3em" }}>{[...word.root].join(" ")}</span> Word family ›</Link></dd></>)}
                {word.pattern && (<><dt>Pattern</dt><dd className="ac-ar ac-ar--md" style={{ textAlign: "left" }}>{word.pattern}</dd></>)}
                {word.quranCount ? (<><dt>In the Qurʾān</dt><dd>{word.quranCount.toLocaleString()} times (this dictionary form)</dd></>) : null}
                {word.source && (<><dt>Source</dt><dd className="ac-muted">{word.source}</dd></>)}
              </dl>
            )}
          </>
        )}
      </div>
    </>
  );
}
