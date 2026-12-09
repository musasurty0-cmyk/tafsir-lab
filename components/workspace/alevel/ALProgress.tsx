/**
 * Progress: what the evidence shows. For each subject, how many objectives
 * are at each level (coverage beside security), where school is, and every
 * marked paper and booklet. No grade prediction: there isn't enough evidence
 * for one yet, and saying so is the honest answer.
 */

import Link from "next/link";
import { STATE } from "./words";
import { alHref } from "./href";
import { Coverage, LogPaper, type OfficialSeries } from "./ALProgressTools";

type Mistake = { attempt: string; at: string; paper: string; subject: string; part: string; lost: number; max: number; category: string | null; categoryLabel: string | null; objectives: string[]; partId: string; text: string; objectiveId: string | null };
type GradeData = {
  papers: { id: string; series: string; paper: string; marks: number; max: number; grade: string; next: string | null; toNext: number | null; aStarGap: number; at: string; unseen: boolean; assisted: boolean }[];
  full: { series: string; total: number; max: number; grade: string; toNext: number | null; next: string | null }[];
  estimate: { status: "none" | "thin" | "provisional"; grade: string | null; basedOn: number; independent: number; sinceDays: number | null; note: string; weakest: { paper: string; series: string; aStarGap: number } | null };
};
type Data = {
  grades: Record<string, GradeData>;
  officialSeries: OfficialSeries;
  boundarySource: string | null;
  mistakes: Mistake[];
  patterns: { id: string; label: string; n: number }[];
  subjects: { id: string; name: string; qual: string; total: number; counts: Record<string, number>; review: number; missedOpen: number; taughtOpen: number; school: Record<string, number> }[];
  attempts: { id: string; title: string; subject: string; kind: string; marks: number | null; maxMarks: number | null; rating: string | null; unseen: boolean; assisted: boolean; at: string }[];
};

const ORDER = ["retained", "mastered", "secure", "developing", "learning", "unassessed"] as const;
const RATING: Record<string, string> = { all: "all right", most: "most right", half: "about half", little: "very little" };

