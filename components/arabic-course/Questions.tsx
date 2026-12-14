"use client";
/**
 * The question renderer (spec §9 Quiz engine), shared by lesson quizzes and
 * rule exercises. Answers are always stored against the question's canonical
 * order; the on-screen order comes from a seed fixed when the attempt began,
 * so a re-render never reshuffles.
 */
import { useMemo, useRef, useState } from "react";
import { RotateCcw, Keyboard, Check, X } from "lucide-react";
import type { Question } from "@/lib/arabic-course/types";
import { stableOrder, type Answer, type QuestionResult } from "@/lib/arabic-course/grade";
import { tokenize } from "@/lib/arabic-course/arabic";
import Rich from "./Rich";

interface Props {
  q: Question;
  n: number;
  seed: string;
  answer: Answer;
  onChange: (a: Answer) => void;
  result?: QuestionResult;
  missing?: boolean;
  locked?: boolean;
}

export default function QuestionView(p: Props) {
  const title: Record<Question["type"], string> = {
    choice: "", blanks: "Complete the sentence.", build: "Build the sentence.", match: "Match the words.", type: "Type the sentence.", tokens: "",
  };
  const prompt = "prompt" in p.q && p.q.prompt ? p.q.prompt : title[p.q.type];
  return (
    <section className="ac-q" id={`q-${p.q.id}`} data-missing={p.missing ? "true" : undefined} aria-labelledby={`qt-${p.q.id}`}>
      <h3 className="ac-q__title" id={`qt-${p.q.id}`}>{p.n}. <Rich text={prompt} /></h3>
      {"en" in p.q && p.q.en && <p className="ac-q__en">{p.q.en}</p>}
      {p.q.type === "choice" && <Choice {...p} q={p.q} />}
      {p.q.type === "blanks" && <Blanks {...p} q={p.q} />}
      {p.q.type === "build" && <Build {...p} q={p.q} />}
      {p.q.type === "match" && <Match {...p} q={p.q} />}
      {p.q.type === "type" && <Typed {...p} q={p.q} />}
      {p.q.type === "tokens" && <Tokens {...p} q={p.q} />}
      {p.result && <Feedback r={p.result} />}
    </section>
  );
}

function Feedback({ r }: { r: QuestionResult }) {
  if (r.correct) return <div className="ac-correct" role="status"><i aria-hidden="true"><Check size={11} strokeWidth={3.4} /></i>Correct</div>;
  return (
    <div className={`ac-feedback ${r.correct ? "ac-feedback--right" : "ac-feedback--wrong"}`} role="status">
      <b>{r.correct ? "Correct" : r.earned > 0 ? `Partly right (${Math.round((100 * r.earned) / r.possible)}%)` : "Not quite"}</b>
      {!r.correct && <div>You gave: <span lang="ar" dir="auto">{r.given || "nothing"}</span></div>}
      {!r.correct && <div>Expected: <span lang="ar" dir="auto">{r.expected}</span></div>}
      {r.explain && <div style={{ marginTop: 4 }}><Rich text={r.explain} /></div>}
    </div>
  );
}

function Choice({ q, seed, answer, onChange, result, locked }: Props & { q: Extract<Question, { type: "choice" }> }) {
  const order = useMemo(() => stableOrder(q.options.length, `${seed}:${q.id}`), [q, seed]);
  return (
    <div role="radiogroup" aria-labelledby={`qt-${q.id}`}>
      {order.map((i) => {
        const checked = answer === i;
        const res = result ? (i === q.answer ? "right" : checked ? "wrong" : undefined) : undefined;
        return (
          <button key={i} type="button" role="radio" aria-checked={checked} className="ac-opt" data-result={res} disabled={locked}
            onClick={() => onChange(i)}>
            <span style={{ flex: 1 }}><Rich text={q.options[i]} /></span>
            {res === "right" && checked && <i className="ac-opt__mark" aria-hidden="true"><Check size={13} strokeWidth={3.4} /></i>}
            {res === "wrong" && <i className="ac-opt__mark ac-opt__mark--wrong" aria-hidden="true"><X size={13} strokeWidth={3.4} /></i>}
          </button>
        );
      })}
    </div>
  );
}

