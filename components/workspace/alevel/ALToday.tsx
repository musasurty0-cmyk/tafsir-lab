"use client";

/**
 * Today: one thing to do, one button to start it. Below it, the rest of the
 * day's plan, each line with its reason; below that, where each subject
 * stands. The time and energy pickers change the plan in place; the plan
 * itself is never something to manage.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { TaskView } from "@/lib/services/alevel.service";
import type { Energy } from "@/lib/alevel/scheduler";
import { alHref } from "./ALShell";
import { REASON, coverLine, minutesRange, taskTitle } from "./words";

type Today = {
  prefs: { minutes: number | null; energy: Energy; mode: string; subject: string | null };
  plan: TaskView[];
  minutes: number;
  others: TaskView[];
  session: { id: string; task: TaskView; done: number } | null;
  subjects: {
    id: string; name: string; qual: string; total: number; counts: Record<string, number>;
    review: number; missedOpen: number; taughtOpen: number; positioned: boolean;
    streams: { id: string; name: string; unit: { id: string; code: string; title: string } | null }[];
  }[];
  setup: boolean;
};

const TIMES: { v: number | null; label: string }[] = [
  { v: 15, label: "15 min" }, { v: 30, label: "30 min" }, { v: 60, label: "1 hour" }, { v: 90, label: "1½ hours" },
  { v: 120, label: "2 hours" }, { v: 180, label: "3 hours" }, { v: null, label: "No limit" },
];
const ENERGY: { v: Energy; label: string }[] = [{ v: "low", label: "Low energy" }, { v: "normal", label: "Normal" }, { v: "high", label: "High focus" }];

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function ALToday({ workspaceId, initial }: { workspaceId: string; initial: Today }) {
  const router = useRouter();
  const [t, setT] = useState(initial);
  const [minutes, setMinutes] = useState<number | null>(initial.prefs.minutes);
  const [energy, setEnergy] = useState<Energy>(initial.prefs.energy);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState({ minutes: initial.prefs.minutes, energy: initial.prefs.energy });
  const changed = minutes !== saved.minutes || energy !== saved.energy;

  async function replan(m: number | null, e: Energy) {
    setMinutes(m); setEnergy(e);
    const q = new URLSearchParams({ minutes: m == null ? "open" : String(m), energy: e });
    const res = await fetch(`/api/workspaces/${workspaceId}/alevel/today?${q}`);
    if (res.ok) setT(await res.json());
  }

  async function start(task?: string) {
    setBusy(task ?? "primary"); setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/alevel/sessions`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutes, energy, ...(task ? { task } : {}) }),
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

  if (t.setup) {
    return (
      <div className="al-today">
        <h1 className="lit-h1">{greeting()}.</h1>
        <section className="lit-continue al-hero">
          <p className="lit-k">First</p>
          <p className="lit-continue-t">Where are your classes?</p>
          <p className="lit-continue-m">Pick the topic each class is on, and mark anything you missed. It takes a minute, and everything after this is planned for you.</p>
          <div className="lit-row">
            <Link href={`${alHref(workspaceId, "settings")}#school`} className="lit-primary lit-primary--link">Set up</Link>
          </div>
        </section>
      </div>
    );
  }

  const first = t.plan[0];
  const rest = t.plan.slice(1);
  return (
    <div className="al-today">
      <h1 className="lit-h1">{greeting()}.</h1>

      {t.session ? (
        <section className="lit-continue al-hero" aria-label="Resume">
          <p className="lit-k">{t.session.task.subjectName} · in progress</p>
          <p className="lit-continue-t">{taskTitle(t.session.task)}</p>
          <p className="lit-continue-m">{t.session.done ? `${t.session.done} done in this session so far.` : "Pick up where you left off."}</p>
          <div className="lit-row">
            <Link href={`/workspaces/${workspaceId}/alevel/session/${t.session.id}`} className="lit-primary lit-primary--link">Resume where you left off</Link>
          </div>
        </section>
      ) : first ? (
        <section className="lit-continue al-hero" aria-label="Start">
          <p className="lit-k">{first.subjectName} · {REASON[first.reason]}</p>
          <p className="lit-continue-t">{taskTitle(first)}</p>
          <p className="lit-continue-m">{first.why} {first.resourceView ? `Using ${first.resourceView.title}.` : ""}</p>
          {!first.resourceView && <p className="al-cover">{coverLine(first, 3)}</p>}
          <p className="al-time">{minutesRange(first.minutes)}</p>
          <div className="lit-row">
            <button type="button" className="lit-primary" disabled={!!busy} onClick={() => void start()}>{busy === "primary" ? "Starting…" : "Start"}</button>
          </div>
          {error && <p className="lit-error" role="alert">{error}</p>}
        </section>
      ) : (
        <section className="lit-continue al-hero">
          <p className="lit-continue-t">You&apos;re up to date.</p>
          <p className="lit-continue-m">Nothing is missed, due or unchecked. Move your classes on in Settings when they move on, or learn ahead from the Curriculum.</p>
          <div className="lit-row"><Link href={alHref(workspaceId, "curriculum")} className="lit-more">Open the curriculum <ArrowRight size={14} aria-hidden /></Link></div>
        </section>
      )}

      <div className="al-pickers" role="group" aria-label="Today's time and energy">
        <div className="al-seg" role="radiogroup" aria-label="Time">
          {TIMES.map((x) => (
            <button key={String(x.v)} type="button" role="radio" aria-checked={minutes === x.v} className="al-seg-b" onClick={() => void replan(x.v, energy)}>{x.label}</button>
          ))}
        </div>
        <div className="al-seg" role="radiogroup" aria-label="Energy">
          {ENERGY.map((x) => (
            <button key={x.v} type="button" role="radio" aria-checked={energy === x.v} className="al-seg-b" onClick={() => void replan(minutes, x.v)}>{x.label}</button>
          ))}
        </div>
        {changed && <button type="button" className="lit-more" onClick={() => void keep()}>Make this my usual</button>}
      </div>

      {rest.length > 0 && (
        <section className="al-plan" aria-label="Today's plan">
          <div className="lit-section-head"><h2 className="lit-h2">Then</h2><span className="lit-count">about {Math.round(t.minutes / 5) * 5} min in all</span></div>
          <ol className="al-list">
            {rest.map((x) => (
              <li key={x.key} className="al-item">
                <div className="al-item-main">
                  <p className="al-item-t">{taskTitle(x)}</p>
                  <p className="al-item-m">{x.subjectName} · {REASON[x.reason]} · {minutesRange(x.minutes)}</p>
                  <p className="al-item-c">{x.resourceView ? x.resourceView.title : coverLine(x)}</p>
                </div>
                <button type="button" className="lit-link-btn" disabled={!!busy} onClick={() => void start(x.key)}>{busy === x.key ? "Starting…" : "Start this"}</button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="al-subjects" aria-label="Subjects">
        <div className="lit-section-head"><h2 className="lit-h2">Where you are</h2></div>
        <div className="lit-tiles al-tiles">
          {t.subjects.map((s) => {
            const secure = (s.counts.secure ?? 0) + (s.counts.mastered ?? 0) + (s.counts.retained ?? 0);
            return (
              <Link key={s.id} href={`${alHref(workspaceId, "curriculum")}?s=${s.id}`} className="lit-tile">
                <p className="lit-k">{s.name}</p>
                <p className="lit-tile-t">{secure} of {s.total} secure</p>
                <p className="lit-tile-m">
                  {s.streams.filter((x) => x.unit).map((x) => `${s.streams.length > 1 ? `${x.name}: ` : "In class: "}${x.unit!.title}`).join(" · ") || "Class position not set"}
                </p>
                {(s.missedOpen > 0 || s.review > 0) && (
                  <p className="lit-tile-m">{[s.missedOpen ? `${s.missedOpen} missed to catch up` : "", s.review ? `${s.review} due for review` : ""].filter(Boolean).join(" · ")}</p>
                )}
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
