import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/arabic-course/review";

export default async function ReviewSummary({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const { userId } = await getSession();
  const r = s ? await Review.summary(userId, s).catch(() => null) : null;
  if (!r) notFound();
  return (
    <div className="ar-page" style={{ paddingBottom: 180 }}>
      <h1 className="ar-hero">{r.reviewed === r.queued ? "Session done" : "Session saved"}</h1>
      <p className="ar-center-note">{r.mode === "practice" ? "Practice: your review schedule did not change." : "Each word has its next review date."}</p>
      <div className="ar-grid2" style={{ marginTop: 22 }}>
        <div className="ar-tile"><div className="ar-tile__label">Reviewed</div><div className="ar-tile__value">{r.reviewed}</div><div className="ar-tile__note">of {r.queued} in this session</div></div>
        <div className="ar-tile"><div className="ar-tile__label">Time</div><div className="ar-tile__value">{r.minutes}m</div><div className="ar-tile__note">start to last grade</div></div>
      </div>
      <div className="ar-eyebrow">Recall ratings</div>
      <div className="ar-grid3">
        <div className="ar-tile ar-status-needs_practice"><div className="ar-tile__label">Again</div><div className="ar-tile__value" style={{ color: "var(--st)" }}>{r.again}</div></div>
        <div className="ar-tile ar-status-learning"><div className="ar-tile__label">Hard</div><div className="ar-tile__value" style={{ color: "var(--st)" }}>{r.hard}</div></div>
        <div className="ar-tile ar-status-mastered"><div className="ar-tile__label">Good</div><div className="ar-tile__value" style={{ color: "var(--st)" }}>{r.good}</div></div>
      </div>
      <p className="ar-muted" style={{ fontSize: 13.5 }}>These are your own ratings of how well you recalled each word, not a test score.</p>
      {r.trouble.length > 0 && (
        <>
          <div className="ar-eyebrow">Words to watch</div>
          {r.trouble.map((t) => (
            <Link key={t.itemId} href={`/arabic/bank/vocabulary/${encodeURIComponent(t.itemId)}`} className="ar-wrow ar-card--link">
              <div><div className="ar-wrow__ar" lang="ar">{t.ar}</div><div className="ar-wrow__gloss">{t.gloss}</div></div><span />
            </Link>
          ))}
        </>
      )}
      <div className="ar-actionbar">
        <div className="ar-stack" style={{ gap: 10 }}>
          {r.remainingDue > 0 && <Link className="ar-btn ar-btn--go" href="/arabic/review">Review remaining ({r.remainingDue})</Link>}
          <Link className="ar-btn" href="/arabic">Done</Link>
        </div>
      </div>
    </div>
  );
}
