import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, RotateCcw } from "lucide-react";
import { getSession } from "@/lib/session";
import * as Lesson from "@/lib/services/arabic-course/lesson";
import { Up, Week, WordRow, minutesLabel, type RowWord, STATUS_ORDER, STATUS_TEXT } from "@/components/arabic-course/bits";
import Rich from "@/components/arabic-course/Rich";
import CountUp from "@/components/arabic-course/CountUp";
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
    <div className="ac-page" style={{ paddingBottom: 190 }}>
      <h1 className="ac-hero">{heading}</h1>
      {attempt.passed && (
        <p className="ac-results-sub">{!meta?.firstPass
          ? "Retaking a lesson does not change your words or reviews."
          : (meta.newWords.length > 0 && meta.totalWords === meta.newWords.length
            ? "You just read your first Arabic sentences. Your words are in your vocabulary, ready to review."
            : meta.newWords.length > 0 ? "Your new words are in your vocabulary, ready to review." : "Well done. On to the next one.")}</p>
      )}
      {attempt.passed ? (streak.firstDay && streak.today && (
        <>
          <div className="ac-tile">
            <div className="ac-tile__label">Day streak</div>
            <div className="ac-tile__value">{streak.current}{streak.current > 0 && <Up />}</div>
            <div className="ac-tile__note">Best: {streak.best} {streak.best === 1 ? "day" : "days"}</div>
          </div>
          <div style={{ marginTop: 12 }}><Week days={r.week} today={today} /></div>
          <p className="ac-center-note">Come back tomorrow to keep it going.</p>
        </>
      )) : (
        <p className="ac-center-note">You scored {attempt.score}%. You need 70% to pass and open the next lesson. Your answers are below with the corrections.</p>
      )}

      <div className="ac-eyebrow">This lesson</div>
      <div className="ac-grid2">
        <div className="ac-tile">
          <div className="ac-tile__label">New words</div>
          <div className="ac-tile__value"><CountUp to={meta?.newWords.length ?? 0} />{(meta?.newWords.length ?? 0) > 0 && <Up />}</div>
          <div className="ac-tile__note">Total: {meta?.totalWords ?? r.words.length}</div>
        </div>
        <Link href="/arabic/progress/quran" className="ac-tile ac-card--link">
          <div className="ac-tile__label">Quranic words</div>
          {meta?.coverageAfter.available ? (
            <>
              <div className="ac-tile__value"><CountUp to={meta.coverageAfter.weighted} decimals={1} suffix="%" />{delta > 0 && <Up />}</div>
              <div className="ac-tile__note">{delta > 0 ? `+${delta.toFixed(1)}% this lesson` : "No change this lesson"}</div>
            </>
          ) : <div className="ac-tile__note">Coverage unavailable</div>}
        </Link>
        <div className="ac-tile">
          <div className="ac-tile__label">Quiz</div>
          <div className="ac-tile__value"><CountUp to={Math.round(attempt.score)} suffix="%" />{attempt.passed && <Up />}</div>
          <div className="ac-tile__note">Correct answers</div>
        </div>
        <div className="ac-tile">
          <div className="ac-tile__label">Time</div>
          <div className="ac-tile__value">{minutesLabel(Math.max(attempt.activeSeconds > 0 ? 1 : 0, Math.round(attempt.activeSeconds / 60)))}</div>
          <div className="ac-tile__note">This lesson</div>
        </div>
      </div>

      {wrong.length > 0 && (
        <section id="mistakes">
          <div className="ac-eyebrow">To look at again</div>
          <div className="ac-stack">
            {wrong.map((x) => {
              const q = qById.get(x.id);
              return (
                <div key={x.id} className="ac-card ac-card--tight">
                  <div style={{ fontWeight: 600, lineHeight: 1.9 }}>{q && "prompt" in q && q.prompt ? <Rich text={q.prompt} /> : q && "en" in q ? q.en : x.id}</div>
                  <div className="ac-muted" style={{ fontSize: 14.5 }}>You gave: <span lang="ar" dir="auto">{x.given || "nothing"}</span></div>
                  <div style={{ fontSize: 14.5 }}>Expected: <span lang="ar" dir="auto">{x.expected}</span></div>
                  {x.explain && <div className="ac-prose" style={{ fontSize: 14.5 }}><Rich text={x.explain} /></div>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {r.words.length > 0 && (
        <>
          <div className="ac-eyebrow">New words</div>
          {STATUS_ORDER.map((st) => {
            const ws = (r.words as RowWord[]).filter((w) => w.status === st);
            return ws.length ? (
              <section key={st}>
                <div className={`ac-row ac-status-${st}`} style={{ gap: 8, margin: "4px 0 10px", fontWeight: 600, fontSize: 15 }}><i className="ac-dot" style={{ width: 7, height: 7 }} />{STATUS_TEXT[st][0].toUpperCase() + STATUS_TEXT[st].slice(1)} <span className="ac-muted">({ws.length})</span></div>
                {ws.map((w) => <WordRow key={w.itemId} w={w} href={`/arabic/bank/vocabulary/${encodeURIComponent(w.itemId)}`} />)}
              </section>
            ) : null;
          })}
        </>
      )}

      <div className="ac-actionbar">
        <div className="ac-stack" style={{ gap: 10 }}>
          {attempt.passed ? (
            r.nextAfterThis
              ? <Link className="ac-btn ac-btn--go" href={`/arabic/lessons/${r.nextAfterThis}`}>Next lesson <ArrowRight size={20} /></Link>
              : <Link className="ac-btn ac-btn--go" href="/arabic/chapters">All chapters <ArrowRight size={20} /></Link>
          ) : (
            <Link className="ac-btn ac-btn--go" href={`/arabic/lessons/${lessonId}`}><RotateCcw size={18} /> Try the lesson again</Link>
          )}
          <Link className="ac-btn" href="/arabic">Done for now</Link>
        </div>
      </div>
    </div>
  );
}