function Blanks({ q, seed, answer, onChange, locked, result }: Props & { q: Extract<Question, { type: "blanks" }> }) {
  const filled: string[] = Array.isArray(answer) ? (answer as string[]) : [];
  const chipOrder = useMemo(() => stableOrder(q.chips.length, `${seed}:${q.id}`), [q, seed]);
  const parts = q.text.split("___");
  const usedCount = (c: string) => filled.filter((f) => f === c).length;
  const avail = (c: string) => q.chips.filter((x) => x === c).length - usedCount(c) > 0;
  const put = (c: string) => {
    const next = [...filled];
    const i = q.blanks.findIndex((_, k) => !next[k]);
    if (i < 0) return;
    next[i] = c;
    onChange(next);
  };
  const clear = (k: number) => { const next = [...filled]; next[k] = ""; onChange(next); };
  return (
    <>
      <div className="ac-sentence" lang="ar">
        {parts.map((t, k) => (
          <span key={k} style={{ display: "contents" }}>
            {t.trim() && <span>{t.trim()}</span>}
            {k < parts.length - 1 && (
              <button type="button" className="ac-slot" data-filled={!!filled[k]} disabled={locked}
                data-result={result ? (result.parts?.[k] ? "right" : "wrong") : undefined}
                aria-label={filled[k] ? `Blank ${k + 1}: ${filled[k]}. Tap to clear` : `Blank ${k + 1}, empty`}
                onClick={() => filled[k] && clear(k)}>{filled[k] || ""}</button>
            )}
          </span>
        ))}
      </div>
      <div className="ac-wordbank" aria-label="Words to choose from">
        {chipOrder.map((i) => {
          const c = q.chips[i];
          return <button key={i} type="button" className="ac-wchip" lang="ar" disabled={locked || !avail(c)} onClick={() => put(c)}>{c}</button>;
        })}
      </div>
    </>
  );
}

function Build({ q, seed, answer, onChange, locked, result }: Props & { q: Extract<Question, { type: "build" }> }) {
  const all = useMemo(() => [...q.words, ...(q.extra ?? [])], [q]);
  const order = useMemo(() => stableOrder(all.length, `${seed}:${q.id}`), [all, seed, q.id]);
  // built: indexes into `all`, kept locally so identical words stay distinct; the answer is their text in order
  const [built, setBuilt] = useState<number[]>(() => {
    const given = Array.isArray(answer) ? (answer as string[]) : [];
    const used = new Set<number>();
    return given.map((w) => { const i = all.findIndex((x, k) => x === w && !used.has(k)); used.add(i); return i; }).filter((i) => i >= 0);
  });
  const set = (b: number[]) => { setBuilt(b); onChange(b.map((i) => all[i])); };
  return (
    <>
      <div className="ac-buildbox" aria-label="Your sentence" data-result={result ? (result.correct ? "right" : "wrong") : undefined}>
        {built.length === 0 && <span className="ac-buildbox__ph">Tap the words in order</span>}
        {built.map((i, k) => (
          <button key={`${i}-${k}`} type="button" className="ac-wchip" lang="ar" disabled={locked} aria-label={`${all[i]}, word ${k + 1}. Tap to remove`}
            onClick={() => set(built.filter((_, j) => j !== k))}>{all[i]}</button>
        ))}
      </div>
      <div className="ac-wordbank">
        {order.map((i) => <button key={i} type="button" className="ac-wchip" lang="ar" disabled={locked || built.includes(i)} onClick={() => set([...built, i])}>{all[i]}</button>)}
        {built.length > 0 && !locked && <button type="button" className="ac-btn ac-btn--quiet ac-btn--sm" onClick={() => set([])}><RotateCcw size={16} /> Reset</button>}
      </div>
    </>
  );
}

function Match({ q, seed, answer, onChange, locked, result }: Props & { q: Extract<Question, { type: "match" }> }) {
  const left = useMemo(() => stableOrder(q.pairs.length, `${seed}:${q.id}:l`), [q, seed]);
  const right = useMemo(() => stableOrder(q.pairs.length, `${seed}:${q.id}:r`), [q, seed]);
  const pairs: number[] = Array.isArray(answer) && (answer as number[]).length === q.pairs.length ? (answer as number[]) : q.pairs.map(() => -1);
  const [sel, setSel] = useState<{ side: "l" | "r"; i: number } | null>(null);
  // the colour of a pair is the order it was made in, so it means "linked", not "right"
  const pairOrder = useRef<number[]>([]);
  const colour = (l: number) => { const k = pairOrder.current.indexOf(l); return k >= 0 ? String(k % 6) : undefined; };
  const link = (l: number, r: number) => {
    const next = pairs.map((x) => (x === r ? -1 : x));
    next[l] = r;
    pairOrder.current = [...pairOrder.current.filter((x) => x !== l && next[x] >= 0), l];
    onChange(next);
    setSel(null);
  };
  const unlinkL = (l: number) => { const next = [...pairs]; next[l] = -1; pairOrder.current = pairOrder.current.filter((x) => x !== l); onChange(next); };
  const tapL = (l: number) => {
    if (locked) return;
    if (pairs[l] >= 0) { unlinkL(l); return; }
    if (sel?.side === "r") link(l, sel.i); else setSel(sel?.side === "l" && sel.i === l ? null : { side: "l", i: l });
  };
  const tapR = (r: number) => {
    if (locked) return;
    const owner = pairs.indexOf(r);
    if (owner >= 0) { unlinkL(owner); return; }
    if (sel?.side === "l") link(sel.i, r); else setSel(sel?.side === "r" && sel.i === r ? null : { side: "r", i: r });
  };
  return (
    <div className="ac-match">
      <div className="ac-match__col" role="group" aria-label="Arabic">
        {left.map((l) => (
          <button key={l} type="button" className="ac-mitem ac-mitem--ar" lang="ar" data-pair={pairs[l] >= 0 ? colour(l) : undefined}
            data-result={result ? (result.parts?.[l] ? "right" : "wrong") : undefined}
            aria-pressed={sel?.side === "l" && sel.i === l} aria-label={`${q.pairs[l][0]}${pairs[l] >= 0 ? `, matched with ${q.pairs[pairs[l]][1]}` : ""}`}
            onClick={() => tapL(l)}>{q.pairs[l][0]}</button>
        ))}
      </div>
      <div className="ac-match__col" role="group" aria-label="English">
        {right.map((r) => {
          const owner = pairs.indexOf(r);
          return (
            <button key={r} type="button" className="ac-mitem" data-pair={owner >= 0 ? colour(owner) : undefined}
              data-result={result ? (owner >= 0 && result.parts?.[owner] ? "right" : "wrong") : undefined}
              aria-pressed={sel?.side === "r" && sel.i === r} aria-label={`${q.pairs[r][1]}${owner >= 0 ? `, matched with ${q.pairs[owner][0]}` : ""}`}
              onClick={() => tapR(r)}>{q.pairs[r][1]}</button>
          );
        })}
      </div>
    </div>
  );
}

