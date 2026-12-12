"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { api } from "./hooks";

/** First use: where to start, and the daily target. Nothing is studied until a lesson is opened. */
export default function Onboarding({ name, hasAlphabet }: { name: string; hasAlphabet: boolean }) {
  const router = useRouter();
  const [level, setLevel] = useState<1 | 2>(2);
  const [goal, setGoal] = useState(45);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setErr(null);
    try {
      await api("settings", { startLevel: level, dailyGoal: goal, onboard: true, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }, "PUT");
      router.refresh();
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return (
    <div className="ac-page">
      <h1 className="ac-h1" style={{ marginTop: 30 }}>Marhaban, {name}.</h1>
      <p className="ac-sub">A year of Arabic, a little every day: words in context, the grammar behind them, and the Qurʾān as you go.</p>
      <div className="ac-eyebrow">Where to start</div>
      <div className="ac-stack" role="radiogroup" aria-label="Where to start">
        <button type="button" role="radio" aria-checked={level === 2} className="ac-opt" onClick={() => setLevel(2)}>
          <span><b>I can already read Arabic script</b><br /><span className="ac-muted">Start at Level 2, Chapter 1, Lesson 1. The alphabet lessons stay open if you want them.</span></span>
        </button>
        <button type="button" role="radio" aria-checked={level === 1} className="ac-opt" onClick={() => setLevel(1)} disabled={!hasAlphabet}>
          <span><b>Start with the alphabet</b><br /><span className="ac-muted">{hasAlphabet ? "Letters, joining and vowels first, then Level 2." : "The alphabet lessons are not published yet."}</span></span>
        </button>
      </div>
      <div className="ac-eyebrow">Daily target</div>
      <div className="ac-row" style={{ flexWrap: "wrap", gap: 8 }} role="radiogroup" aria-label="Minutes a day">
        {[15, 30, 45, 60].map((m) => (
          <button key={m} type="button" role="radio" aria-checked={goal === m} className="ac-opt" style={{ width: "auto", minHeight: 48, marginBottom: 0 }} onClick={() => setGoal(m)}>{m} min</button>
        ))}
      </div>
      <p className="ac-muted" style={{ fontSize: 14 }}>The roadmap suggests 45 minutes: a lesson, a dialogue read aloud, your reviews, and yesterday&rsquo;s text again. You can change this in settings.</p>
      {err && <p className="ac-error" role="alert">{err}</p>}
      <button className="ac-btn ac-btn--block" style={{ marginTop: 18 }} onClick={go} disabled={busy}>Begin <ArrowRight size={20} /></button>
    </div>
  );
}
