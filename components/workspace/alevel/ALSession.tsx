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
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ExternalLink, X } from "lucide-react";
import type { TaskView } from "@/lib/services/alevel.service";
import { alHref } from "./href";
import { REASON, STATE, key, minutesRange, taskSubject, taskTitle } from "./words";
import ALReview from "./ALReview";
import ALBoard from "./ALBoard";
import NoteBlocks from "./notes/NoteBlocks";
import Widget from "./notes/widgets";
import type { Block } from "@/lib/alevel/notes/parse";
import { categories } from "@/lib/alevel/mistakes";

type Obj = { id: string; code: string; name: string; text: string; points: string[]; guidance: string | null; page: number | null; state: keyof typeof STATE; title: string | null };
type Part = { id: string; label: string; marks: number; text: string; objectives: string[]; mcq?: string };
type PQ = { n: string; parts: Part[]; img?: string; ans?: string };
type Res = { id: string; kind: "paper" | "booklet" | "question"; subject: string; title: string; marks: number | null; minutes: number | null; pages: string | null; questions: number | null; files: { label: string; key: string }[]; provenance: string; answers: boolean; paperQuestions: PQ[] | null; items?: Res[] };
type Source = { title: string; version: string; url: string | null } | null;
type View = {
  id: string; minutes: number | null; spent: number; endedAt: string | null;
  log: { status: string; task: TaskView }[];
  current: { task: TaskView; objectives: Obj[]; resource: Res | null; source: Source; names: Record<string, string>; lab: { id: string; title: string; blurb: string }[]; notes: Record<string, Block[] | null>; pages: Record<string, string | null> } | null;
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
          : resource?.kind === "question"
          ? <Questions key={task.key} workspaceId={workspaceId} sessionId={sessionId} task={task} resource={resource} names={v.current.names} setAction={setAction} />
          : task.kind === "learn" || !resource
          ? <Learn key={task.key} workspaceId={workspaceId} sessionId={sessionId} objectives={objectives} source={v.current.source} lab={v.current.lab} notes={v.current.notes} pages={v.current.pages} subject={task.subject} setAction={setAction} />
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

/**
 * A few questions from the practice papers, one at a time, exactly as
 * printed. Multiple choice is answered by tapping a letter and marked by the
 * app; the rest are worked on paper or the whiteboard, then marked against
 * the worked answer. Each question is recorded on its own, so it is never
 * offered as unseen again.
 */
function Questions({ workspaceId, sessionId, task, resource, names, setAction }: { workspaceId: string; sessionId: string; task: TaskView; resource: Res; names: Record<string, string>; setAction: (a: Action) => void }) {
  const items = resource.items?.length ? resource.items : [resource];
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<"try" | "marked">("try");
  const [got, setGot] = useState<Record<string, Record<string, number>>>({});
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [why, setWhy] = useState<Record<string, Record<string, string>>>({});
  const [seen, setSeen] = useState(false);
  const [helped, setHelped] = useState(false);
  const [locked, setLocked] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [started] = useState(() => Date.now());
  const item = items[i];
  const q = item.paperQuestions?.[0];
  const parts = q?.parts ?? [];
  const mcq = parts.filter((p) => p.mcq);
  const open = parts.filter((p) => !p.mcq);
  const src = (key?: string) => (key ? `/api/workspaces/${workspaceId}/alevel/file?view=1&key=${encodeURIComponent(key)}` : "");

  /* Ask once whether the pictures can be opened, so a locked bucket asks for the password instead of showing broken images. */
  useEffect(() => {
    if (!q?.img) return;
    fetch(`${src(q.img)}&check=1`).then((r) => setLocked(r.status === 403)).catch(() => setLocked(false));
  }, [q?.img]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase === "try") {
      setAction({ label: "Show the answer", run: async () => {
        const left = mcq.filter((p) => !picks[`${item.id}|${p.id}`]);
        if (left.length) { setErr(`Pick an answer for ${left.map((p) => p.label).join(", ")} first.`); return false; }
        setErr(null);
        /* Multiple choice marks itself. */
        setGot((g) => ({ ...g, [item.id]: { ...(g[item.id] ?? {}), ...Object.fromEntries(mcq.map((p) => [p.id, picks[`${item.id}|${p.id}`] === p.mcq ? p.marks : 0])) } }));
        setPhase("marked");
        document.querySelector(".ax-main")?.scrollTo({ top: 0 });
        return false;
      } });
      return;
    }
    const last = i === items.length - 1;
    setAction({ label: last ? "Save and continue" : "Next question", run: async () => {
      const marks = got[item.id] ?? {};
      const left = parts.filter((p) => marks[p.id] == null);
      if (left.length) { setErr(`Mark ${left.map((p) => p.label).join(", ")}.`); return false; }
      setErr(null);
      if (!last) { setI(i + 1); setPhase("try"); document.querySelector(".ax-main")?.scrollTo({ top: 0 }); return false; }
      /* One attempt per question. */
      const each = Math.round((Date.now() - started) / 60_000 / items.length);
      for (const it of items) {
        const res = await fetch(`/api/workspaces/${workspaceId}/alevel/attempts`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resource: it.id, parts: got[it.id] ?? {}, mistakes: why[it.id] ?? {}, unseen: !seen, assisted: helped, sessionId, idem: key(), minutes: each }),
        });
        if (!res.ok) { setErr((await res.json()).error ?? "That didn't save."); return false; }
      }
      return true;
    } });
  }, [phase, i, items, item, parts, mcq, picks, got, why, seen, helped, started, workspaceId, sessionId, setAction]);

  if (!q) return <p className="ax-error">This question couldn&apos;t be opened.</p>;
  const total = items.reduce((n, it) => n + (it.marks ?? 0), 0);
  const scored = items.reduce((n, it) => n + Object.values(got[it.id] ?? {}).reduce((a, b) => a + b, 0), 0);
  return (
    <div className="ax-block">
      <div className="ax-qhead">
        <p className="ax-block-t" style={{ margin: 0 }}>{item.title} · {item.marks} marks{items.length > 1 ? ` · ${i + 1} of ${items.length}` : ""}</p>
        {phase === "marked" && <p className="ax-grid-total"><b>{scored}</b> / {total}</p>}
      </div>
      {locked ? <div className="ax-card"><Unlock onDone={() => setLocked(false)} /></div> : (
        <>
          {locked === false && <img className="ax-qimg" src={src(q.img)} alt={`Question ${q.n}`} />}
          {mcq.length > 0 && (
            <div className="ax-mcqs">
              {mcq.map((p) => {
                const pick = picks[`${item.id}|${p.id}`];
                return (
                  <div key={p.id} className="ax-mcq">
                    <span className="ax-part-l">{p.label.replace(/^\d+/, "")}</span>
                    <div className="ax-pips" role="radiogroup" aria-label={`Answer to ${p.label}`}>
                      {["A", "B", "C", "D"].map((L) => (
                        <button key={L} type="button" role="radio" aria-checked={pick === L} className="ax-pip" disabled={phase === "marked"}
                          data-right={phase === "marked" && L === p.mcq || undefined} data-wrong={phase === "marked" && pick === L && L !== p.mcq || undefined}
                          onClick={() => setPicks({ ...picks, [`${item.id}|${p.id}`]: L })}>{L}</button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {phase === "try" ? (
            <>
              <p className="ax-note">{open.length ? "Work it out here or on paper, then show the answer and mark yourself." : "Pick your answers, then show the answer."}</p>
              {open.length > 0 && <div style={{ marginTop: 12 }}><ALBoard storageKey={`${item.id}`} side={<img className="ax-qimg" src={src(q.img)} alt={`Question ${q.n}`} />} /></div>}
            </>
          ) : (
            <>
              <p className="ax-block-t" style={{ marginTop: 22 }}>Worked answer</p>
              <img className="ax-qimg ax-aimg" src={src(q.ans)} alt={`Worked answer to question ${q.n}`} />
              {open.length > 0 && (
                <MarkGrid questions={[{ n: q.n, parts: open }]} subject={item.subject} names={names}
                  got={got[item.id] ?? {}} setGot={(g) => setGot({ ...got, [item.id]: { ...(got[item.id] ?? {}), ...g } })}
                  why={why[item.id] ?? {}} setWhy={(w) => setWhy({ ...why, [item.id]: w })} onTotal={() => undefined} hideTotal />
              )}
              {i === items.length - 1 && (
                <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
                  <label className="ax-check"><input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} /> I&apos;d seen these questions before</label>
                  <label className="ax-check"><input type="checkbox" checked={helped} onChange={(e) => setHelped(e.target.checked)} /> I used notes or hints while doing them</label>
                </div>
              )}
            </>
          )}
        </>
      )}
      {err && <p className="ax-error" role="alert">{err}</p>}
      <p className="ax-note">{resource.provenance}.</p>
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

/** What each objective asks, as a checklist: its own points, or the statement itself when it has none. */
function checklist(o: Obj): string[] {
  const pts = o.points.map((p) => p.replace(/^\(?[ivx]+\)\s*/i, "").trim()).filter(Boolean);
  return pts.length ? pts : [o.title ?? o.text ?? o.name];
}

/**
 * Learning, then blank-page recall. First the objectives in the board's words
 * and how to learn them. Then they are hidden: write or draw everything you
 * remember, and tick it off against the specification's points. That is
 * self-marked recall evidence; questions come next.
 */
function Learn({ workspaceId, sessionId, objectives, source, lab, notes, pages, subject, setAction }: { workspaceId: string; sessionId: string; objectives: Obj[]; source: Source; lab: { id: string; title: string; blurb: string }[]; notes: Record<string, Block[] | null>; pages: Record<string, string | null>; subject: string; setAction: (a: Action) => void }) {
  const [openLab, setOpenLab] = useState<string | null>(null);
  const withNotes = objectives.filter((o) => notes[o.id]);
  const [step, setStep] = useState<"learn" | "recall" | "check">("learn");
  const [text, setText] = useState("");
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const studied = useRef(false);
  useEffect(() => {
    const exposure = async () => {
      if (studied.current) return true;
      const res = await fetch(`/api/workspaces/${workspaceId}/alevel/study`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objectives: objectives.map((o) => o.id), sessionId, idem: key() }),
      });
      studied.current = res.ok;
      return res.ok;
    };
    if (step === "learn") setAction({ label: "I've studied these", run: async () => { if (await exposure()) { setStep("recall"); document.querySelector(".ax-main")?.scrollTo({ top: 0 }); } return false; } });
    else if (step === "recall") setAction({ label: "Check against the specification", run: async () => { setStep("check"); return false; } });
    else setAction({
      label: "Save and continue",
      run: async () => {
        const scores = Object.fromEntries(objectives.map((o) => {
          const items = checklist(o);
          return [o.id, items.filter((_, i) => ticks[`${o.id}|${i}`]).length / items.length];
        }));
        const res = await fetch(`/api/workspaces/${workspaceId}/alevel/recall`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scores, sessionId, idem: key() }),
        });
        return res.ok;
      },
    });
  }, [step, ticks, workspaceId, sessionId, objectives, setAction]);

  if (step === "learn") {
    const pageHref = (id: string) => pages[id] ? `/workspaces/${workspaceId}/alevel/learn?s=${subject}&p=${encodeURIComponent(pages[id]!)}#${id.replace(/\W/g, "-")}` : null;
    return (
      <>
        <Objectives objectives={objectives} source={source} />
        {withNotes.length < objectives.length && (
          <section className="ax-block ax-card">
            <p className="ax-card-t">{withNotes.length ? "The rest: from your own notes" : "Learn it, then test yourself"}</p>
            <p className="ax-card-m">{withNotes.length ? `There aren't notes here yet for ${objectives.length - withNotes.length === 1 ? "one of these points" : "some of these points"}. Use your class notes or the textbook for ${objectives.length - withNotes.length === 1 ? "it" : "them"}.` : "There aren't notes here for these points yet. Use your class notes or the textbook, one point at a time."} When you&apos;re ready, everything will be hidden and you&apos;ll write down what you remember.</p>
          </section>
        )}
        {withNotes.map((o) => (
          <section key={o.id} className="ax-block ax-learn-notes">
            <p className="ax-block-t">{o.code}{o.title ? `: ${o.title}` : ""}{pageHref(o.id) && <> · <a className="ax-link" href={pageHref(o.id)!} target="_blank" rel="noopener noreferrer">Open on its page</a></>}</p>
            <NoteBlocks blocks={notes[o.id]!} workspaceId={workspaceId} />
          </section>
        ))}
        {lab.map((m) => (
          <section key={m.id} className="ax-block ax-card ax-lablink">
            <p className="ax-card-t">Try it in the laboratory: {m.title}</p>
            <p className="ax-card-m">{m.blurb}</p>
            {openLab === m.id
              ? <div style={{ marginTop: 16 }}><Widget name={`lab-${m.id}`} props={{}} workspaceId={workspaceId} /></div>
              : <div className="ax-row"><button type="button" className="ax-btn" onClick={() => setOpenLab(m.id)}>Open it here</button></div>}
          </section>
        ))}
      </>
    );
  }
  return (
    <>
      <section className="ax-block">
        <p className="ax-block-t">From memory: everything you know about</p>
        <ul className="ax-recall-list">{objectives.map((o) => <li key={o.id}>{o.title ?? `${o.code}`}{o.title ? "" : `: ${o.name.split(":")[0]}`}</li>)}</ul>
        {step === "recall" && <>
          <textarea className="ax-input ax-area" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write it out, or use the board below. Definitions, steps, diagrams, examples." aria-label="What you remember" style={{ marginTop: 12 }} />
          <div style={{ marginTop: 10 }}><ALBoard storageKey={`recall:${objectives.map((o) => o.id).join(",")}`} /></div>
        </>}
      </section>
      {step === "check" && (
        <section className="ax-block">
          {text.trim() && <div className="ax-card"><p className="ax-card-m" style={{ whiteSpace: "pre-wrap", marginTop: 0 }}>{text}</p></div>}
          <p className="ax-block-t" style={{ marginTop: 18 }}>Tick what you got</p>
          {objectives.map((o) => (
            <div key={o.id} className="ax-recall">
              <p className="ax-obj-c">{o.code}</p>
              {checklist(o).map((item, i) => (
                <label key={i} className="ax-check"><input type="checkbox" checked={!!ticks[`${o.id}|${i}`]} onChange={(e) => setTicks({ ...ticks, [`${o.id}|${i}`]: e.target.checked })} /> {item}</label>
              ))}
            </div>
          ))}
          <p className="ax-note">Your own marking, kept as recall evidence. Exam questions show whether you can use it.</p>
        </section>
      )}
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
function MarkGrid({ questions, subject, names, got, setGot, why, setWhy, onTotal, hideTotal = false }: {
  questions: { n: string; parts: Part[] }[]; subject: string; names: Record<string, string>;
  got: Record<string, number>; setGot: (g: Record<string, number>) => void;
  why: Record<string, string>; setWhy: (w: Record<string, string>) => void; onTotal: () => void; hideTotal?: boolean;
}) {
  const parts = questions.flatMap((q) => q.parts);
  const total = parts.reduce((n, p) => n + p.marks, 0);
  const sum = parts.reduce((n, p) => n + (got[p.id] ?? 0), 0);
  const done = parts.filter((p) => got[p.id] != null).length;
  const cats = categories(subject);
  const set = (id: string, m: number) => setGot({ ...got, [id]: m });
  return (
    <div className="ax-grid">
      {!hideTotal && <div className="ax-grid-head">
        <p className="ax-block-t" style={{ margin: 0 }}>Mark each part with the mark scheme</p>
        <p className="ax-grid-total"><b>{sum}</b> / {total}{done < parts.length ? <span className="ax-meta"> · {parts.length - done} to mark</span> : null}</p>
      </div>}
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
      <p className="ax-note">Which objectives each part tests is a suggestion, worked out from the wording.{!hideTotal && <> <button type="button" className="ax-link" onClick={onTotal}>Enter just the total instead</button></>}</p>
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
