import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, RotateCcw } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Lesson from "@/lib/services/arabic-course/lesson";
import { Up, Week, WordRow, minutesLabel, type RowWord } from "@/components/arabic-course/bits";
import Rich from "@/components/arabic-course/Rich";
import type { QuestionResult } from "@/lib/arabic-course/grade";

export default async function ResultsPage({ params, searchParams }: { params: Promise<{ lessonId: string }>; searchParams: Promise<{ a?: string }> }) {
  const { lessonId } = await params;
  const { a } = await searchParams;
  const { userId } = await getSession();
  const r = await Lesson.results(userId, lessonId, a).catch(() => null);
  if (!r) notFound();
  const { attempt, streak } = r;
  const meta = attempt.meta;
  const results = attempt.results as QuestionResult[];
  const wrong = results.filter((x) => !x.correct);
  const delta = meta ? Math.round((meta.coverageAfter.weighted - meta.coverageBefore.weighted) * 10) / 10 : 0;
  const heading = !attempt.passed ? "Not passed yet" : streak.firstDay && streak.today ? "Your streak has started" : meta?.firstPass ? "Lesson complete" : "Lesson retaken";
  const today = r.week.at(-1)?.date ?? "";
  const qById = new Map(r.lesson.quiz.map((q) => [q.id, q]));
  return (
    <div className="ar-page" style={{ paddingBottom: 190 }}>
      <h1 className="ar-hero">{heading}</h1>
      {attempt.passed ? (
        <>
          <div className="ar-tile">
            <div className="ar-tile__label">Day streak</div>
            <div className="ar-tile__value">{streak.current}{streak.current > 0 && <Up />}</div>
            <div className="ar-tile__note">Best: {streak.best} {streak.best === 1 ? "day" : "days"}</div>
          </div>
          <div style={{ marginTop: 12 }}><Week days={r.week} today={today} /></div>
          <p className="ar-center-note">{streak.current > 1 ? `${streak.current} days in a row.` : "Come back tomorrow to keep it going."}</p>
          {meta?.firstPass && meta.newWords.length > 0 && <p className="ar-center-note">{meta.newWords.length} new {meta.newWords.length === 1 ? "word is" : "words are"} in your vocabulary, ready to review.</p>}
        </>
      ) : (
        <p className="ar-center-note">You scored {attempt.score}%. You need 70% to pass and open the next lesson. Your answers are below with the corrections.</p>
      )}

      <div className="ar-eyebrow">This lesson</div>
      <div className="ar-grid2">
        <div className="ar-tile">
          <div className="ar-tile__label">New words</div>
          <div className="ar-tile__value">{meta?.newWords.length ?? 0}{(meta?.newWords.length ?? 0) > 0 && <Up />}</div>
          <div className="ar-tile__note">Total: {meta?.totalWords ?? r.words.length}</div>
        </div>
        <Link href="/arabic/progress/quran" className="ar-tile ar-card--link">
          <div className="ar-tile__label">Qurʾānic words</div>
          {meta?.coverageAfter.available ? (
            <>
              <div className="ar-tile__value">{meta.coverageAfter.weighted.toFixed(1)}%{delta > 0 && <Up />}</div>
              <div className="ar-tile__note">{delta > 0 ? `+${delta.toFixed(1)}% this lesson` : "No change this lesson"}</div>
            </>
          ) : <div className="ar-tile__note">Coverage unavailable</div>}
        </Link>
        <div className="ar-tile">
          <div className="ar-tile__label">Quiz</div>
          <div className="ar-tile__value">{Math.round(attempt.score)}%</div>
          <div className="ar-tile__note">Correct answers</div>
        </div>
        <div className="ar-tile">
          <div className="ar-tile__label">Time</div>
          <div className="ar-tile__value">{minutesLabel(Math.max(attempt.activeSeconds > 0 ? 1 : 0, Math.round(attempt.activeSeconds / 60)))}</div>
          <div className="ar-tile__note">Active time this lesson</div>
        </div>
      </div>

      {wrong.length > 0 && (
        <section id="mistakes">
          <div className="ar-eyebrow">To look at again</div>
          <div className="ar-stack">
            {wrong.map((x) => {
              const q = qById.get(x.id);
              return (
                <div key={x.id} className="ar-card ar-card--tight">
                  <div style={{ fontWeight: 600, lineHeight: 1.9 }}>{q && "prompt" in q && q.prompt ? <Rich text={q.prompt} /> : q && "en" in q ? q.en : x.id}</div>
                  <div className="ar-muted" style={{ fontSize: 14.5 }}>You gave: <span lang="ar" dir="auto">{x.given || "nothing"}</span></div>
                  <div style={{ fontSize: 14.5 }}>Expected: <span lang="ar" dir="auto">{x.expected}</span></div>
                  {x.explain && <div className="ar-prose" style={{ fontSize: 14.5 }}><Rich text={x.explain} /></div>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {r.words.length > 0 && (
        <>
          <div className="ar-eyebrow">Words in this lesson</div>
          {(r.words as RowWord[]).map((w) => <WordRow key={w.itemId} w={w} href={`/arabic/bank/vocabulary/${encodeURIComponent(w.itemId)}`} />)}
        </>
      )}

      <div className="ar-actionbar">
        <div className="ar-stack" style={{ gap: 10 }}>
          {attempt.passed ? (
            r.nextAfterThis
              ? <Link className="ar-btn ar-btn--go" href={`/arabic/lessons/${r.nextAfterThis}`}>Next lesson <ArrowRight size={20} /></Link>
              : <Link className="ar-btn ar-btn--go" href="/arabic/chapters">All chapters <ArrowRight size={20} /></Link>
          ) : (
            <Link className="ar-btn ar-btn--go" href={`/arabic/lessons/${lessonId}`}><RotateCcw size={18} /> Try the lesson again</Link>
          )}
          <Link className="ar-btn" href="/arabic">Done for now</Link>
        </div>
      </div>
    </div>
  );
}
