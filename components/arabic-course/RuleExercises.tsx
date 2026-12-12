"use client";
/**
 * A rule's exercises (spec §11, screen 34). Same question engine as lessons;
 * "Check answers" grades on the server and shows each correction. Practice
 * never completes a lesson stage; it only records the rule's practice score.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Check, RotateCcw } from "lucide-react";
import type { Question } from "@/lib/arabic-course/types";
import { unanswered, type Answer, type QuestionResult } from "@/lib/arabic-course/grade";
import QuestionView from "./Questions";
import { api } from "./hooks";

export default function RuleExercises({ ruleId, questions }: { ruleId: string; questions: Question[] }) {
  // the shuffle seed must match between server and browser renders; the submission key is made in the browser
  const [attempt, setAttempt] = useState(`${ruleId}:1`);
  const idem = useRef<string>("");
  useEffect(() => { idem.current = crypto.randomUUID(); }, [attempt]);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [results, setResults] = useState<Record<string, QuestionResult> | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [only, setOnly] = useState<Set<string> | null>(null);
  const sec = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = sec.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: "0px 0px -40% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const shown = useMemo(() => questions.filter((q) => !only || only.has(q.id)), [questions, only]);
  const check = async () => {
    const miss = unanswered(shown, answers);
    setMissing(miss);
    if (miss.length) { document.getElementById(`q-${miss[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setBusy(true); setErr(null);
    try {
      const r = await api<{ score: number; results: QuestionResult[] }>(`rules/${ruleId}/submit`, { answers, idemKey: `rule:${ruleId}:${idem.current || crypto.randomUUID()}` });
      const by = Object.fromEntries(r.results.map((x) => [x.id, x]));
      setResults(by); setScore(r.score);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const retry = (wrongOnly: boolean) => {
    const wrong = results ? new Set(Object.values(results).filter((x) => !x.correct).map((x) => x.id)) : null;
    setOnly(wrongOnly && wrong?.size ? wrong : null);
    setAnswers((a) => wrongOnly && wrong ? Object.fromEntries(Object.entries(a).filter(([k]) => !wrong.has(k))) : {});
    setResults(null); setScore(null); setAttempt((a) => `${ruleId}:${Number(a.split(":")[1]) + 1}`); setMissing([]);
  };
  return (
    <section ref={sec} id="exercises" aria-label="Exercises" style={{ scrollMarginTop: 80 }}>
      <div className="ac-eyebrow">Exercises</div>
      <p className="ac-muted" style={{ margin: "-4px 0 0" }}>Answer every question, then check your answers.</p>
      {shown.map((q, i) => (
        <QuestionView key={`${attempt}-${q.id}`} q={q} n={i + 1} seed={attempt} answer={answers[q.id]} missing={missing.includes(q.id)}
          result={results?.[q.id]} locked={!!results} onChange={(a) => { setAnswers((x) => ({ ...x, [q.id]: a })); setMissing((m) => m.filter((y) => y !== q.id)); }} />
      ))}
      {err && <p className="ac-error" role="alert" style={{ marginTop: 14 }}>{err}</p>}
      {score !== null ? (
        <div className="ac-card" style={{ marginTop: 18 }} role="status">
          <b style={{ fontSize: 18 }}>{Math.round(score)}%</b> <span className="ac-muted">{score >= 80 ? "Well done: that counts towards mastering this rule." : "80% or more counts towards mastering this rule."}</span>
          <div className="ac-row" style={{ marginTop: 12, flexWrap: "wrap" }}>
            {Object.values(results ?? {}).some((x) => !x.correct) && <button className="ac-btn ac-btn--sm" onClick={() => retry(true)}><RotateCcw size={16} /> Retry the wrong ones</button>}
            <button className="ac-btn ac-btn--quiet ac-btn--sm" onClick={() => retry(false)}>Start again</button>
            <a className="ac-link" href="#top">Back to the rule</a>
          </div>
        </div>
      ) : !inView ? (
        <div className="ac-actionbar"><div>
          <button className="ac-btn" onClick={() => sec.current?.scrollIntoView({ behavior: "smooth" })}>Exercises <ArrowDown size={20} /></button>
        </div></div>
      ) : (
        <div className="ac-actionbar"><div>
          {missing.length > 0 && <p className="ac-actionbar__note" role="alert">Answer every question first: {missing.length} left.</p>}
          <button className="ac-btn ac-btn--go" onClick={check} disabled={busy}>{busy ? "Checking…" : <>Check answers <Check size={20} /></>}</button>
        </div></div>
      )}
    </section>
  );
}
