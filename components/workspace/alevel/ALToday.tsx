"use client";

/**
 * Today: one thing to do and one button to start it. Below it, the rest of
 * the day's plan, each line with its reason; below that, the three subjects.
 * Time and energy change the plan in place; the plan itself is never
 * something to manage.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { TaskView } from "@/lib/services/alevel.service";
import type { Energy } from "@/lib/alevel/scheduler";
import { alHref } from "./href";
import Glyph from "./Glyph";
import { REASON, coverLine, minutesRange, taskSubject, taskTitle, teacherName } from "./words";

type Today = {
  prefs: { minutes: number | null; energy: Energy; mode: string; subject: string | null };
  plan: TaskView[];
  minutes: number;
  others: TaskView[];
  session: { id: string; task: TaskView; done: number } | null;
  subjects: {
    id: string; name: string; qual: string; total: number; counts: Record<string, number>;
    review: number; missedOpen: number; taughtOpen: number; positioned: boolean;
    teachers: { id: string; name: string; unit: { id: string; code: string; title: string } | null }[];
  }[];
  setup: boolean;
};

const TIMES: { v: string; label: string }[] = [
  { v: "15", label: "15 minutes" }, { v: "30", label: "30 minutes" }, { v: "60", label: "1 hour" }, { v: "90", label: "1½ hours" },
  { v: "120", label: "2 hours" }, { v: "180", label: "3 hours" }, { v: "open", label: "No time limit" },
];
const ENERGY: { v: Energy; label: string }[] = [{ v: "low", label: "Low energy" }, { v: "normal", label: "Normal energy" }, { v: "high", label: "High focus" }];

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
const todayLine = () => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

export default function ALToday({ workspaceId, initial }: { workspaceId: string; initial: Today }) {
  const router = useRouter();
  const [t, setT] = useState(initial);
  const [minutes, setMinutes] = useState<number | null>(initial.prefs.minutes);
  const [energy, setEnergy] = useState<Energy>(initial.prefs.energy);
  const [saved, setSaved] = useState({ minutes: initial.prefs.minutes, energy: initial.prefs.energy });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const changed = minutes !== saved.minutes || energy !== saved.energy;

  async function replan(m: number | null, e: Energy) {
    setMinutes(m); setEnergy(e);
    const q = new URLSearchParams({ minutes: m == null ? "open" : String(m), energy: e });
    const res = await fetch(`/api/workspaces/${workspaceId}/alevel/today?${q}`);
    if (res.ok) setT(await res.json());
  }

  /* Missed work is only planned when you ask: this starts a session that does nothing else. */
  const missed = t.subjects.reduce((n, s) => n + s.missedOpen, 0);

  async function start(task?: string, mode?: "catch_up") {
    setBusy(task ?? mode ?? "primary"); setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/alevel/sessions`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutes, energy, ...(task ? { task } : {}), ...(mode ? { mode } : {}) }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "That didn't start.");
      router.push(`/workspaces/${workspaceId}/alevel/session/${j.id}`);
    } catch (e) { setError((e as Error).message); setBusy(null); }
  }

  async function keep() {
    await fetch(`/api/workspaces/${workspaceId}/alevel/prefs`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ minutes, energy }),
    });
    setSaved({ minutes, energy });
  }

  const head = (
    <>
      <p className="ax-kicker">{todayLine()}</p>
      <h1 className="ax-h1">{greeting()}</h1>
    </>
  );

  if (t.setup) {
    return (
      <div className="ax-page">
        {head}
        <section className="ax-next" data-subject="maths">
          <div className="ax-glyph"><Glyph subject="maths" /></div>
          <div>
            <p className="ax-next-k">First</p>
            <p className="ax-next-t">What are your teachers on?</p>
            <p className="ax-next-why">Each subject has two teachers. Pick what each is teaching now, and tap anything already covered or missed. After that, every session is planned for you.</p>
            <div className="ax-row"><Link href={`${alHref(workspaceId, "settings")}#school`} className="ax-btn ax-btn--ink">Set up</Link></div>
          </div>
        </section>
      </div>
    );
  }

  const first = t.plan[0];
  const rest = t.plan.slice(1);
  return (
    <div className="ax-page">
      {head}

      {t.session ? (
        <section className="ax-next" data-subject={taskSubject(t.session.task)} aria-label="Resume">
          <div className="ax-glyph"><Glyph subject={taskSubject(t.session.task)} /></div>
          <div>
            <p className="ax-next-k">{t.session.task.subjectName} · in progress</p>
            <p className="ax-next-t">{taskTitle(t.session.task)}</p>
            <p className="ax-next-why">{t.session.done ? `${t.session.done} done in this session so far.` : "Pick up where you left off."}</p>
            <div className="ax-row"><Link href={`/workspaces/${workspaceId}/alevel/session/${t.session.id}`} className="ax-btn">Resume</Link></div>
          </div>
        </section>
      ) : first ? (
        <section className="ax-next" data-subject={taskSubject(first)} aria-label="Up next">
          <div className="ax-glyph"><Glyph subject={taskSubject(first)} /></div>
          <div>
            <p className="ax-next-k">{first.subjectName} · {REASON[first.reason]}</p>
            <p className="ax-next-t">{taskTitle(first)}</p>
            <p className="ax-next-why">{first.why}</p>
            {first.kind !== "cards" && <p className="ax-next-cover">{first.resourceView ? first.resourceView.title : coverLine(first, 3)}</p>}
            <div className="ax-row">
              <button type="button" className="ax-btn" disabled={!!busy} onClick={() => void start()}>{busy === "primary" ? "Starting…" : "Start"}</button>
              <span className="ax-meta">{minutesRange(first.minutes)}</span>
            </div>
            {error && <p className="ax-error" role="alert">{error}</p>}
          </div>
        </section>
      ) : (
        <section className="ax-next">
          <div className="ax-glyph"><Glyph subject="maths" /></div>
          <div>
            <p className="ax-next-t">You&apos;re up to date</p>
            <p className="ax-next-why">Nothing due or unchecked{missed ? "" : ", and nothing missed"}. When a teacher moves on, change it in Settings, or learn ahead from the Curriculum.</p>
            <div className="ax-row"><Link href={alHref(workspaceId, "curriculum")} className="ax-link">Open the curriculum <ArrowRight size={14} aria-hidden /></Link></div>
          </div>
        </section>
      )}

      <div className="ax-prefs">
        <span className="ax-prefs-l">Today</span>
        <select className="ax-select" aria-label="Time today" value={minutes == null ? "open" : String(minutes)} onChange={(e) => void replan(e.target.value === "open" ? null : Number(e.target.value), energy)}>
          {TIMES.map((x) => <option key={x.v} value={x.v}>{x.label}</option>)}
          {minutes != null && !TIMES.some((x) => x.v === String(minutes)) && <option value={String(minutes)}>{minutes} minutes</option>}
        </select>
        <select className="ax-select" aria-label="Energy" value={energy} onChange={(e) => void replan(minutes, e.target.value as Energy)}>
          {ENERGY.map((x) => <option key={x.v} value={x.v}>{x.label}</option>)}
        </select>
        {changed && <button type="button" className="ax-quiet" onClick={() => void keep()}>Make this my usual</button>}
      </div>

      {missed > 0 && !t.session && (
        <div className="ax-catchup">
          <div>
            <p className="ax-catchup-t">{missed} {missed === 1 ? "thing" : "things"} missed at school</p>
            <p className="ax-catchup-s">Left out of your plan until you choose to catch up.</p>
          </div>
          <button type="button" className="ax-btn ax-btn--quiet" disabled={!!busy} onClick={() => void start(undefined, "catch_up")}>
            {busy === "catch_up" ? "Starting…" : "Catch up on what I missed"}
          </button>
        </div>
      )}

      {rest.length > 0 && (
        <section className="ax-section" aria-label="The plan">
          <div className="ax-section-head"><h2 className="ax-h2">Then</h2><span className="ax-meta">about {Math.round(t.minutes / 5) * 5} minutes in all</span></div>
          <ol className="ax-plan">
            {rest.map((x, i) => (
              <li key={x.key} className="ax-task" data-subject={taskSubject(x)}>
                <span className="ax-task-n">{i + 2}</span>
                <div style={{ minWidth: 0 }}>
                  <p className="ax-task-t">{taskTitle(x)}</p>
                  <p className="ax-task-m">{x.subjectName} · {REASON[x.reason]} · {minutesRange(x.minutes)}{x.kind === "cards" ? "" : ` · ${x.resourceView ? x.resourceView.title : coverLine(x)}`}</p>
                </div>
                <button type="button" className="ax-quiet ax-quiet--c ax-task-go" disabled={!!busy} onClick={() => void start(x.key)}>{busy === x.key ? "Starting…" : "Start"}</button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="ax-section" aria-label="Subjects">
        <div className="ax-section-head"><h2 className="ax-h2">Subjects</h2></div>
        <div className="ax-courses">
          {t.subjects.map((s) => {
            const secure = (s.counts.secure ?? 0) + (s.counts.mastered ?? 0) + (s.counts.retained ?? 0);
            const started = (s.counts.learning ?? 0) + (s.counts.developing ?? 0);
            const on = s.teachers.filter((x) => x.unit);
            return (
              <Link key={s.id} href={`${alHref(workspaceId, "curriculum")}?s=${s.id}`} className="ax-course" data-subject={s.id}>
                <div className="ax-course-art"><Glyph subject={s.id} /></div>
                <div className="ax-course-b">
                  <p className="ax-course-n">{s.name}</p>
                  <p className="ax-course-s">{secure} of {s.total} secure{s.review ? ` · ${s.review} due` : ""}</p>
                  <div className="ax-bar" aria-hidden><i style={{ width: `${(secure / s.total) * 100}%` }} /><i style={{ width: `${(started / s.total) * 100}%` }} /></div>
                  <div className="ax-course-l">
                    {on.length ? on.map((x) => <span key={x.id}>{teacherName(x)}: {x.unit!.title}</span>) : <span>Not set up yet</span>}
                    {s.missedOpen > 0 && <span>{s.missedOpen} missed to catch up</span>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
