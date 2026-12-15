"use client";
/**
 * Reading lines with tappable words (spec §9 Reading, §12 Chapter reader).
 * Each word is a button that opens the shared inspector; punctuation is not.
 * The underline shows the learner's review status for that word, so the same
 * text reads differently as their vocabulary grows. Text is shown exactly as
 * authored; the tokens join back to it.
 */
import { Fragment, useState } from "react";
import { Play, Pause, MessagesSquare, AlignLeft } from "lucide-react";
import type { Sentence, Token } from "@/lib/arabic-course/types";
import type { WordStatus } from "@/lib/arabic-course/fsrs";
import { useArabicVoice } from "./hooks";

export interface ReaderProps {
  sentences: Sentence[];
  status: Record<string, WordStatus>;   // by lexeme id; absent = not in vocabulary (plain)
  selected: { s: string; i: number } | null;
  onPick: (sentence: Sentence, token: Token) => void;
  showEnglish?: boolean;
  audioRate?: number;
  /** the reference's two reading layouts: chat bubbles by speaker, or a titled description */
  kind?: "conversation" | "description";
  titleAr?: string;
}

export default function Reader({ sentences, status, selected, onPick, showEnglish, audioRate = 1, kind, titleAr }: ReaderProps) {
  const voice = useArabicVoice(audioRate);
  const [en, setEn] = useState(!!showEnglish);
  // bubbles: the first speaker on the right (where Arabic starts), and the side flips when the speaker changes
  const sides: ("r" | "l")[] = [];
  if (kind === "conversation") sentences.forEach((s, k) => { sides.push(k === 0 ? "r" : s.speaker === sentences[k - 1].speaker ? sides[k - 1] : sides[k - 1] === "r" ? "l" : "r"); });
  return (
    <>
    <div className="ac-reading-tools">
      <span />
      <button type="button" role="switch" aria-checked={en} className="ac-switch" onClick={() => setEn((v) => !v)}><i aria-hidden="true" />English</button>
    </div>
    <div className="ac-reading" role="list" data-kind={kind}>
      {kind && (
        <div className="ac-reading__head">
          <span className="ac-tile__label">{kind === "conversation" ? <MessagesSquare size={13} aria-hidden="true" /> : <AlignLeft size={13} aria-hidden="true" />} {kind === "conversation" ? "Conversation" : "Description"}</span>
          {titleAr && <div className="ac-reading__title" lang="ar">{titleAr}</div>}
        </div>
      )}
      {sentences.map((s, k) => (
        <div key={s.id} className="ac-line" role="listitem" data-side={kind === "conversation" ? sides[k] : undefined}>
          <button
            type="button"
            className="ac-line__play"
            onClick={() => voice.speak(s.ar, s.id)}
            disabled={!voice.available}
            aria-label={voice.available ? `Play this sentence (${voice.label})` : "Audio unavailable: no Arabic voice on this device"}
            title={voice.label}
          >
            {voice.speaking === s.id ? <Pause /> : <Play />}
          </button>
          <div>
            {s.speaker && <span className="ac-line__speaker">{s.speaker}</span>}
            <p className="ac-line__text" lang="ar" dir="rtl" style={{ margin: 0 }}>
              {s.tokens.map((t) => (
                <Fragment key={t.i}>
                  {t.p ? t.t : (
                    <span
                      role="button"
                      tabIndex={0}
                      className="ac-tok"
                      data-st={t.lex ? status[t.lex] : undefined}
                      aria-pressed={selected?.s === s.id && selected.i === t.i}
                      aria-label={`${t.t}${t.gloss ? `: ${t.gloss}` : ""}`}
                      onClick={() => onPick(s, t)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(s, t); } }}
                    >{t.t}</span>
                  )}
                  {t.sp}
                </Fragment>
              ))}
            </p>
            {en && <p className="ac-line__en" style={{ margin: "4px 0 0" }}>{s.en}</p>}
          </div>
        </div>
      ))}
    </div>
    </>
  );
}

export function StatusLegend() {
  return (
    <div className="ac-legend" aria-label="Underline colours">
      <span className="ac-status-needs_practice"><i />Needs practice</span>
      <span className="ac-status-learning"><i />Learning</span>
      <span className="ac-status-mastered"><i />Mastered</span>
    </div>
  );
}
