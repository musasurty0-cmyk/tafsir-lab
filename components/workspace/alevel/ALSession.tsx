"use client";

/**
 * A study session, the way a lesson app runs one: a progress bar across the
 * top, one task in a narrow column, and a Continue bar along the bottom.
 * The next task is worked out when this one is done; the student never goes
 * back to Today between tasks.
 *
 *   learn            what the objectives ask, in the board's words; study it
 *                    however works; "I've studied these" records exposure,
 *                    which is never mastery
 *   check / practise a paper or a booklet section. Do it first, then open
 *   exam / review    the answers, then mark it: a mark out of the total for a
 *                    paper, a rating for a booklet (it has no answers)
 *
 * When the session ends, the summary says only what the evidence shows.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ExternalLink, X } from "lucide-react";
import type { TaskView } from "@/lib/services/alevel.service";
import { alHref } from "./href";
import { REASON, STATE, key, minutesRange, taskSubject, taskTitle } from "./words";
import ALReview from "./ALReview";
import { categories } from "@/lib/alevel/mistakes";

type Obj = { id: string; code: string; name: string; text: string; points: string[]; guidance: string | null; page: number | null; state: keyof typeof STATE; title: string | null };
type Part = { id: string; label: string; marks: number; text: string; objectives: string[] };
type Res = { id: string; kind: "paper" | "booklet"; subject: string; title: string; marks: number | null; minutes: number | null; pages: string | null; questions: number | null; files: { label: string; key: string }[]; provenance: string; answers: boolean; paperQuestions: { n: string; parts: Part[] }[] | null };
type Source = { title: string; version: string; url: string | null } | null;
type View = {
  id: string; minutes: number | null; spent: number; endedAt: string | null;
  log: { status: string; task: TaskView }[];
  current: { task: TaskView; objectives: Obj[]; resource: Res | null; source: Source; names: Record<string, string> } | null;
};
type Summary = { done: number; skipped: number; studied: number; attempts: { title: string; marks: number | null; maxMarks: number | null; kind: string }[]; secure: string[]; minutes: number };

const RATINGS = [
  { v: "all", label: "All right" }, { v: "most", label: "Most right" }, { v: "half", label: "About half" }, { v: "little", label: "Very little" },
];

/** What the bottom bar's button does for the task on screen. */
type Action = { label: string; run: () => Promise<boolean> } | null;

