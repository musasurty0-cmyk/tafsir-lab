import Link from "next/link";
import { ChevronRight, Settings } from "lucide-react";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";
import Onboarding from "@/components/arabic-course/Onboarding";
import { Donut, Up, Week, StatusList } from "@/components/arabic-course/bits";

export default async function ArabicHome() {
  const { userId } = await getSession();
  const [user, h, cat] = await Promise.all([db.user.findUnique({ where: { id: userId }, select: { name: true } }), Learner.home(userId), Content.catalog()]);
  const first = (user?.name ?? "").trim().split(/\s+/)[0] || "there";
  if (!h.settings.onboarded) return <Onboarding name={first} hasAlphabet={cat.lessons.some((l) => l.levelId === "L1")} />;
  const max = Math.max(1, ...h.month.map((d) => d.minutes));
  return (
    <div className="ar-page">
      <div className="ar-row" style={{ justifyContent: "flex-end" }}>
        <Link href="/arabic/settings" className="ar-circle" aria-label="Arabic settings"><Settings /></Link>
      </div>
      <h1 className="ar-h1" style={{ marginTop: 10 }}>Marhaban, {first}!</h1>
      <p className="ar-sub">{h.next ? (h.next.started ? "Pick up where you left off" : "Continue learning") : h.courseDone ? "You have finished every published lesson" : "Your course"}</p>

      {h.next ? (
        <section className="ar-continue">
          <div className="ar-tile__label">Lesson {h.next.order} of {h.next.of} · {h.next.chapterTitle}</div>
          <h2>{h.next.titleEn}</h2>
          <div className="ar-ar ar-ar--md" lang="ar" style={{ textAlign: "left", color: "var(--a-ink-2)" }}>{h.next.titleAr}</div>
          <Link className="ar-btn ar-btn--block" href={`/arabic/lessons/${h.next.id}`}>{h.next.started ? "Continue lesson" : "Start lesson"}</Link>
        </section>
      ) : (
        <section className="ar-continue">
          <h2>{h.courseDone ? "Every published lesson is done." : "No lesson is open right now."}</h2>
          <p className="ar-muted">{h.courseDone ? "Keep your reviews going and read every day. New chapters appear here as they are published." : "Open Chapters to see what comes next."}</p>
          <Link className="ar-btn ar-btn--block" href="/arabic/chapters">Chapters</Link>
        </section>
      )}

      <div className="ar-grid3" style={{ marginTop: 12 }}>
        <Link href="/arabic/progress" className="ar-tile ar-card--link">
          <div className="ar-tile__label">Streak</div>
          <div className="ar-tile__value">{h.streak.current}{h.streak.current > 0 && <Up />}</div>
        </Link>
        <Link href="/arabic/progress/quran" className="ar-tile ar-card--link" title="Share of all the words of the Qurʾān (counted by use) whose dictionary form is in your vocabulary">
          <div className="ar-tile__label">Qurʾān</div>
          <div className="ar-tile__value">{h.coverage.available ? `${h.coverage.weighted.toFixed(1)}%` : "–"}{h.coverage.weighted > 0 && <Up />}</div>
        </Link>
        <Link href="/arabic/review" className="ar-tile ar-card--link">
          <div className="ar-tile__label">Words due</div>
          <div className="ar-tile__value">{h.due}</div>
        </Link>
      </div>

      {h.books > 0 && (
        <Link href="/arabic/books" className="ar-card ar-card--link ar-row" style={{ marginTop: 12 }}>
          <span className="ar-cover-mini" style={{ background: "#2c4a2e" }} lang="ar">أَحَادِيثُ قَصِيرَةٌ</span>
          <span className="ar-grow"><span className="ar-tile__label">Read</span><br /><b style={{ fontSize: 18 }}>{h.books} {h.books === 1 ? "book" : "books"} to read</b><br /><span className="ar-muted" style={{ fontSize: 14 }}>Hadith, stories and more, at your level</span></span>
          <ChevronRight className="ar-muted" />
        </Link>
      )}
      <Link href="/arabic/quran" className="ar-card ar-card--link ar-row" style={{ marginTop: 12 }}>
        <span className="ar-cover-mini" style={{ background: "#1c1c1f", color: "#d8c27a" }} lang="ar">الْقُرْآن</span>
        <span className="ar-grow"><span className="ar-tile__label">Read the Qurʾān</span><br /><b style={{ fontSize: 18 }}>Tap any word for its meaning and grammar</b></span>
        <ChevronRight className="ar-muted" />
      </Link>

      <div className="ar-card" style={{ marginTop: 12 }}>
        <div className="ar-tile__label" style={{ marginBottom: 10 }}>This week</div>
        <Week days={h.week} today={h.week.at(-1)!.date} />
        <p className="ar-muted" style={{ fontSize: 13.5, margin: "10px 0 0" }}>Today: {h.todayMinutes} of {h.settings.dailyGoal} minutes of active study.</p>
      </div>

      <div className="ar-grid2" style={{ marginTop: 12 }}>
        <Link href="/arabic/progress" className="ar-tile ar-card--link">
          <div className="ar-tile__label">Last 30 days</div>
          <div className="ar-heat" role="img" aria-label="Minutes studied on each of the last 30 days">
            {h.month.map((d) => <i key={d.date} title={`${d.date}: ${d.minutes} min`} data-l={d.minutes === 0 ? (d.done ? 1 : 0) : Math.min(3, 1 + Math.floor((2 * d.minutes) / max))} />)}
          </div>
        </Link>
        <Link href="/arabic/bank" className="ar-tile ar-card--link">
          <div className="ar-tile__label">Review words</div>
          <div style={{ display: "grid", placeItems: "center", marginTop: 8 }}><Donut counts={h.words} size={104} /></div>
        </Link>
      </div>
      {h.words.total > 0 && <div className="ar-card" style={{ marginTop: 12 }}><StatusList counts={h.words} /></div>}
    </div>
  );
}