export default function ALProgress({ workspaceId, data }: { workspaceId: string; data: Data }) {
  return (
    <div className="ax-page">
      <h1 className="ax-h1">Progress</h1>
      <p className="ax-sub">Only what your marked work shows. Watching and reading start the learning; questions are what count.</p>

      {data.subjects.map((s) => {
        const secure = (s.counts.secure ?? 0) + (s.counts.mastered ?? 0) + (s.counts.retained ?? 0);
        const touched = s.total - (s.counts.unassessed ?? 0);
        const covered = (s.school.taught ?? 0) + (s.school.current ?? 0);
        return (
          <section key={s.id} className="ax-prog" data-subject={s.id}>
            <div className="ax-prog-h">
              <span className="ax-dot" aria-hidden /><h2 className="ax-h2">{s.name}</h2><span className="ax-meta">{s.qual}</span>
              <span style={{ flex: 1 }} />
              <Link href={`${alHref(workspaceId, "curriculum")}?s=${s.id}`} className="ax-link">Curriculum</Link>
            </div>
            <div className="ax-stack" role="img" aria-label={`${secure} of ${s.total} secure`}>
              {ORDER.map((k) => <i key={k} data-state={k} style={{ flexGrow: s.counts[k] ?? 0 }} />)}
            </div>
            <dl className="ax-stats">
              <div className="ax-stat"><dt>Secure or better</dt><dd>{secure}<span className="ax-meta"> / {s.total}</span></dd></div>
              <div className="ax-stat"><dt>Started</dt><dd>{touched}</dd></div>
              <div className="ax-stat"><dt>Topics covered at school</dt><dd>{covered}{s.school.missed ? <span className="ax-meta">, {s.school.missed} missed</span> : null}</dd></div>
              <div className="ax-stat"><dt>Due for review</dt><dd>{s.review}</dd></div>
            </dl>
            <p className="ax-note">{ORDER.filter((k) => s.counts[k]).map((k) => `${STATE[k]} ${s.counts[k]}`).join(" · ")}</p>
          </section>
        );
      })}

      <section className="ax-section">
        <div className="ax-section-head"><h2 className="ax-h2">Marked work</h2></div>
        <LogPaper workspaceId={workspaceId} official={data.officialSeries} />
        {data.attempts.length === 0 ? <p className="ax-empty">Nothing marked yet. Your first paper or booklet section will show here.</p> : (
          <ul className="ax-list">
            {data.attempts.map((a) => (
              <li key={a.id} className="ax-li" data-subject={a.subject}>
                <span className="ax-dot" aria-hidden />
                <div className="ax-li-main">
                  <p className="ax-li-t">{a.title}</p>
                  <p className="ax-li-m">
                    {new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    {" · self-marked"}{a.unseen ? "" : " · seen before"}{a.assisted ? " · with help" : ""}
                  </p>
                </div>
                <span className="ax-meta" style={{ fontSize: 15, fontWeight: 600, color: "var(--ax-text)" }}>
                  {a.maxMarks ? `${a.marks}/${a.maxMarks}` : RATING[a.rating ?? ""] ?? ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ax-section">
        <div className="ax-section-head"><h2 className="ax-h2">Where marks went</h2><span className="ax-meta">from papers marked question by question</span></div>
        {data.mistakes.length === 0 ? <p className="ax-empty">Nothing yet. Mark a paper question by question and the parts that lost marks show here, with why.</p> : (
          <>
            {data.patterns.length > 0 && (
              <div className="ax-patterns" aria-label="Most common reasons this month">
                {data.patterns.slice(0, 6).map((p) => <span key={p.id} className="ax-pattern">{p.label} <b>{p.n}</b></span>)}
              </div>
            )}
            <ul className="ax-list">
              {data.mistakes.map((m, i) => (
                <li key={`${m.attempt}-${m.part}-${i}`} className="ax-li" data-subject={m.subject}>
                  <span className="ax-dot" aria-hidden />
                  <div className="ax-li-main">
                    <p className="ax-li-t">{m.paper}, {m.part}{m.categoryLabel ? `: ${m.categoryLabel.toLowerCase()}` : ""}</p>
                    <p className="ax-li-m">{m.objectives.join("; ") || "Objective not mapped"}</p>
                  </div>
                  <span className="ax-meta">−{m.lost} of {m.max}</span>
                  <Link className="ax-quiet ax-quiet--c" href={`${alHref(workspaceId, "flashcards")}?${new URLSearchParams({ front: `${m.paper}, ${m.part}: ${m.text}`.slice(0, 600), origin: `mistake:${m.attempt}:${m.partId}`, ...(m.objectiveId ? { objective: m.objectiveId } : {}) })}#new`}>Make a card</Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="ax-section">
        <div className="ax-section-head"><h2 className="ax-h2">What each topic has</h2><span className="ax-meta">and what it lacks</span></div>
        <Coverage workspaceId={workspaceId} />
      </section>

      <section className="ax-section">
        <div className="ax-section-head"><h2 className="ax-h2">Grades</h2><span className="ax-meta">official past papers only</span></div>
        {data.subjects.map((s) => {
          const g = data.grades[s.id];
          if (!g) return null;
          const e = g.estimate;
          return (
            <div key={s.id} className="ax-grade-block" data-subject={s.id}>
              <div className="ax-prog-h"><span className="ax-dot" aria-hidden /><h3 className="ax-h2">{s.name}</h3>
                {e.status === "provisional" && <span className="ax-grade-big">{e.grade}</span>}
              </div>
              <p className="ax-note" style={{ marginTop: 4 }}>{e.note}{e.weakest && e.status !== "none" ? ` Furthest from A*: ${e.weakest.series} Paper ${e.weakest.paper}, ${e.weakest.aStarGap > 0 ? `${e.weakest.aStarGap} marks short` : "at A*"}.` : ""}</p>
              {g.full.map((f) => <p key={f.series} className="ax-li-t">{f.series}, all papers: {f.total}/{f.max}, grade <b>{f.grade}</b>{f.next ? ` (${f.toNext} marks from ${f.next})` : ""}</p>)}
              {g.papers.length > 0 && (
                <ul className="ax-list">
                  {g.papers.slice(0, 8).map((p) => (
                    <li key={p.id} className="ax-li">
                      <div className="ax-li-main">
                        <p className="ax-li-t">{p.series}, Paper {p.paper}</p>
                        <p className="ax-li-m">{new Date(p.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{p.unseen ? "" : " · seen before"}{p.assisted ? " · with help" : ""}{p.next ? ` · ${p.toNext} marks from ${p.next}` : ""}</p>
                      </div>
                      <span className="ax-meta" style={{ fontSize: 15, fontWeight: 600, color: "var(--ax-text)" }}>{p.marks}/{p.max} · {p.grade}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        {data.boundarySource && <p className="ax-note">Boundaries: the boards&apos; published grade boundaries for each series. They change every series, so a grade here says how a paper would have been graded then, not what you will get.</p>}
      </section>
    </div>
  );
}