export default function ALSession({ workspaceId, sessionId }: { workspaceId: string; sessionId: string }) {
  const base = `/api/workspaces/${workspaceId}/alevel`;
  const [v, setV] = useState<View | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<Action>(null);

  const load = useCallback(async () => {
    const res = await fetch(`${base}/sessions/${sessionId}`);
    const j = await res.json();
    if (!res.ok) { setError(j.error ?? "This session couldn't be opened."); return; }
    setV(j);
    if (!j.current) {
      const s = await fetch(`${base}/sessions/${sessionId}/summary`);
      if (s.ok) setSummary(await s.json());
    }
  }, [base, sessionId]);
  useEffect(() => { void load(); }, [load]);

  async function advance(status: "done" | "skipped") {
    if (!v?.current) return;
    setBusy(true); setError(null);
    try {
      if (status === "done" && action) {
        const ok = await action.run();
        if (!ok) return;
      }
      const res = await fetch(`${base}/sessions/${sessionId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: v.current.task.key, status }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "That didn't save.");
      setAction(null);
      await load();
      document.querySelector(".ax-main")?.scrollTo({ top: 0 });
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function end() {
    setBusy(true);
    await fetch(`${base}/sessions/${sessionId}`, { method: "DELETE" });
    await load();
    setBusy(false);
  }

  if (error && !v) return <div className="ax-page"><p className="ax-error" role="alert">{error}</p></div>;
  if (!v) return <div className="ax-page"><p className="ax-meta">Opening…</p></div>;
  if (!v.current) return <SessionDone workspaceId={workspaceId} summary={summary} subject={v.log.at(-1)?.task.subject ?? "maths"} />;

  const { task, objectives, resource } = v.current;
  const pct = v.minutes ? Math.min(100, (v.spent / v.minutes) * 100) : Math.min(100, v.log.filter((e) => e.status !== "doing").length * 20);
  return (
    <div className="ax-session" data-subject={taskSubject(task)}>
      <div className="ax-sess-top">
        <Link href={alHref(workspaceId, "today")} className="ax-quiet" aria-label="Back to Today"><X size={18} aria-hidden /></Link>
        <div className="ax-progress" aria-label={v.minutes ? `${v.spent} of ${v.minutes} minutes` : "Session"}><i style={{ width: `${Math.max(4, pct)}%` }} /></div>
        <button type="button" className="ax-quiet" disabled={busy} onClick={() => void end()}>End</button>
      </div>

      <div className="ax-lesson">
        <p className="ax-lesson-k">{task.kind === "cards" ? "Flashcards · due today" : `${task.subjectName} · ${task.unitCode} · ${REASON[task.reason]}`}</p>
        <h1 className="ax-lesson-h">{taskTitle(task)}</h1>
        <p className="ax-lesson-why">{task.why} {minutesRange(task.minutes)}.</p>

        {task.kind === "cards"
          ? <Cards key={task.key} workspaceId={workspaceId} setAction={setAction} />
          : task.kind === "learn" || !resource
          ? <Learn key={task.key} workspaceId={workspaceId} sessionId={sessionId} objectives={objectives} source={v.current.source} setAction={setAction} />
          : <Work key={task.key} workspaceId={workspaceId} sessionId={sessionId} task={task} resource={resource} objectives={objectives} names={v.current.names} setAction={setAction} />}

        {error && <p className="ax-error" role="alert">{error}</p>}
        <div className="ax-foot">
          <button type="button" className="ax-quiet" disabled={busy} onClick={() => void advance("skipped")}>Skip</button>
          <button type="button" className="ax-btn" disabled={busy || !action} onClick={() => void advance("done")}>
            {busy ? "Saving…" : action?.label ?? "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Due flashcards inside a session: review them, then carry on (or carry on early). */
function Cards({ workspaceId, setAction }: { workspaceId: string; setAction: (a: Action) => void }) {
  useEffect(() => { setAction({ label: "Finish for now", run: async () => true }); }, [setAction]);
  return (
    <div className="ax-block">
      <ALReview workspaceId={workspaceId} onDone={() => setAction({ label: "Continue", run: async () => true })} />
    </div>
  );
}

function Objectives({ objectives, source }: { objectives: Obj[]; source?: Source }) {
  return (
    <section className="ax-block" aria-label="What this covers">
      <p className="ax-block-t">What the specification asks</p>
      <ul className="ax-objs">
        {objectives.map((o) => (
          <li key={o.id}>
            <p className="ax-obj-c">{o.code} <span className="ax-state" data-state={o.state}>{STATE[o.state]}</span></p>
            {o.title && <p className="ax-obj-t">{o.title}</p>}
            {o.text && <p className="ax-obj-x">{o.text}</p>}
            {o.points.length > 0 && <ul className="ax-points">{o.points.map((p, i) => <li key={i}>{p.replace(/^\(?[ivx]+\)\s*/i, "")}</li>)}</ul>}
            {o.guidance && <p className="ax-obj-g">{o.guidance}</p>}
          </li>
        ))}
      </ul>
      {source && (
        <p className="ax-note">
          From the {source.title}, {source.version}{objectives[0]?.page ? `, page ${objectives[0].page}` : ""}.{" "}
          {source.url && <a className="ax-link" href={source.url} target="_blank" rel="noopener noreferrer">Specification <ExternalLink size={12} aria-hidden /></a>}
        </p>
      )}
    </section>
  );
}

function Learn({ workspaceId, sessionId, objectives, source, setAction }: { workspaceId: string; sessionId: string; objectives: Obj[]; source: Source; setAction: (a: Action) => void }) {
  const [sure, setSure] = useState<Record<string, number>>({});
  useEffect(() => {
    setAction({
      label: "I've studied these",
      run: async () => {
        const res = await fetch(`/api/workspaces/${workspaceId}/alevel/study`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ objectives: objectives.map((o) => o.id), confidence: sure, sessionId, idem: key() }),
        });
        return res.ok;
      },
    });
  }, [workspaceId, sessionId, objectives, sure, setAction]);
  return (
    <>
      <Objectives objectives={objectives} source={source} />
      <section className="ax-block ax-card">
        <p className="ax-card-t">Learn it, then test yourself</p>
        <p className="ax-card-m">Use your lesson notes, the textbook or a video lesson, one objective at a time. Then close everything and explain each one, or do an example, from memory. No video is linked to these yet.</p>
      </section>
      <section className="ax-block">
        <p className="ax-block-t">From memory, how did it go?</p>
        <div className="ax-sure">
          {objectives.map((o) => (
            <div key={o.id} className="ax-sure-row">
              <span className="ax-sure-n">{o.title ?? o.name}</span>
              <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label={`How it went: ${o.code}`}>
                {[{ v: 0, l: "Couldn't yet" }, { v: 0.5, l: "Partly" }, { v: 1, l: "I could" }].map((x) => (
                  <button key={x.v} type="button" role="radio" aria-checked={sure[o.id] === x.v} className="ax-choice" onClick={() => setSure({ ...sure, [o.id]: x.v })}>{x.l}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="ax-note">This stays a note to yourself, not evidence. Questions are evidence, and they come next.</p>
      </section>
    </>
  );
}

function FileLink({ workspaceId, file, onLocked }: { workspaceId: string; file: { label: string; key: string }; onLocked: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  async function open(e: React.MouseEvent) {
    e.preventDefault(); setErr(null);
    const url = `/api/workspaces/${workspaceId}/alevel/file?view=1&key=${encodeURIComponent(file.key)}`;
    /* Ask first, so a locked file asks for the password instead of opening an error tab. */
    const res = await fetch(`${url}&check=1`);
    if (res.status === 403) { onLocked(); return; }
    if (!res.ok) { setErr(await res.text().catch(() => "That file couldn't be opened.")); return; }
    window.open(url, "_blank", "noopener");
  }
  return (
    <>
      <a href="#" className="ax-file" onClick={(e) => void open(e)}>{file.label} <ExternalLink size={13} aria-hidden /></a>
      {err && <p className="ax-error">{err}</p>}
    </>
  );
}

function Unlock({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/dunya/unlock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (res.ok) onDone(); else setErr((await res.json()).error ?? "That password isn't right.");
  }
  return (
    <form onSubmit={(e) => void go(e)}>
      <p className="ax-card-m">Your papers are private. Enter your papers password once on this device.</p>
      <div className="ax-row">
        <input className="ax-input" style={{ maxWidth: 240, background: "var(--ax-bg)" }} type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoComplete="current-password" />
        <button type="submit" className="ax-btn ax-btn--ink">Unlock</button>
      </div>
      {err && <p className="ax-error" role="alert">{err}</p>}
    </form>
  );
}

function Work({ workspaceId, sessionId, task, resource, objectives, names, setAction }: { workspaceId: string; sessionId: string; task: TaskView; resource: Res; objectives: Obj[]; names: Record<string, string>; setAction: (a: Action) => void }) {
  const byQuestion = resource.kind === "paper" && !!resource.paperQuestions?.length;
  const [perPart, setPerPart] = useState(byQuestion);
  const [got, setGot] = useState<Record<string, number>>({});
  const [why, setWhy] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<"do" | "mark">("do");
  const [locked, setLocked] = useState(false);
  const [marks, setMarks] = useState("");
  const [rating, setRating] = useState<string | null>(null);
  const [seen, setSeen] = useState(false);
  const [helped, setHelped] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [started] = useState(() => Date.now());
  const paper = resource.files.find((f) => f.label === "Paper" || f.label === "Booklet") ?? resource.files[0];
  const answers = resource.files.filter((f) => f !== paper);
  const max = resource.marks ?? 0;

  useEffect(() => {
    if (phase === "do") {
      setAction({ label: "I've finished", run: async () => { setPhase("mark"); return false; } });
      return;
    }
    setAction({
      label: "Save and continue",
      run: async () => {
        setErr(null);
        const n = Number(marks);
        const all = resource.paperQuestions?.flatMap((q) => q.parts) ?? [];
        if (perPart) {
          const left = all.filter((p) => got[p.id] == null);
          if (left.length) { setErr(`Mark every part (${left.length} left: ${left.slice(0, 4).map((p) => p.label).join(", ")}${left.length > 4 ? "…" : ""}), or enter just the total.`); return false; }
        } else if (resource.kind === "paper" && (!marks.trim() || !Number.isFinite(n) || n < 0 || n > max)) { setErr(`Enter your mark, from 0 to ${max}.`); return false; }
        if (resource.kind === "booklet" && !rating) { setErr("Say how it went."); return false; }
        const res = await fetch(`/api/workspaces/${workspaceId}/alevel/attempts`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            resource: resource.id, rating: rating ?? undefined,
            ...(perPart ? { parts: got, mistakes: why } : { marks: resource.kind === "paper" ? n : undefined }),
            unseen: !seen, assisted: helped, focus: task.focus, sessionId, idem: key(),
            minutes: Math.round((Date.now() - started) / 60_000),
          }),
        });
        if (!res.ok) { setErr((await res.json()).error ?? "That didn't save."); return false; }
        return true;
      },
    });
  }, [phase, marks, rating, seen, helped, resource, max, task.focus, workspaceId, sessionId, started, setAction, perPart, got, why]);

  return (
    <>
      <section className="ax-block ax-card">
        <p className="ax-card-t">{resource.title}</p>
        <p className="ax-card-m">
          {resource.kind === "paper" ? `${resource.marks ?? "?"} marks${resource.minutes ? `, about ${resource.minutes} minutes` : ""}. ` : resource.pages ? `For this chapter: ${resource.pages}. ` : ""}
          {resource.provenance}.
        </p>
        {locked ? <div className="ax-row"><Unlock onDone={() => setLocked(false)} /></div> : (
          <div className="ax-row">
            {paper && <FileLink workspaceId={workspaceId} file={paper} onLocked={() => setLocked(true)} />}
            {phase === "mark" && answers.map((f) => <FileLink key={f.key} workspaceId={workspaceId} file={f} onLocked={() => setLocked(true)} />)}
          </div>
        )}
      </section>

      {phase === "do" ? (
        <p className="ax-note">
          {resource.kind === "paper"
            ? "Do it without notes, in the time if you can, on paper or a whiteboard. The answers open once you've finished."
            : "Work through the questions for this chapter. The booklet has no answers, so check against worked solutions or with your teacher where you can."}
        </p>
      ) : (
        <section className="ax-block">
          {resource.kind === "paper" && perPart ? (
            <MarkGrid questions={resource.paperQuestions!} subject={resource.subject} names={names} got={got} setGot={setGot} why={why} setWhy={setWhy} onTotal={() => setPerPart(false)} />
          ) : resource.kind === "paper" ? (
            <>
              <p className="ax-block-t">Your mark{answers.length ? ", using the mark scheme" : ""}</p>
              <div className="ax-marks"><input className="ax-input" inputMode="decimal" value={marks} onChange={(e) => setMarks(e.target.value)} aria-label="Marks" autoFocus /> <span>out of {max}</span></div>
              {byQuestion && <button type="button" className="ax-quiet" style={{ marginTop: 10 }} onClick={() => setPerPart(true)}>Mark question by question instead</button>}
            </>
          ) : (
            <>
              <p className="ax-block-t">How did it go?</p>
              <div className="ax-choices" role="radiogroup" aria-label="How it went">
                {RATINGS.map((x) => <button key={x.v} type="button" role="radio" aria-checked={rating === x.v} className="ax-choice" onClick={() => setRating(x.v)}>{x.label}</button>)}
              </div>
            </>
          )}
          <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
            <label className="ax-check"><input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} /> I&apos;d seen these questions before</label>
            <label className="ax-check"><input type="checkbox" checked={helped} onChange={(e) => setHelped(e.target.checked)} /> I used notes, hints or the answers while doing it</label>
          </div>
          {err && <p className="ax-error" role="alert">{err}</p>}
        </section>
      )}

      <details className="ax-block">
        <summary className="ax-block-t" style={{ cursor: "pointer" }}>What this covers ({objectives.length})</summary>
        <Objectives objectives={objectives} />
      </details>
    </>
  );
}

/**
 * Marking a paper question by question: tap the marks for each part (a
 * number for long ones), and say why marks were lost if you like. Each part
 * becomes evidence for the objectives it tests, so one paper tells apart
 * what is secure from what isn't.
 */
function MarkGrid({ questions, subject, names, got, setGot, why, setWhy, onTotal }: {
  questions: { n: string; parts: Part[] }[]; subject: string; names: Record<string, string>;
  got: Record<string, number>; setGot: (g: Record<string, number>) => void;
  why: Record<string, string>; setWhy: (w: Record<string, string>) => void; onTotal: () => void;
}) {
  const parts = questions.flatMap((q) => q.parts);
  const total = parts.reduce((n, p) => n + p.marks, 0);
  const sum = parts.reduce((n, p) => n + (got[p.id] ?? 0), 0);
  const done = parts.filter((p) => got[p.id] != null).length;
  const cats = categories(subject);
  const set = (id: string, m: number) => setGot({ ...got, [id]: m });
  return (
    <div className="ax-grid">
      <div className="ax-grid-head">
        <p className="ax-block-t" style={{ margin: 0 }}>Mark each part with the mark scheme</p>
        <p className="ax-grid-total"><b>{sum}</b> / {total}{done < parts.length ? <span className="ax-meta"> · {parts.length - done} to mark</span> : null}</p>
      </div>
      {questions.map((q) => {
        const full = q.parts.every((p) => got[p.id] === p.marks);
        return (
          <section key={q.n} className="ax-q">
            <div className="ax-q-head">
              <p className="ax-q-n">Question {q.n}</p>
              {!full && <button type="button" className="ax-quiet" onClick={() => setGot({ ...got, ...Object.fromEntries(q.parts.map((p) => [p.id, p.marks])) })}>All correct</button>}
            </div>
            {q.parts.map((p) => {
              const m = got[p.id];
              const lost = m != null && m < p.marks;
              return (
                <div key={p.id} className="ax-part" data-lost={lost || undefined}>
                  <div className="ax-part-main">
                    <p className="ax-part-l">{p.label.replace(/^\d+/, "")}<span className="ax-part-x">{p.text}</span></p>
                    {p.objectives.length > 0 && <p className="ax-part-o">{p.objectives.map((o) => names[o] ?? o).join("; ")}</p>}
                  </div>
                  {p.marks <= 6 ? (
                    <div className="ax-pips" role="radiogroup" aria-label={`Marks for ${p.label}`}>
                      {Array.from({ length: p.marks + 1 }, (_, k) => (
                        <button key={k} type="button" role="radio" aria-checked={m === k} className="ax-pip" onClick={() => set(p.id, k)}>{k}</button>
                      ))}
                    </div>
                  ) : (
                    <span className="ax-part-num">
                      <input className="ax-input" inputMode="numeric" value={m ?? ""} aria-label={`Marks for ${p.label}`}
                        onChange={(e) => { const v = e.target.value.trim(); const n = Number(v); if (!v) { const g = { ...got }; delete g[p.id]; setGot(g); } else if (Number.isFinite(n) && n >= 0 && n <= p.marks) set(p.id, Math.round(n)); }} />
                      <span className="ax-meta">/ {p.marks}</span>
                    </span>
                  )}
                  {lost && (
                    <select className="ax-select ax-why" aria-label={`Why marks were lost on ${p.label}`} value={why[p.id] ?? ""} onChange={(e) => setWhy({ ...why, [p.id]: e.target.value })}>
                      <option value="">Why? (optional)</option>
                      {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
      <p className="ax-note">Which objectives each part tests is a suggestion, worked out from the wording. <button type="button" className="ax-link" onClick={onTotal}>Enter just the total instead</button></p>
    </div>
  );
}

function SessionDone({ workspaceId, summary, subject }: { workspaceId: string; summary: Summary | null; subject: string }) {
  const lines: string[] = [];
  if (summary) {
    for (const a of summary.attempts) lines.push(a.maxMarks ? `${a.title}: ${a.marks} out of ${a.maxMarks}.` : `${a.title}: practised.`);
    if (summary.studied) lines.push(`${summary.studied} ${summary.studied === 1 ? "objective" : "objectives"} studied for the first time.`);
    if (summary.secure.length) lines.push(`Secure now: ${summary.secure.slice(0, 4).join("; ")}${summary.secure.length > 4 ? ` and ${summary.secure.length - 4} more` : ""}.`);
  }
  return (
    <div className="ax-lesson" data-subject={subject}>
      <h1 className="ax-lesson-h">Session complete</h1>
      {summary && <p className="ax-lesson-why">{summary.done} {summary.done === 1 ? "task" : "tasks"} done{summary.skipped ? `, ${summary.skipped} skipped` : ""}, {summary.minutes} minutes.</p>}
      {lines.length > 0 ? <ul className="ax-done-list">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul> : <p className="ax-note">Nothing was marked this time, so there&apos;s nothing new to show yet.</p>}
      <div className="ax-row" style={{ marginTop: 28 }}>
        <Link href={alHref(workspaceId, "today")} className="ax-btn">Back to Today</Link>
        <Link href={alHref(workspaceId, "progress")} className="ax-link">See progress <ArrowRight size={14} aria-hidden /></Link>
      </div>
    </div>
  );
}
