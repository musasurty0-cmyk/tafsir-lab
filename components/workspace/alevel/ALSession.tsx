"use client";

/**
 * A study session: one task at a time, in one place, and the next one worked
 * out when this one is done. The student never goes back to Today between
 * tasks.
 *
 *   learn            what the objectives ask, in the board's words; study it
 *                    however works (a lesson, the textbook); "I've studied
 *                    these" records exposure, which is never mastery
 *   check / practise a paper or a booklet section. Do it first, then open
 *   exam / review    the answers, then mark it: a mark out of the total for a
 *                    paper, a rating for a booklet (it has no answers)
 *
 * When the session ends, the summary says only what the evidence shows.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ExternalLink } from "lucide-react";
import type { TaskView } from "@/lib/services/alevel.service";
import { alHref } from "./ALShell";
import { REASON, STATE, key, minutesRange, taskTitle } from "./words";

type Obj = { id: string; code: string; name: string; text: string; points: string[]; guidance: string | null; page: number | null; state: keyof typeof STATE; title: string | null };
type Res = { id: string; kind: "paper" | "booklet"; title: string; marks: number | null; minutes: number | null; pages: string | null; questions: number | null; files: { label: string; key: string }[]; provenance: string; answers: boolean };
type View = {
  id: string; minutes: number | null; spent: number; endedAt: string | null;
  log: { status: string; task: TaskView }[];
  current: { task: TaskView; objectives: Obj[]; resource: Res | null; source: { title: string; version: string; url: string | null } | null } | null;
};
type Summary = { done: number; skipped: number; studied: number; attempts: { title: string; marks: number | null; maxMarks: number | null; kind: string }[]; secure: string[]; minutes: number };

const RATINGS = [
  { v: "all", label: "All right" }, { v: "most", label: "Most right" }, { v: "half", label: "About half" }, { v: "little", label: "Very little" },
];

export default function ALSession({ workspaceId, sessionId }: { workspaceId: string; sessionId: string }) {
  const base = `/api/workspaces/${workspaceId}/alevel`;
  const [v, setV] = useState<View | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  async function advance(status: "done" | "skipped" | "stop") {
    if (!v?.current) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`${base}/sessions/${sessionId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: v.current.task.key, status }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "That didn't save.");
      if (status === "stop") await fetch(`${base}/sessions/${sessionId}`, { method: "DELETE" });
      await load();
      window.scrollTo({ top: 0 });
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function end() {
    setBusy(true);
    await fetch(`${base}/sessions/${sessionId}`, { method: "DELETE" });
    await load();
    setBusy(false);
  }

  if (error && !v) return <p className="lit-error" role="alert">{error}</p>;
  if (!v) return <p className="lit-hint">Opening…</p>;

  if (!v.current) return <SessionDone workspaceId={workspaceId} summary={summary} />;

  const { task, objectives, resource } = v.current;
  const doneCount = v.log.filter((e) => e.status === "done").length;
  return (
    <div className="al-session">
      <div className="al-session-top">
        <Link href={alHref(workspaceId, "today")} className="lit-more">Today</Link>
        <span className="lit-count">
          {doneCount ? `${doneCount} done · ` : ""}{v.minutes ? `${v.spent} of ${v.minutes} min planned` : `${v.spent} min so far`}
        </span>
        <span className="lit-spacer" />
        <button type="button" className="lit-link-btn" disabled={busy} onClick={() => void end()}>End session</button>
      </div>

      <p className="lit-k">{task.subjectName} · {task.unitCode} · {REASON[task.reason]}</p>
      <h1 className="lit-h1 al-task-h">{taskTitle(task)}</h1>
      <p className="lit-lede">{task.why} <span className="al-time-inline">{minutesRange(task.minutes)}</span></p>

      {task.kind === "learn" || !resource
        ? <Learn workspaceId={workspaceId} sessionId={sessionId} objectives={objectives} source={v.current.source} busy={busy} onDone={() => void advance("done")} />
        : <Work workspaceId={workspaceId} sessionId={sessionId} task={task} resource={resource} objectives={objectives} busy={busy} onDone={() => void advance("done")} />}

      {error && <p className="lit-error" role="alert">{error}</p>}
      <div className="al-session-foot">
        <button type="button" className="lit-link-btn" disabled={busy} onClick={() => void advance("skipped")}>Skip this task</button>
      </div>
    </div>
  );
}

function Objectives({ objectives, source }: { objectives: Obj[]; source?: Source }) {
  return (
    <section className="al-objs" aria-label="What this covers">
      <ul className="al-obj-list">
        {objectives.map((o) => (
          <li key={o.id} className="al-obj">
            <p className="al-obj-code">{o.code} <span className="al-state" data-state={o.state}>{STATE[o.state]}</span></p>
            {o.title && <p className="al-obj-t">{o.title}</p>}
            {o.text && <p className="al-obj-text">{o.text}</p>}
            {o.points.length > 0 && <ul className="al-points">{o.points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
            {o.guidance && <p className="al-obj-g">{o.guidance}</p>}
          </li>
        ))}
      </ul>
      {source && (
        <p className="lit-hint">
          Wording from the {source.title}, {source.version}
          {objectives[0]?.page ? `, page ${objectives[0].page}` : ""}.
          {source.url && <> <a className="lit-more" href={source.url} target="_blank" rel="noopener noreferrer">Specification <ExternalLink size={12} aria-hidden /></a></>}
        </p>
      )}
    </section>
  );
}

type Source = { title: string; version: string; url: string | null } | null;

function Learn({ workspaceId, sessionId, objectives, source, busy, onDone }: { workspaceId: string; sessionId: string; objectives: Obj[]; source: Source; busy: boolean; onDone: () => void }) {
  const [sure, setSure] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function studied() {
    setSaving(true); setErr(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/alevel/study`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ objectives: objectives.map((o) => o.id), confidence: sure, sessionId, idem: key() }),
    });
    setSaving(false);
    if (!res.ok) { setErr((await res.json()).error ?? "That didn't save."); return; }
    onDone();
  }
  return (
    <>
      <Objectives objectives={objectives} source={source} />
      <section className="al-panel">
        <p className="al-panel-t">How to learn it</p>
        <p className="al-panel-m">
          Learn these from your lesson notes, your textbook or a video lesson, one at a time. Then close everything and try to explain each one, or do an example, from memory.
          No video is linked to these yet.
        </p>
        <div className="al-sure">
          {objectives.map((o) => (
            <div key={o.id} className="al-sure-row">
              <span className="al-sure-n">{o.title ?? o.code}</span>
              <div className="al-seg al-seg--sm" role="radiogroup" aria-label={`How sure for ${o.code}`}>
                {[{ v: 0, l: "Not yet" }, { v: 0.5, l: "Partly" }, { v: 1, l: "Sure" }].map((x) => (
                  <button key={x.v} type="button" role="radio" aria-checked={sure[o.id] === x.v} className="al-seg-b" onClick={() => setSure({ ...sure, [o.id]: x.v })}>{x.l}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="lit-hint">How sure you feel is kept as a note to yourself. It doesn&apos;t count as evidence: questions do, and they come next.</p>
        <div className="lit-row">
          <button type="button" className="lit-primary" disabled={busy || saving} onClick={() => void studied()}>{saving ? "Saving…" : "I've studied these"}</button>
        </div>
        {err && <p className="lit-error" role="alert">{err}</p>}
      </section>
    </>
  );
}

function FileLink({ workspaceId, file, onLocked }: { workspaceId: string; file: { label: string; key: string }; onLocked: () => void }) {
  async function open(e: React.MouseEvent) {
    e.preventDefault();
    const url = `/api/workspaces/${workspaceId}/alevel/file?view=1&key=${encodeURIComponent(file.key)}`;
    /* Check the gate first, so a locked file asks for the password instead of opening an error tab. */
    const res = await fetch(`${url}&check=1`);
    if (res.status === 403) { onLocked(); return; }
    if (!res.ok) { window.alert(await res.text().catch(() => "That file couldn't be opened.")); return; }
    window.open(url, "_blank", "noopener");
  }
  return <a href="#" className="lit-soft al-file" onClick={(e) => void open(e)}>{file.label} <ExternalLink size={13} aria-hidden /></a>;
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
    <form className="al-unlock" onSubmit={(e) => void go(e)}>
      <p className="al-panel-m">Your papers are private. Enter your papers password once on this device.</p>
      <div className="lit-row">
        <input className="lit-input al-unlock-in" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoComplete="current-password" />
        <button type="submit" className="lit-soft">Unlock</button>
      </div>
      {err && <p className="lit-error" role="alert">{err}</p>}
    </form>
  );
}

