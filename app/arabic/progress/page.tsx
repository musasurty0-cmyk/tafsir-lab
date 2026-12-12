import Link from "next/link";
import { ChevronRight, Info, Trophy, Check } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Learner from "@/lib/services/arabic-course/learner";
import { Ring, Up, minutesLabel } from "@/components/arabic-course/bits";
import ShareButton from "@/components/arabic-course/ShareButton";
import { weekdayLetter } from "@/lib/arabic-course/stats";

export default async function ProgressPage() {
  const { userId } = await getSession();
  const p = await Learner.progress(userId);
  const maxM = Math.max(p.dailyGoal, ...p.week.map((d) => d.minutes), 1);
  const met = p.week.filter((d) => d.minutes >= p.dailyGoal).length;
  const maxMonth = Math.max(1, ...p.month.map((d) => d.minutes));
  return (
    <div className="ar-page">
      <div className="ar-row" style={{ justifyContent: "flex-end" }}>
        <ShareButton text={`Learning Arabic on TafsirLab: ${p.totalWords} words, a ${p.streak.current}-day streak${p.coverage.available ? `, ${p.coverage.weighted.toFixed(1)}% of the Qurʾān's words` : ""}.`} />
      </div>
      <h1 className="ar-h1" style={{ marginTop: 10 }}>Progress</h1>
      <p className="ar-sub">Your learning journey in detail</p>

      <div className="ar-card" style={{ marginTop: 18 }}>
        <div className="ar-row" style={{ justifyContent: "space-between" }}>
          <span className="ar-tile__label">Mastery</span>
          <span title="Lessons passed out of the published lessons in your current chapter, your current level and the whole course from your starting level. Word mastery is shown in the vocabulary bank." aria-label="About these rings"><Info size={18} className="ar-muted" /></span>
        </div>
        <div className="ar-grid3" style={{ marginTop: 14 }}>
          <Ring pct={p.rings.chapter.pct} label="Chapter" />
          <Ring pct={p.rings.level.pct} label="Level" />
          <Ring pct={p.rings.total.pct} label="Total" />
        </div>
      </div>

      <div className="ar-eyebrow">Overview</div>
      <div className="ar-grid2">
        <Link href="/arabic/bank" className="ar-tile ar-card--link">
          <div className="ar-tile__label">Total words</div>
          <div className="ar-tile__value">{p.totalWords}{p.totalWords > 0 && <Up />}</div>
          <div className="ar-tile__note">of {p.courseWords.toLocaleString()} in the course</div>
        </Link>
        <div className="ar-tile">
          <div className="ar-tile__label">Day streak</div>
          <div className="ar-tile__value">{p.streak.current}{p.streak.current > 0 && <Up />}</div>
          <div className="ar-tile__note">Best: {p.streak.best} {p.streak.best === 1 ? "day" : "days"}</div>
        </div>
        <div className="ar-tile" title="Active study time: counted only while you are working in a lesson, review or reading">
          <div className="ar-tile__label">Total time</div>
          <div className="ar-tile__value">{minutesLabel(p.totalMinutes)}{p.totalMinutes > 0 && <Up />}</div>
          <div className="ar-tile__note">All time</div>
        </div>
        <div className="ar-tile">
          <div className="ar-row" style={{ justifyContent: "space-between" }}><span className="ar-tile__label">Accuracy</span>
            <span title="Points earned out of points possible in every quiz and rule exercise you have submitted, retakes included. Flashcard ratings are not counted."><Info size={16} className="ar-muted" /></span></div>
          <div className="ar-tile__value">{p.accuracy.pct === null ? "–" : `${p.accuracy.pct}%`}</div>
          <div className="ar-tile__note">{p.accuracy.pct === null ? "No quizzes yet" : "All time"}</div>
        </div>
      </div>

      <Link href="/arabic/progress/quran" className="ar-tile ar-card--link" style={{ display: "block", marginTop: 12 }}>
        <div className="ar-tile__label">Qurʾānic words</div>
        <div className="ar-tile__value">{p.coverage.available ? `${p.coverage.weighted.toFixed(1)}%` : "Unavailable"}{p.coverage.weighted > 0 && <Up />}<ChevronRight size={20} className="ar-muted" /></div>
        <div className="ar-bar" style={{ marginTop: 10, height: 6 }}><i style={{ width: `${p.coverage.weighted}%`, background: "var(--a-ink)" }} /></div>
      </Link>

      <div className="ar-card" style={{ marginTop: 12 }}>
        <div className="ar-tile__label">Time studied this week</div>
        <div style={{ position: "relative", height: 130, marginTop: 14, display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 10, alignItems: "end" }} role="img" aria-label={`Minutes each day this week; goal ${p.dailyGoal}`}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(100 * p.dailyGoal) / maxM}%`, borderTop: "1.5px dashed var(--a-line-2)" }} aria-hidden="true" />
          {p.week.map((d) => <div key={d.date} title={`${d.date}: ${d.minutes} min`} style={{ height: `${Math.max(d.minutes ? 6 : 3, (100 * d.minutes) / maxM)}%`, borderRadius: 6, background: d.minutes ? "var(--a-ink)" : "var(--a-card-3)" }} />)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 10, marginTop: 6 }}>{p.week.map((d) => <span key={d.date} className="ar-muted" style={{ textAlign: "center", fontSize: 12 }}>{weekdayLetter(d.date)}</span>)}</div>
        <p className="ar-muted" style={{ fontSize: 13, margin: "10px 0 0" }}>Daily goal: {p.dailyGoal}m. Met on {met} of 7 days.</p>
      </div>

      <div className="ar-grid2" style={{ marginTop: 12 }}>
        <div className="ar-tile" title="Share of your scheduled flashcard reviews you rated Hard or Good. These are your own ratings, not a test score.">
          <div className="ar-tile__label">Recall ratings</div>
          <div className="ar-tile__value">{p.recall.pct === null ? "–" : `${p.recall.pct}%`}</div>
          <div className="ar-tile__note">{p.recall.n ? `From ${p.recall.n} flashcard reviews` : "No reviews yet"}</div>
        </div>
        <div className="ar-tile">
          <div className="ar-tile__label">Reviews</div>
          <div className="ar-tile__value">{p.recall.n}</div>
          <div className="ar-tile__note">Scheduled, all time</div>
        </div>
        {p.hardest && <Link href={`/arabic/bank/vocabulary/${encodeURIComponent(p.hardest.itemId)}`} className="ar-tile ar-card--link">
          <div className="ar-tile__label">Hardest word</div><div className="ar-ar ar-ar--md" style={{ textAlign: "left" }}>{p.hardest.ar}</div><div className="ar-tile__note">{p.hardest.pct}% recalled</div></Link>}
        {p.easiest && <Link href={`/arabic/bank/vocabulary/${encodeURIComponent(p.easiest.itemId)}`} className="ar-tile ar-card--link">
          <div className="ar-tile__label">Easiest word</div><div className="ar-ar ar-ar--md" style={{ textAlign: "left" }}>{p.easiest.ar}</div><div className="ar-tile__note">{p.easiest.pct}% recalled</div></Link>}
      </div>
      {!p.hardest && p.recall.n > 0 && <p className="ar-muted" style={{ fontSize: 13 }}>Hardest and easiest words appear once a word has three or more reviews.</p>}

      <div className="ar-card" style={{ marginTop: 12 }}>
        <div className="ar-tile__label">Activity (last 30 days)</div>
        <div className="ar-heat" style={{ gridTemplateColumns: "repeat(10,1fr)" }} role="img" aria-label="Minutes studied each of the last 30 days">
          {p.month.map((d) => <i key={d.date} title={`${d.date}: ${d.minutes} min`} data-l={d.minutes === 0 ? (d.done ? 1 : 0) : Math.min(3, 1 + Math.floor((2 * d.minutes) / maxMonth))} />)}
        </div>
        <div className="ar-row ar-muted" style={{ justifyContent: "flex-end", gap: 6, fontSize: 12, marginTop: 8 }}>Less <span className="ar-heat" style={{ display: "inline-flex", gap: 3, margin: 0 }}>{[0, 1, 2, 3].map((l) => <i key={l} data-l={l} style={{ width: 10, height: 10 }} />)}</span> More</div>
      </div>

      <div className="ar-card" style={{ marginTop: 12 }}>
        <div className="ar-tile__label">Milestones</div>
        <div className="ar-stack" style={{ marginTop: 10 }}>
          {p.milestones.map((m) => (
            <div key={m.id} className="ar-row" style={{ opacity: m.done ? 1 : .5 }}>
              <Trophy size={20} aria-hidden="true" />
              <div className="ar-grow"><b>{m.label}</b> {m.done && <Check size={16} style={{ color: "var(--a-green)", verticalAlign: "-3px" }} aria-label="achieved" />}<div className="ar-muted" style={{ fontSize: 13 }}>{m.note}</div></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
