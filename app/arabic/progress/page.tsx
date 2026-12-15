import Link from "next/link";
import { ChevronRight, Info, Check } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import { Ring, Up, minutesLabel } from "@/components/arabic-course/bits";
import ShareButton from "@/components/arabic-course/ShareButton";
import { weekdayLetter } from "@/lib/arabic-course/stats";

/** The reference's milestone icons (owner's screenshots, 14 Dec 2026). */
const MILESTONE_ICON: Record<string, string> = { trophy: "🏆", flame: "🔥", books: "📚", star: "⭐", book: "📖", moon: "🌙" };

export default async function ProgressPage() {
  const { userId } = await getSession();
  const p = await Learner.progress(userId);
  const maxM = Math.max(p.dailyGoal, ...p.week.map((d) => d.minutes), 1);
  const met = p.week.filter((d) => d.minutes >= p.dailyGoal).length;
  const maxMonth = Math.max(1, ...p.month.map((d) => d.minutes));
  const maxWk = Math.max(1, ...p.monthWeeks);
  const f = p.flash;
  return (
    <div className="ac-page">
      <div className="ac-row" style={{ justifyContent: "flex-end" }}>
        <ShareButton text={`Learning Arabic on TafsirLab: ${p.totalWords} words, a ${p.streak.current}-day streak${p.coverage.available ? `, ${p.coverage.weighted.toFixed(1)}% of the Qurʾān's words` : ""}.`} />
      </div>
      <h1 className="ac-h1" style={{ marginTop: 22 }}>Progress</h1>
      <p className="ac-sub">Your learning journey in detail</p>

      <div className="ac-card" style={{ marginTop: 18 }}>
        <div className="ac-row" style={{ justifyContent: "space-between" }}>
          <span className="ac-tile__label">Mastery</span>
          <span title="Lessons passed out of the published lessons in your current chapter, your current level and the whole course from your starting level. Word mastery is shown in the vocabulary bank." aria-label="About these rings"><Info size={18} className="ac-muted" /></span>
        </div>
        <div className="ac-grid3" style={{ marginTop: 10 }}>
          <Ring pct={p.rings.chapter.pct} label="Chapter" />
          <Ring pct={p.rings.level.pct} label="Level" />
          <Ring pct={p.rings.total.pct} label="Total" />
        </div>
      </div>

      <div className="ac-eyebrow">Overview</div>
      <div className="ac-grid2">
        <Link href="/arabic/bank" className="ac-tile ac-card--link">
          <div className="ac-tile__label">Total words</div>
          <div className="ac-tile__value">{p.totalWords}{p.totalWords > 0 && <Up />}</div>
          <div className="ac-tile__note">of {p.courseWords.toLocaleString()} in the course</div>
        </Link>
        <div className="ac-tile">
          <div className="ac-tile__label">Day streak</div>
          <div className="ac-tile__value">{p.streak.current}{p.streak.current > 0 && <Up />}</div>
          <div className="ac-tile__note">Best: {p.streak.best} {p.streak.best === 1 ? "day" : "days"}</div>
        </div>
        <div className="ac-tile" title="Active study time: counted only while you are working in a lesson, review or reading">
          <div className="ac-tile__label">Total time</div>
          <div className="ac-tile__value">{minutesLabel(p.totalMinutes)}{p.totalMinutes > 0 && <Up />}</div>
          <div className="ac-tile__note">All time</div>
        </div>
        <div className="ac-tile">
          <div className="ac-row" style={{ justifyContent: "space-between" }}><span className="ac-tile__label">Accuracy</span>
            <span title="Points earned out of points possible in every quiz and rule exercise you have submitted, retakes included. Flashcard ratings are not counted."><Info size={16} className="ac-muted" /></span></div>
          <div className="ac-tile__value">{p.accuracy.pct === null ? "–" : `${p.accuracy.pct}%`}</div>
          <div className="ac-tile__note">{p.accuracy.pct === null ? "No quizzes yet" : "All time"}</div>
        </div>
      </div>

      <Link href="/arabic/progress/quran" className="ac-tile ac-card--link" style={{ display: "block", marginTop: 12 }}>
        <div className="ac-tile__label">Quranic words</div>
        <div className="ac-tile__value">{p.coverage.available ? `${p.coverage.weighted.toFixed(1)}%` : "Unavailable"}{p.coverage.weighted > 0 && <Up />}<ChevronRight size={20} className="ac-muted" /></div>
        <div className="ac-bar" style={{ marginTop: 10, height: 6 }}><i style={{ width: `${p.coverage.weighted}%`, background: "var(--a-ink)" }} /></div>
      </Link>

      <div className="ac-card" style={{ marginTop: 12 }}>
        <div className="ac-tile__label">Time studied this week</div>
        <div style={{ position: "relative", height: 130, marginTop: 14, display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 10, alignItems: "end" }} role="img" aria-label={`Minutes each day this week; goal ${p.dailyGoal}`}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(100 * p.dailyGoal) / maxM}%`, borderTop: "1.5px dashed var(--a-line-2)" }} aria-hidden="true" />
          {p.week.map((d) => <div key={d.date} title={`${d.date}: ${d.minutes} min`} style={{ height: `${Math.max(d.minutes ? 6 : 3, (100 * d.minutes) / maxM)}%`, borderRadius: 6, background: d.minutes ? "var(--a-ink)" : "var(--a-card-3)" }} />)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 10, marginTop: 6 }}>{p.week.map((d) => <span key={d.date} className="ac-muted" style={{ textAlign: "center", fontSize: 12 }}>{weekdayLetter(d.date)}</span>)}</div>
        <p className="ac-muted" style={{ fontSize: 13, margin: "10px 0 0" }}>Daily goal: {p.dailyGoal}m. Met on {met} of 7 days.</p>
      </div>

      <div className="ac-grid2" style={{ marginTop: 12 }}>
        <div className="ac-tile"><div className="ac-tile__label">Cards reviewed</div><div className="ac-tile__value">{f.reviewed}</div><div className="ac-tile__note">{f.today} today</div></div>
        <div className="ac-tile"><div className="ac-tile__label">Words / day</div><div className="ac-tile__value">{f.wordsPerDay ?? "–"}</div><div className="ac-tile__note">This month</div></div>
        <div className="ac-tile"><div className="ac-tile__label">Perfect scores</div><div className="ac-tile__value">{f.perfect}{f.perfect > 0 && <Up />}</div><div className="ac-tile__note">{f.perfectPct === null ? "No sessions yet" : `${f.perfectPct}% sessions`}</div></div>
        <div className="ac-tile"><div className="ac-tile__label">Longest session</div><div className="ac-tile__value">{minutesLabel(f.longestMin)}</div><div className="ac-tile__note">All time</div></div>
      </div>

      <div className="ac-card" style={{ marginTop: 12 }}>
        <div className="ac-tile__label">Words learned this month</div>
        <div className="ac-monthbars" role="img" aria-label={`Words added each week this month: ${p.monthWeeks.join(", ")}`}>
          {p.monthWeeks.map((n, k) => (
            <div key={k} data-now={k === p.thisWeek || undefined}>
              <i style={{ height: `${Math.max(4, (100 * n) / maxWk)}%` }} title={`${n} words`} />
              <span>Wk {k + 1}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="ac-grid2" style={{ marginTop: 12 }}>
        <div className="ac-tile" title="Share of your flashcard answers you marked as known"><div className="ac-tile__label">Quiz avg</div><div className="ac-tile__value">{f.quizAvg === null ? "–" : `${f.quizAvg}%`}</div><div className="ac-tile__note">From flashcards</div></div>
        <div className="ac-tile"><div className="ac-tile__label">Response time</div><div className="ac-tile__value">{f.responseSec === null ? "–" : `${f.responseSec}s`}</div><div className="ac-tile__note">Avg per flashcard</div></div>
      </div>

      <div className="ac-card" style={{ marginTop: 12 }}>
        <div className="ac-tile__label">Activity (last 30 days)</div>
        <div className="ac-heat" style={{ gridTemplateColumns: "repeat(10,1fr)" }} role="img" aria-label="Minutes studied each of the last 30 days">
          {p.month.map((d) => <i key={d.date} title={`${d.date}: ${d.minutes} min`} data-l={d.minutes === 0 ? (d.done ? 1 : 0) : Math.min(3, 1 + Math.floor((2 * d.minutes) / maxMonth))} />)}
        </div>
        <div className="ac-row ac-muted" style={{ justifyContent: "flex-end", gap: 6, fontSize: 12, marginTop: 8 }}>Less <span className="ac-heat" style={{ display: "inline-flex", gap: 3, margin: 0 }}>{[0, 1, 2, 3].map((l) => <i key={l} data-l={l} style={{ width: 10, height: 10 }} />)}</span> More</div>
      </div>

      <div className="ac-card" style={{ marginTop: 12 }}>
        <div className="ac-tile__label">Milestones</div>
        <div className="ac-stack" style={{ marginTop: 12, gap: 16 }}>
          {p.milestones.map((m) => (
            <div key={m.id} className="ac-milestone">
              <span className="ac-milestone__icon" aria-hidden="true">{MILESTONE_ICON[m.icon]}</span>
              <div className="ac-grow">
                <div className="ac-row" style={{ gap: 6 }}><b>{m.label}</b>{m.pct >= 100 && <i className="ac-milestone__done" aria-label="achieved"><Check size={11} strokeWidth={3.4} /></i>}</div>
                <div className="ac-muted" style={{ fontSize: 12.5 }}>{m.note}</div>
                <div className="ac-milestone__bar"><i style={{ width: `${m.pct}%` }} /></div>
              </div>
              <span className="ac-muted" style={{ fontSize: 12.5, fontVariantNumeric: "tabular-nums" }}>{m.pct}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="ac-grid2" style={{ marginTop: 12 }}>
        <div className="ac-tile"><div className="ac-tile__label">Member since</div><div className="ac-tile__value" style={{ display: "block" }}>{p.memberSince ? new Date(p.memberSince).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "–"}</div><div className="ac-tile__note">Student</div></div>
        <div className="ac-tile" title="Among everyone learning Arabic here, by how many words they have"><div className="ac-tile__label">Rank</div><div className="ac-tile__value">#{p.rank.n}</div><div className="ac-tile__note">Top {p.rank.top}%</div></div>
      </div>
    </div>
  );
}
