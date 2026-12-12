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
    <div className="ac-page" style={{ paddingBottom: 180 }}>
      <h1 className="ac-hero">{r.reviewed === r.queued ? "Session done" : "Session saved"}</h1>
      <p className="ac-center-note">{r.mode === "practice" ? "Practice: your review schedule did not change." : "Each word has its next review date."}</p>
      <div className="ac-grid2" style={{ marginTop: 22 }}>
        <div className="ac-tile"><div className="ac-tile__label">Reviewed</div><div className="ac-tile__value">{r.reviewed}</div><div className="ac-tile__note">of {r.queued} in this session</div></div>
        <div className="ac-tile"><div className="ac-tile__label">Time</div><div className="ac-tile__value">{r.minutes}m</div><div className="ac-tile__note">start to last grade</div></div>
      </div>
      <div className="ac-eyebrow">Recall ratings</div>
      <div className="ac-grid3">
        <div className="ac-tile ac-status-needs_practice"><div className="ac-tile__label">Again</div><div className="ac-tile__value" style={{ color: "var(--st)" }}>{r.again}</div></div>
        <div className="ac-tile ac-status-learning"><div className="ac-tile__label">Hard</div><div className="ac-tile__value" style={{ color: "var(--st)" }}>{r.hard}</div></div>
        <div className="ac-tile ac-status-mastered"><div className="ac-tile__label">Good</div><div className="ac-tile__value" style={{ color: "var(--st)" }}>{r.good}</div></div>
      </div>
      <p className="ac-muted" style={{ fontSize: 13.5 }}>These are your own ratings of how well you recalled each word, not a test score.</p>
      {r.trouble.length > 0 && (
        <>
          <div className="ac-eyebrow">Words to watch</div>
          {r.trouble.map((t) => (
            <Link key={t.itemId} href={`/arabic/bank/vocabulary/${encodeURIComponent(t.itemId)}`} className="ac-wrow ac-card--link">
              <div><div className="ac-wrow__ar" lang="ar">{t.ar}</div><div className="ac-wrow__gloss">{t.gloss}</div></div><span />
            </Link>
          ))}
        </>
      )}
      <div className="ac-actionbar">
        <div className="ac-stack" style={{ gap: 10 }}>
          {r.remainingDue > 0 && <Link className="ac-btn ac-btn--go" href="/arabic/review">Review remaining ({r.remainingDue})</Link>}
          <Link className="ac-btn" href="/arabic">Done</Link>
        </div>
      </div>
    </div>
  );
}