const KBD_ROWS = [
  ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج"],
  ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ة"],
  ["ء", "ظ", "ط", "ذ", "د", "ز", "ر", "و", "ى"],
  ["أ", "إ", "آ", "ؤ", "ئ"],
];
const MARKS = ["َ", "ُ", "ِ", "ْ", "ّ", "ً", "ٌ", "ٍ"];

export function ArabicKeyboard({ onKey }: { onKey: (k: string | "back") => void }) {
  return (
    <div className="ac-kbd" role="group" aria-label="Arabic keyboard">
      <div className="ac-kbd__row">{MARKS.map((m) => <button key={m} type="button" aria-label={`mark ${m}`} onClick={() => onKey(m)}>{"◌" + m}</button>)}</div>
      {KBD_ROWS.map((r, i) => <div key={i} className="ac-kbd__row">{r.map((k) => <button key={k} type="button" onClick={() => onKey(k)}>{k}</button>)}</div>)}
      <div className="ac-kbd__row">
        <button type="button" className="ac-kbd__wide" onClick={() => onKey(" ")}>space</button>
        <button type="button" className="ac-kbd__wide" style={{ maxWidth: 90 }} aria-label="Delete" onClick={() => onKey("back")}>⌫</button>
      </div>
    </div>
  );
}

function Typed({ q, answer, onChange, locked }: Props & { q: Extract<Question, { type: "type" }> }) {
  const [kbd, setKbd] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const val = typeof answer === "string" ? answer : "";
  const key = (k: string | "back") => {
    const el = ta.current;
    const s = el?.selectionStart ?? val.length, e = el?.selectionEnd ?? val.length;
    let next: string, pos: number;
    if (k === "back") { const from = s === e ? Math.max(0, s - 1) : s; next = val.slice(0, from) + val.slice(e); pos = from; }
    else { next = val.slice(0, s) + k + val.slice(e); pos = s + k.length; }
    onChange(next);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(pos, pos); });
  };
  return (
    <>
      <textarea ref={ta} className="ac-type" dir="rtl" lang="ar" rows={2} value={val} disabled={locked} placeholder="Type the sentence in Arabic"
        autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label={`Type in Arabic: ${q.en}`}
        onChange={(e) => onChange(e.target.value)} />
      <div className="ac-row" style={{ justifyContent: "space-between", marginTop: 6 }}>
        <span className="ac-muted" style={{ fontSize: 13 }}>{q.marks ? "Vowel marks count in this one." : "Vowel marks are optional here."}</span>
        {!locked && <button type="button" className="ac-link" aria-expanded={kbd} onClick={() => setKbd((k) => !k)}><Keyboard size={16} /> {kbd ? "Hide keyboard" : "Arabic keyboard"}</button>}
      </div>
      {kbd && !locked && <ArabicKeyboard onKey={key} />}
    </>
  );
}

function Tokens({ q, answer, onChange, locked }: Props & { q: Extract<Question, { type: "tokens" }> }) {
  const words = tokenize(q.sentence).filter((t) => !t.p);
  const sel: number[] = Array.isArray(answer) ? (answer as number[]) : [];
  return (
    <div className="ac-toktap" lang="ar">
      {words.map((w, i) => (
        <button key={i} type="button" aria-pressed={sel.includes(i)} disabled={locked}
          onClick={() => onChange(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i])}>{w.t}</button>
      ))}
    </div>
  );
}
