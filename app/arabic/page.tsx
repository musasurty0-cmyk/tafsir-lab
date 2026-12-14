import Link from "next/link";
import { ChevronRight, Settings } from "lucide-react";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import * as Learner from "@/lib/services/arabic-course/learner";
import * as Content from "@/lib/services/arabic-course/content";
import Onboarding from "@/components/arabic-course/Onboarding";
import { Donut, Up, Week } from "@/components/arabic-course/bits";
import HomeGlass from "@/components/arabic-course/HomeGlass";

/** The reference labels its levels by CEFR (its Level 2 reads "Student A1"); ours follow the same roadmap. */
const CEFR: Record<string, string> = { L1: "Pre-A1", L2: "A1", L3: "A2", L4: "B1", L5: "B2", L6: "C1" };

export default async function ArabicHome() {
  const { userId } = await getSession();
  const [user, h, cat] = await Promise.all([db.user.findUnique({ where: { id: userId }, select: { name: true } }), Learner.home(userId), Content.catalog()]);
  const first = (user?.name ?? "").trim().split(/\s+/)[0] || "there";
  if (!h.settings.onboarded) return <Onboarding name={first} hasAlphabet={cat.lessons.some((l) => l.levelId === "L1")} />;
  const max = Math.max(1, ...h.month.map((d) => d.minutes));
  const subtitle = h.next ? (h.next.started ? "Pick up where you left off" : "Continue learning") : h.courseDone ? "You have finished every published lesson" : "Your course";
  return (
    <div className="ac-page ac-home">
      <HomeGlass title={h.next ? "Continue learning" : "Arabic"} />
      <div className="ac-row" style={{ justifyContent: "flex-end" }}>
        <Link href="/arabic/settings" className="ac-circle" aria-label="Arabic settings"><Settings /></Link>
      </div>
      <h1 className="ac-h1" id="ac-home-title" style={{ marginTop: 22 }}>Marhaba, {first}!</h1>
      <p className="ac-sub">{subtitle}</p>

      {h.next ? (
        <section className="ac-continue">
          <div className="ac-tile__label">Lesson {h.next.order} of {h.next.of} · {h.next.chapterTitle}</div>
          <h2>{h.next.titleEn}</h2>
          <div className="ac-ar ac-ar--md" lang="ar" style={{ textAlign: "left", color: "var(--a-ink-2)" }}>{h.next.titleAr}</div>
          <Link className="ac-btn ac-btn--block" href={`/arabic/lessons/${h.next.id}`}>{h.next.started ? "Continue lesson" : "Start lesson"}</Link>
        </section>
      ) : (
        <section className="ac-continue">
          <h2>{h.courseDone ? "Every published lesson is done." : "No lesson is open right now."}</h2>
          <p className="ac-muted">{h.courseDone ? "Keep your reviews going and read every day. New chapters appear here as they are published." : "Open Chapters to see what comes next."}</p>
          <Link className="ac-btn ac-btn--block" href="/arabic/chapters">Chapters</Link>
        </section>
      )}

      <div className="ac-grid3" style={{ marginTop: 12 }}>
        <Link href="/arabic/progress" className="ac-tile ac-card--link">
          <div className="ac-tile__label">Streak</div>
          <div className="ac-tile__value">{h.streak.current}{h.streak.current > 0 && <Up />}</div>
        </Link>
        <Link href="/arabic/progress/quran" className="ac-tile ac-card--link" title="Share of all the words of the Qurʾān (counted by use) whose dictionary form is in your vocabulary">
          <div className="ac-tile__label">Quran</div>
          <div className="ac-tile__value">{h.coverage.available ? `${h.coverage.weighted.toFixed(1)}%` : "–"}{h.coverage.weighted > 0 && <Up />}</div>
        </Link>
        <Link href="/arabic/review?start=1" className="ac-tile ac-card--link">
          <div className="ac-tile__label">Words due</div>
          <div className="ac-tile__value">{h.due}</div>
        </Link>
      </div>

      {h.books > 0 && (
        <Link href="/arabic/books" className="ac-card ac-card--link ac-row" style={{ marginTop: 12 }}>
          <span className="ac-cover-mini" style={{ background: "#2c4a2e" }} lang="ar">أَحَادِيثُ قَصِيرَةٌ</span>
          <span className="ac-grow"><span className="ac-tile__label">Read</span><br /><b style={{ fontSize: 17, fontWeight: 600 }}>{h.books} {h.books === 1 ? "book" : "books"} to read</b><br /><span className="ac-muted" style={{ fontSize: 13 }}>Hadith, stories and more, at your level</span></span>
          <ChevronRight className="ac-muted" />
        </Link>
      )}

      <div className="ac-card" style={{ marginTop: 12 }}>
        <div className="ac-tile__label" style={{ marginBottom: 10 }}>This week</div>
        <Week days={h.week} today={h.week.at(-1)!.date} />
      </div>

      <div className="ac-grid2" style={{ marginTop: 12 }}>
        <Link href="/arabic/progress" className="ac-tile ac-card--link">
          <div className="ac-tile__label">Last 30 days</div>
          <div className="ac-heat" role="img" aria-label="Minutes studied on each of the last 30 days">
            {h.month.map((d) => <i key={d.date} title={`${d.date}: ${d.minutes} min`} data-l={d.minutes === 0 ? (d.done ? 1 : 0) : Math.min(3, 1 + Math.floor((2 * d.minutes) / max))} />)}
          </div>
        </Link>
        <Link href="/arabic/bank" className="ac-tile ac-card--link">
          <div className="ac-tile__label">Review words</div>
          <div style={{ display: "grid", placeItems: "center", marginTop: 8 }}><Donut counts={h.words} size={104} center="count" /></div>
        </Link>
      </div>
      <Link href="/arabic/progress" className="ac-card ac-card--link ac-progress-card" style={{ marginTop: 12 }}>
        <div className="ac-tile__label">Progress</div>
        <div className="ac-row" style={{ alignItems: "flex-end", marginTop: 6 }}>
          <div className="ac-grow">
            <b className="ac-progress-card__rank">Student{h.level && <small>{CEFR[h.level] ?? ""}</small>}</b>
            <div className="ac-muted" style={{ fontSize: 13 }}>{h.words.total} {h.words.total === 1 ? "word" : "words"}{h.accuracy !== null ? ` · ${h.accuracy}% accuracy` : ""}</div>
          </div>
          <div style={{ textAlign: "right" }}><b className="ac-progress-card__pct">{h.rings.level.pct}%</b><div className="ac-muted" style={{ fontSize: 12 }}>of level</div></div>
        </div>
        <div className="ac-progress-card__bar"><i style={{ width: `${h.rings.level.pct}%` }} /></div>
      </Link>
    </div>
  );
}
