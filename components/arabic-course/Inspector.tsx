"use client";
/**
 * The word inspector (spec §13): one component for lessons, books and the
 * Qur'an. A bottom sheet on phones, a right-hand drawer on desktop. Shows the
 * meaning in this sentence first, chips the learner has unlocked, the parts of
 * a compound word, and a + that puts the word in their vocabulary.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Plus, X, ChevronDown } from "lucide-react";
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

  const toggle = async () => {
    if (!word.itemId) return;
    setBusy(true); setErr(null);
    try {
      const r = await api<{ inVocab: boolean }>("words", { action: inVocab ? "remove" : "add", itemId: word.itemId });
      onVocabChange?.(word.itemId, r.inVocab);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  const openRule = (n: number) => { window.location.href = `/arabic/bank/grammar/rules/r${n}`; };

  return (
    <>
      <div className="ar-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={sheet}
        className="ar-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Word: ${word.surface}`}
        tabIndex={-1}
        style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button,a")) return; start.current = e.clientY; }}
        onPointerMove={(e) => { if (start.current !== null) setDragY(Math.max(0, e.clientY - start.current)); }}
        onPointerUp={() => { if (dragY > 90) onClose(); setDragY(0); start.current = null; }}
        onPointerCancel={() => { setDragY(0); start.current = null; }}
      >
        <div className="ar-sheet__handle" aria-hidden="true" />
        <button type="button" className="ar-sheet__close" onClick={onClose} aria-label="Close"><X /></button>
        {word.itemId && (
          <button type="button" className="ar-sheet__action" data-on={inVocab} onClick={toggle} disabled={busy}
            aria-label={inVocab ? "In your vocabulary. Remove the word you saved" : "Add to your vocabulary"} title={inVocab ? "In vocabulary" : "Add to vocabulary"}>
            {inVocab ? <Check /> : <Plus />}
          </button>
        )}
        <Chips ids={word.chips} stagesDone={stagesDone} ctx={{ teaching, advanced }} onOpen={openRule} />
        <div className="ar-sheet__word" lang="ar">{word.surface}</div>
        {showTranslit && word.tr && <div className="ar-tr">{word.tr}</div>}
        {word.gloss ? <div className="ar-sheet__gloss">{word.gloss}</div> : <div className="ar-muted">{word.unknown ? "No analysis for this word yet." : "No meaning recorded for this word here."}</div>}
        {word.unknown && !word.gloss && <Link className="ar-link" style={{ marginTop: 8 }} href={`/arabic/dictionary?q=${encodeURIComponent(word.surface.replace(/[\u064B-\u0652\u0670]/g, ""))}`}>Look it up in the dictionary ›</Link>}
        {word.seg && word.seg.length > 1 && (
          <div className="ar-segs" aria-label="Parts of the word">
            {word.seg.map((s, i) => (
              <div key={i} style={{ display: "contents" }}>
                {i > 0 && <span className="ar-seg__plus" aria-hidden="true">+</span>}
                <div className="ar-seg">
                  <div className="ar-seg__ar" lang="ar">{s.t}</div>
                  {s.gloss && <div className="ar-muted" style={{ fontSize: 13 }}>{s.gloss}</div>}
                  <Chips ids={s.chips} stagesDone={stagesDone} ctx={{ teaching, advanced }} />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="ar-sheet__meta">
          {word.ref && <span className="ar-sheet__ref" title="Lesson">{word.ref}</span>}
          {inVocab && word.itemId && <span className="ar-muted" style={{ fontSize: 13 }}>In your vocabulary</span>}
        </div>
        {err && <p className="ar-error" role="alert" style={{ marginTop: 10 }}>{err}</p>}
        {(word.lemma || word.root || word.senses?.length || word.quranCount) && (
          <>
            <button type="button" className="ar-link" style={{ marginTop: 10 }} onClick={() => setMore((m) => !m)} aria-expanded={more}>
              More <ChevronDown size={16} style={{ transform: more ? "rotate(180deg)" : undefined }} />
            </button>
            {more && (
              <dl className="ar-sheet__more">
                {word.lemma && word.lemma !== word.surface && (<><dt>Dictionary form</dt><dd className="ar-ar ar-ar--md" style={{ textAlign: "left" }}>{word.lemma}</dd></>)}
                {word.senses?.length ? (<><dt>Also means</dt><dd>{word.senses.join("; ")}</dd></>) : null}
                {word.root && (<><dt>Root</dt><dd><Link className="ar-link" href={`/arabic/dictionary/roots/${encodeURIComponent(word.root)}`}><span className="ar-ar ar-ar--md" style={{ letterSpacing: ".3em" }}>{[...word.root].join(" ")}</span> Word family ›</Link></dd></>)}
                {word.pattern && (<><dt>Pattern</dt><dd className="ar-ar ar-ar--md" style={{ textAlign: "left" }}>{word.pattern}</dd></>)}
                {word.quranCount ? (<><dt>In the Qurʾān</dt><dd>{word.quranCount.toLocaleString()} times (this dictionary form)</dd></>) : null}
                {word.source && (<><dt>Source</dt><dd className="ar-muted">{word.source}</dd></>)}
              </dl>
            )}
          </>
        )}
      </div>
    </>
  );
}