function Work({ workspaceId, sessionId, task, resource, objectives, busy, onDone }: { workspaceId: string; sessionId: string; task: TaskView; resource: Res; objectives: Obj[]; busy: boolean; onDone: () => void }) {
  const [phase, setPhase] = useState<"do" | "mark">("do");
  const [locked, setLocked] = useState(false);
  const [marks, setMarks] = useState("");
  const [rating, setRating] = useState<string | null>(null);
  const [seen, setSeen] = useState(false);
  const [helped, setHelped] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [started] = useState(() => Date.now());
  const paper = resource.files.find((f) => f.label === "Paper" || f.label === "Booklet") ?? resource.files[0];
  const answers = resource.files.filter((f) => f !== paper);
  const max = resource.marks ?? 0;

  async function save() {
    setErr(null);
    const n = Number(marks);
    if (resource.kind === "paper" && (!marks.trim() || !Number.isFinite(n) || n < 0 || n > max)) { setErr(`Enter your mark, from 0 to ${max}.`); return; }
    if (resource.kind === "booklet" && !rating) { setErr("Say how it went."); return; }
    setSaving(true);
    const res = await fetch(`/api/workspaces/${workspaceId}/alevel/attempts`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resource: resource.id, marks: resource.kind === "paper" ? n : undefined, rating: rating ?? undefined,
        unseen: !seen, assisted: helped, focus: task.focus, sessionId, idem: key(),
        minutes: Math.round((Date.now() - started) / 60_000),
      }),
    });
    setSaving(false);
    if (!res.ok) { setErr((await res.json()).error ?? "That didn't save."); return; }
    onDone();
  }

  return (
    <>
      <section className="al-panel al-res">
        <p className="al-panel-t">{resource.title}</p>
        <p className="al-panel-m">
          {resource.kind === "paper" ? `${resource.marks ?? "?"} marks${resource.minutes ? `, about ${resource.minutes} minutes` : ""}.` : resource.pages ? `For this chapter: ${resource.pages}.` : ""}
          {" "}{resource.provenance}.
        </p>
        {locked ? <Unlock onDone={() => setLocked(false)} /> : (
          <div className="lit-row">
            {paper && <FileLink workspaceId={workspaceId} file={paper} onLocked={() => setLocked(true)} />}
            {phase === "mark" && answers.map((f) => <FileLink key={f.key} workspaceId={workspaceId} file={f} onLocked={() => setLocked(true)} />)}
          </div>
        )}
        {phase === "do" ? (
          <>
            <p className="lit-hint">
              {resource.kind === "paper" ? "Do it without notes, in the time if you can, on paper or a whiteboard. The answers open once you've finished." : "Work through the questions for this chapter. The booklet has no answers, so check with your worked solutions or your tutor where you can."}
            </p>
            <div className="lit-row"><button type="button" className="lit-primary" onClick={() => setPhase("mark")}>I&apos;ve finished</button></div>
          </>
        ) : (
          <div className="al-mark">
            {resource.kind === "paper" ? (
              <label className="lit-field al-marks">
                <span>Your mark{answers.length ? ", using the mark scheme" : ""}</span>
                <span className="al-marks-row"><input className="lit-input" inputMode="decimal" value={marks} onChange={(e) => setMarks(e.target.value)} aria-label="Marks" /> <span>out of {max}</span></span>
              </label>
            ) : (
              <div className="lit-field">
                <span>How did it go?</span>
                <div className="al-seg" role="radiogroup" aria-label="How it went">
                  {RATINGS.map((x) => <button key={x.v} type="button" role="radio" aria-checked={rating === x.v} className="al-seg-b" onClick={() => setRating(x.v)}>{x.label}</button>)}
                </div>
              </div>
            )}
            <label className="al-check"><input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} /> I&apos;d seen these questions before</label>
            <label className="al-check"><input type="checkbox" checked={helped} onChange={(e) => setHelped(e.target.checked)} /> I used notes, hints or the answers while doing it</label>
            <div className="lit-row">
              <button type="button" className="lit-primary" disabled={busy || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save and continue"}</button>
            </div>
          </div>
        )}
        {err && <p className="lit-error" role="alert">{err}</p>}
      </section>
      <details className="al-details">
        <summary>What this covers ({objectives.length})</summary>
        <Objectives objectives={objectives} />
      </details>
    </>
  );
}

