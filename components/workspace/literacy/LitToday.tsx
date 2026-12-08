"use client";

/**
 * Today: three questions and nothing else. What do I study next? What do I
 * need to revise? Am I making progress? Everything else is a tap away in the
 * other four places.
 */

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import { askCapture, litHref } from "./LitShell";
import Saw from "./Saw";
import { useUnit, progressLabel, nextUnit, type LitResource } from "./useUnit";
import { formatMinutes } from "@/lib/literacy/time";

interface Props {
  workspaceId: string;
  greeting: string;
  week: number | null;
  startDate: string | null;
  project: string | null;
  hasPlan: boolean;
  current: LitResource | null;
  minutes: number;
  weeklyMinutes: number;
  adhkar: "morning" | "evening";
  canEdit: boolean;
  reviewDue: number;
  nextSurah: { n: number; name: string; started: boolean } | null;
  reading: { book: string; title: string; next: number; weekRead: number } | null;
  surahsDone: number;
  adhkarDay: { morning: boolean; evening: boolean };
}

function startsOn(d: string) {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

export default function LitToday(p: Props) {
  const [current, setCurrent] = useState(p.current);
  const [justDone, setJustDone] = useState<number | null>(null);
  const { mark, busy, error } = useUnit(p.workspaceId, (r) => {
    setJustDone(r.done > (current?.done ?? 0) ? r.done : null);
    setCurrent(r);
  });

  const pct = p.weeklyMinutes ? Math.min(1, p.minutes / p.weeklyMinutes) : 0;

  /* Ticked once a day, morning or evening, in the plan's time zone. */
  const [adhkarDay, setAdhkarDay] = useState(p.adhkarDay);
  const [saying, setSaying] = useState(false);
  const said = adhkarDay[p.adhkar];
  async function tick() {
    setSaying(true);
    try {
      const res = await fetch(`/api/workspaces/${p.workspaceId}/literacy/adhkar`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ time: p.adhkar, done: !said }),
      });
      if (res.ok) setAdhkarDay(await res.json());
    } finally { setSaying(false); }
  }

  return (
    <div className="lit-today">
      <h1 className="lit-h1">{p.greeting}.</h1>
      <p className="lit-lede">
        {p.week && p.project ? (<>Week {p.week} · <Saw text={p.project} /></>)
          : p.week ? (<>Week {p.week}</>)
          : p.startDate ? (<>Your plan starts on {startsOn(p.startDate)}.</>)
          : (<><Link href={litHref(p.workspaceId, "plan")} className="lit-more">Set up your plan <ArrowRight size={14} aria-hidden /></Link></>)}
      </p>

      {current ? (
        <section className="lit-continue" aria-label="Continue studying">
          <p className="lit-k">Continue</p>
          <p className="lit-continue-t">{current.title}</p>
          <p className="lit-continue-m">{progressLabel(current)}</p>
          <div className="lit-row">
            {p.canEdit && !current.finishedAt && (
              <button type="button" className="lit-primary" disabled={busy === current.id} onClick={() => void mark(current, 1)}>
                {nextUnit(current)} done
              </button>
            )}
            {current.url && (
              <a className="lit-more" href={current.url} target="_blank" rel="noopener noreferrer">
                Open <ExternalLink size={13} aria-hidden />
              </a>
            )}
            {justDone != null && (
              <button type="button" className="lit-more" onClick={() => askCapture(current.id)}>
                Capture from {current.unitLabel.toLowerCase()} {justDone} <ArrowRight size={14} aria-hidden />
              </button>
            )}
          </div>
          {justDone != null && p.canEdit && (
            <button type="button" className="lit-undo" onClick={() => { setJustDone(null); void mark(current, -1); }}>Undo</button>
          )}
          {error && <p className="lit-error" role="alert">{error}</p>}
        </section>
      ) : (
        <section className="lit-continue lit-continue--empty">
          <p className="lit-continue-t">What are you studying?</p>
          <p className="lit-continue-m">Add the book, course or lecture series, and it waits here for you each day.</p>
          <div className="lit-row">
            <Link href={litHref(p.workspaceId, "study")} className="lit-more">Add a resource <ArrowRight size={14} aria-hidden /></Link>
          </div>
        </section>
      )}

      <div className="lit-tiles">
        <Link href={litHref(p.workspaceId, "review")} className="lit-tile" data-strong={p.reviewDue > 0 ? "true" : undefined}>
          <p className="lit-k">Review</p>
          <p className="lit-tile-t">{p.reviewDue > 0 ? `${p.reviewDue} due` : "Nothing due"}</p>
          <p className="lit-tile-m lit-go">
            {p.reviewDue > 0 ? <>Start <ArrowRight size={14} aria-hidden /></> : "What you aim to learn comes back here."}
          </p>
        </Link>
        {p.reading && (
          <Link href={`/workspaces/${p.workspaceId}/literacy/study/${p.reading.book}/read?at=${p.reading.next}`} className="lit-tile">
            <p className="lit-k">Hadith</p>
            <p className="lit-tile-t">{p.reading.title}</p>
            <p className="lit-tile-m lit-go">Continue at {p.reading.next} · {p.reading.weekRead} this week <ArrowRight size={14} aria-hidden /></p>
          </Link>
        )}
        {p.nextSurah && (
          <Link href={`/workspaces/${p.workspaceId}/literacy/study/quran/${p.nextSurah.n}`} className="lit-tile">
            <p className="lit-k">Qurʾān</p>
            <p className="lit-tile-t">Sūrat {p.nextSurah.name}</p>
            <p className="lit-tile-m lit-go">{p.nextSurah.started ? "Continue the overview" : "Next overview"} <ArrowRight size={14} aria-hidden /></p>
          </Link>
        )}
        <div className="lit-tile lit-tile--adhkar">
          <p className="lit-k">Adhkār</p>
          <p className="lit-tile-t">{p.adhkar === "morning" ? "Morning adhkār" : "Evening adhkār"}</p>
          <div className="lit-tile-row">
            <Link href="/adhkar" className="lit-go">Begin <ArrowRight size={14} aria-hidden /></Link>
            <button type="button" className="lit-tick" aria-pressed={said} disabled={saying} onClick={() => void tick()}>
              <Check size={14} strokeWidth={2.6} aria-hidden /> {said ? "Said today" : "Mark as said"}
            </button>
          </div>
        </div>
      </div>

      <section className="lit-week" aria-label="This week">
        <p className="lit-k">This week</p>
        <p className="lit-week-t">
          {formatMinutes(p.minutes)} <span>of {formatMinutes(p.weeklyMinutes)}</span>
        </p>
        <div className="lit-bar" aria-hidden><i style={{ transform: `scaleX(${pct})` }} /></div>
      </section>
    </div>
  );
}
