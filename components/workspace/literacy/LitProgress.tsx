/**
 * Progress: for each subject, what has been met beside what review shows is
 * known, level by level, and how much of that holds. What you said you knew
 * in placement is shown apart and never counted. No streaks, no points.
 */

import { LEVEL_LABEL } from "@/lib/literacy/levels";
import { formatMinutes } from "@/lib/literacy/time";

interface SubjectProgress { subject: string; met: number; levels: { level: string; reached: number; established: number }[]; placedKnown: number }
export interface ProgressData {
  subjects: SubjectProgress[];
  review: { answered: number; right: number; rate: number | null };
  week: { read: number; minutes: number; budget: number };
  adhkar: { morning: number; evening: number; either: number };
  lastBlank: { right: number; total: number; label: string; at: string } | null;
  goals: { label: string; target: string }[];
}

const NAME: Record<string, { title: string; met: string }> = {
  hadith: { title: "Hadith", met: "met" },
  dua: { title: "Duʿāʾ", met: "studied" },
  surah: { title: "Qurʾān", met: "sūrahs overviewed" },
  seerah: { title: "Seerah", met: "events written" },
  person: { title: "People", met: "added" },
  topic: { title: "Themes and situations", met: "in your index" },
  narrative: { title: "Stories", met: "noted" },
};

export default function LitProgress({ p }: { p: ProgressData }) {
  const active = p.subjects.filter((s) => s.met > 0);
  return (
    <section className="lit-progress" aria-label="Progress">
      <div className="lit-progress-top">
        <div className="lit-stat"><p className="lit-stat-n">{formatMinutes(p.week.minutes)}</p><p className="lit-stat-l">studied this week, of {formatMinutes(p.week.budget)}</p></div>
        <div className="lit-stat"><p className="lit-stat-n">{p.week.read}</p><p className="lit-stat-l">hadith read this week</p></div>
        <div className="lit-stat"><p className="lit-stat-n">{p.review.rate == null ? "–" : `${p.review.rate}%`}</p><p className="lit-stat-l">right in review, last 30 days{p.review.answered ? ` (${p.review.answered} answers)` : ""}</p></div>
        <div className="lit-stat"><p className="lit-stat-n">{p.adhkar.either}<span>/30</span></p><p className="lit-stat-l">days with adhkār (morning {p.adhkar.morning}, evening {p.adhkar.evening})</p></div>
      </div>

      {active.length === 0 ? (
        <p className="lit-empty">Nothing yet. Read, write or place yourself in a collection, and it shows here: what you have met, and what review shows you know.</p>
      ) : (
        <div className="lit-progress-grid">
          {active.map((s) => (
            <div key={s.subject} className="lit-progress-card">
              <p className="lit-k">{NAME[s.subject]?.title ?? s.subject}</p>
              <p className="lit-progress-met"><b>{s.met}</b> {NAME[s.subject]?.met ?? "met"}</p>
              <ul className="lit-progress-levels">
                {s.levels.map((l) => (
                  <li key={l.level}>
                    <span>{LEVEL_LABEL[l.level] ?? l.level}</span>
                    <span className="lit-progress-bar" aria-hidden><i style={{ transform: `scaleX(${s.met ? Math.min(1, l.reached / s.met) : 0})` }} /></span>
                    <span className="lit-progress-n">{l.reached}{l.established ? <em> · {l.established} holding</em> : null}</span>
                  </li>
                ))}
              </ul>
              {s.placedKnown > 0 && <p className="lit-hint">You placed {s.placedKnown} as known by heart; review will show it.</p>}
              {s.subject === "seerah" && p.lastBlank && (
                <p className="lit-hint">Last blank timeline: {p.lastBlank.right} of {p.lastBlank.total}{p.lastBlank.label ? `, ${p.lastBlank.label}` : ""}.</p>
              )}
            </div>
          ))}
        </div>
      )}

      {p.goals.length > 0 && (
        <div className="lit-goals">
          <p className="lit-k">Your six-month aims</p>
          <ul>{p.goals.map((g, i) => <li key={i}><span>{g.label}</span><span>{g.target}</span></li>)}</ul>
        </div>
      )}
    </section>
  );
}
