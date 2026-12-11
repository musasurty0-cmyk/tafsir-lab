"use client";
/**
 * Reading lines with tappable words (spec §9 Reading, §12 Chapter reader).
 * Each word is a button that opens the shared inspector; punctuation is not.
 * The underline shows the learner's review status for that word, so the same
 * text reads differently as their vocabulary grows. Text is shown exactly as
 * authored; the tokens join back to it.
 */
import { Fragment, useState } from "react";
import { Play, Pause } from "lucide-react";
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
}

export default function Reader({ sentences, status, selected, onPick, showEnglish, audioRate = 1 }: ReaderProps) {
  const voice = useArabicVoice(audioRate);
  const [en, setEn] = useState(!!showEnglish);
  return (
    <>
    <div className="ar-reading-tools">
      <span className="ar-muted" style={{ fontSize: 13 }}>{voice.available ? "▸ plays a device voice (synthesised)" : "Audio needs an Arabic voice on this device"}</span>
      <button type="button" role="switch" aria-checked={en} className="ar-switch" onClick={() => setEn((v) => !v)}><i aria-hidden="true" />English</button>
    </div>
    <div className="ar-reading" role="list">
      {sentences.map((s) => (
        <div key={s.id} className="ar-line" role="listitem">
          <button
            type="button"
            className="ar-line__play"
            onClick={() => voice.speak(s.ar, s.id)}
            disabled={!voice.available}
            aria-label={voice.available ? `Play this sentence (${voice.label})` : "Audio unavailable: no Arabic voice on this device"}
            title={voice.label}
          >
            {voice.speaking === s.id ? <Pause /> : <Play />}
          </button>
          <div>
            {s.speaker && <span className="ar-line__speaker">{s.speaker}</span>}
            <p className="ar-line__text" lang="ar" dir="rtl" style={{ margin: 0 }}>
              {s.tokens.map((t) => (
                <Fragment key={t.i}>
                  {t.p ? t.t : (
                    <span
                      role="button"
                      tabIndex={0}
                      className="ar-tok"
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
            {en && <p className="ar-line__en" style={{ margin: "4px 0 0" }}>{s.en}</p>}
          </div>
        </div>
      ))}
    </div>
    </>
  );
}

export function StatusLegend() {
  return (
    <div className="ar-legend" aria-label="Underline colours">
      <span className="ar-status-needs_practice"><i />Needs practice</span>
      <span className="ar-status-learning"><i />Learning</span>
      <span className="ar-status-mastered"><i />Mastered</span>
    </div>
  );
}