function SessionDone({ workspaceId, summary }: { workspaceId: string; summary: Summary | null }) {
  const lines: string[] = [];
  if (summary) {
    for (const a of summary.attempts) lines.push(a.maxMarks ? `${a.title}: ${a.marks} out of ${a.maxMarks}.` : `${a.title}: practised.`);
    if (summary.studied) lines.push(`${summary.studied} ${summary.studied === 1 ? "objective" : "objectives"} studied for the first time.`);
    if (summary.secure.length) lines.push(`Secure now: ${summary.secure.slice(0, 4).join("; ")}${summary.secure.length > 4 ? ` and ${summary.secure.length - 4} more` : ""}.`);
  }
  return (
    <div className="al-session">
      <h1 className="lit-h1">Session complete.</h1>
      {summary && <p className="lit-lede">{summary.done} {summary.done === 1 ? "task" : "tasks"} done{summary.skipped ? `, ${summary.skipped} skipped` : ""}, {summary.minutes} min.</p>}
      {lines.length > 0 ? <ul className="al-done">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul> : <p className="lit-empty">Nothing was marked this time, so there&apos;s nothing new to show yet.</p>}
      <div className="lit-row">
        <Link href={alHref(workspaceId, "today")} className="lit-primary lit-primary--link">Back to Today</Link>
        <Link href={alHref(workspaceId, "progress")} className="lit-more">See progress <ArrowRight size={14} aria-hidden /></Link>
      </div>
    </div>
  );
}
