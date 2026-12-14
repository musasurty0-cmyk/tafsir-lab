import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/arabic-course/review";
import { Donut } from "@/components/arabic-course/bits";
import ReviewAgain from "@/components/arabic-course/ReviewAgain";

/** After a flashcard session, as the reference's "Session complete" (owner's recordings, 14 Dec 2026). */
const secs = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}`);

export default async function ReviewSummary({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const { userId } = await getSession();
  const r = s ? await Review.summary(userId, s).catch(() => null) : null;
  if (!r) notFound();
  const accuracy = r.reviewed ? Math.round((100 * r.good) / r.reviewed) : 0;
  const avg = r.reviewed ? Math.round((10 * r.seconds) / r.reviewed) / 10 : 0;
  const counts = { needs_practice: r.again, learning: r.hard, mastered: r.good, new: 0 };
  const showNext = r.remainingDue === 0 && !!r.nextLesson;
  return (
    <div className="ac-page" style={{ paddingBottom: showNext ? 250 : 190 }}>
      <h1 className="ac-hero">Session complete</h1>
      <p className="ac-results-sub">{r.reviewed} {r.reviewed === 1 ? "card" : "cards"} reviewed</p>
      <div className="ac-grid3" style={{ marginTop: 26 }}>
        <div className="ac-tile"><div className="ac-tile__label">Accuracy</div><div className="ac-tile__value" style={{ color: "var(--a-green)" }}>{accuracy}%</div></div>
        <div className="ac-tile"><div className="ac-tile__label">Total time</div><div className="ac-tile__value">{secs(r.seconds)}</div></div>
        <div className="ac-tile"><div className="ac-tile__label">Avg time</div><div className="ac-tile__value">{avg}s</div></div>
      </div>
      <div className="ac-tile" style={{ marginTop: 10 }}>
        <div className="ac-tile__label">Breakdown</div>
        <div className="ac-row" style={{ gap: 18, marginTop: 10 }}>
          <Donut counts={counts} size={74} center="count" />
          <div className="ac-stack" style={{ gap: 4, fontSize: 14 }}>
            <div className="ac-row ac-status-needs_practice" style={{ gap: 8 }}><i className="ac-dot" style={{ width: 7, height: 7 }} />{r.again} Needs Practice</div>
            <div className="ac-row ac-status-learning" style={{ gap: 8 }}><i className="ac-dot" style={{ width: 7, height: 7 }} />{r.hard} Learning</div>
            <div className="ac-row ac-status-mastered" style={{ gap: 8 }}><i className="ac-dot" style={{ width: 7, height: 7 }} />{r.good} Mastered</div>
          </div>
        </div>
      </div>
      {r.mode === "practice" && <p className="ac-center-note" style={{ fontSize: 13 }}>Practice: your review schedule did not change.</p>}
      <div className="ac-actionbar">
        <div className="ac-stack" style={{ gap: 10 }}>
          {showNext && <p className="ac-actionbar__note">Finish a lesson to unlock more words</p>}
          {showNext && <Link className="ac-btn" href={`/arabic/lessons/${r.nextLesson}`}>Next Lesson <ArrowRight size={20} /></Link>}
          {r.remainingDue > 0 && <Link className="ac-btn" href="/arabic/review?start=1">Review remaining ({r.remainingDue}) <ArrowRight size={20} /></Link>}
          <ReviewAgain items={r.queue} direction={r.direction} />
          <Link className="ac-btn" href="/arabic/bank">Back Home</Link>
        </div>
      </div>
    </div>
  );
}
