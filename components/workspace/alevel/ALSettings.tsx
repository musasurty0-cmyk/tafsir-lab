"use client";

/**
 * Settings, and the first-time setup. Mostly: what school has covered.
 *
 * Each subject has two teachers on two different topics, in no fixed order.
 * So: for each teacher, the topic they are on now (and, if known, the one
 * they do next); and a tap on any topic already taught or missed. When a
 * teacher moves on, the topic left behind is marked taught by itself.
 * Nothing here is evidence of knowing anything.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { SchoolStatus, Teacher, Assessment } from "@/lib/alevel/school";
import { alHref } from "./href";
import { teacherName } from "./words";

type UnitRow = { id: string; code: string; title: string; year: number; module: string | null; status: SchoolStatus; set: SchoolStatus | null };
type Subject = { id: string; name: string; qual: string; board: string; teachers: Teacher[]; groups: { id: string; name: string; untracked: boolean; units: UnitRow[] }[] };
type View = {
  subjects: Subject[];
  assessments: Assessment[];
  prefs: { minutes: number | null; energy: string; mode: string; subject: string | null; ahead: number };
};

const MODES = [
  { v: "recommended", label: "Recommended", note: "Catch up, keep up, then get ahead, with reviews protected." },
  { v: "catch_up", label: "Catch up", note: "Missed and current work first; nothing ahead." },
  { v: "get_ahead", label: "Get ahead", note: "Learn what's coming before class, once the backlog is small." },
  { v: "exam", label: "Exam practice", note: "Papers and exam-style work on what you know." },
  { v: "weakness", label: "Weak spots", note: "What keeps going wrong, and what it builds on." },
  { v: "maintenance", label: "Keep it fresh", note: "Reviews and exam practice only." },
];

/** Tapping a topic: not marked → taught → missed → not marked. */
const NEXT_MARK: Record<string, SchoolStatus | null> = { none: "taught", taught: "missed", missed: null };

/** Group a subject's topics for display: Chemistry by module, Maths by year and strand, Biology by year. */
function grouped(s: Subject) {
  const out: { title: string; units: UnitRow[] }[] = [];
  for (const g of s.groups) {
    if (g.untracked) continue;
    for (const u of g.units) {
      const title = u.module ?? (s.groups.filter((x) => !x.untracked).length > 1 ? `Year ${u.year} ${g.name}` : `Year ${u.year}`);
      const at = out.find((x) => x.title === title);
      if (at) at.units.push(u); else out.push({ title, units: [u] });
    }
  }
  return out;
}

export default function ALSettings({ workspaceId, firstTime }: { workspaceId: string; firstTime: boolean }) {
  const base = `/api/workspaces/${workspaceId}/alevel`;
  const [v, setV] = useState<View | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`${base}/setup`);
    if (res.ok) setV(await res.json());
  }, [base]);
  useEffect(() => { void load(); }, [load]);

  async function put(path: "school" | "prefs", body: object) {
    setSaving(true); setError(null);
    const res = await fetch(`${base}/${path}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) setError((await res.json()).error ?? "That didn't save.");
    await load();
    setSaving(false);
  }

  function setTeacher(s: Subject, i: number, patch: Partial<Teacher>) {
    const list = s.teachers.map((t, j) => (j === i ? { ...t, ...patch } : {}));
    void put("school", { teachers: { [s.id]: list } });
  }

  if (!v) return <div className="ax-page"><p className="ax-meta">Loading…</p></div>;
  const anySet = v.subjects.some((s) => s.teachers.some((t) => t.unit));

  return (
    <div className="ax-page">
      <h1 className="ax-h1">{firstTime && !anySet ? "What are your teachers on?" : "Settings"}</h1>
      <p className="ax-sub">Each subject has two teachers. Say what each is teaching now, and tap the topics already taught or missed. Everything else is planned from this and from what you can show.</p>

      <div id="school">
        {v.subjects.map((s) => {
          const all = s.groups.flatMap((g) => g.units);
          return (
            <section key={s.id} className="ax-subj" data-subject={s.id}>
              <div className="ax-subj-h"><span className="ax-dot" aria-hidden /><h2 className="ax-h2">{s.name}</h2><span className="ax-meta">{s.board} {s.qual}</span></div>
              <div className="ax-teachers">
                {s.teachers.map((t, i) => (
                  <div key={t.id} className="ax-teacher">
                    <input className="ax-input" defaultValue={t.name} placeholder={`Teacher ${i + 1}`} aria-label={`Teacher ${i + 1}'s name`} maxLength={40}
                      onBlur={(e) => { if (e.target.value.trim() !== t.name) setTeacher(s, i, { name: e.target.value }); }} />
                    <select className="ax-select" aria-label={`${teacherName(t)} is teaching`} value={t.unit ?? ""} disabled={saving} onChange={(e) => setTeacher(s, i, { unit: e.target.value || null })}>
                      <option value="">Teaching: not set</option>
                      {grouped(s).map((g) => (
                        <optgroup key={g.title} label={g.title}>
                          {g.units.map((u) => <option key={u.id} value={u.id}>{u.code.replace(/^Year \d /, "")} {u.title}</option>)}
                        </optgroup>
                      ))}
                    </select>
                    <select className="ax-select" aria-label={`${teacherName(t)} does next`} value={t.next ?? ""} disabled={saving || !t.unit} onChange={(e) => setTeacher(s, i, { next: e.target.value || null })}>
                      <option value="">Next: not sure</option>
                      {all.filter((u) => u.id !== t.unit).map((u) => <option key={u.id} value={u.id}>Next: {u.code.replace(/^Year \d /, "")} {u.title}</option>)}
                    </select>
                  </div>
                ))}
              </div>

              <div className="ax-cover-h"><p className="ax-block-t" style={{ margin: 0 }}>Covered at school</p></div>
              {grouped(s).map((g) => (
                <div key={g.title} style={{ marginTop: 10 }}>
                  <div className="ax-row" style={{ justifyContent: "space-between" }}>
                    <p className="ax-meta">{g.title}</p>
                    <button type="button" className="ax-quiet" disabled={saving}
                      onClick={() => void put("school", { units: Object.fromEntries(g.units.filter((u) => u.status !== "current" && u.set !== "missed").map((u) => [u.id, "taught"])) })}>
                      Mark all taught
                    </button>
                  </div>
                  <div className="ax-chips">
                    {g.units.map((u) => {
                      const shown = u.status === "current" && !u.set ? "current" : u.set ?? "none";
                      return (
                        <button key={u.id} type="button" className="ax-chip" data-s={shown} disabled={saving || shown === "current"}
                          title={shown === "current" ? "A teacher is on this now" : "Tap: taught, then missed, then clear"}
                          onClick={() => void put("school", { units: { [u.id]: NEXT_MARK[shown] ?? null } })}>
                          <b>{u.code.replace(/^Year \d /, "").replace(/^Topic /, "")}</b> {u.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="ax-legend">
                <span><i data-s="current" /> Being taught now</span><span><i data-s="taught" /> Taught</span><span><i data-s="missed" /> Missed</span><span><i /> Not marked</span>
              </div>
            </section>
          );
        })}
        {error && <p className="ax-error" role="alert">{error}</p>}
        {firstTime && anySet && (
          <div className="ax-row" style={{ marginTop: 28 }}><Link href={alHref(workspaceId, "today")} className="ax-btn ax-btn--ink">Go to Today</Link></div>
        )}
      </div>

      <section className="ax-section">
        <div className="ax-section-head"><h2 className="ax-h2">How you study</h2></div>
        <div className="ax-modes">
          {MODES.map((m) => (
            <button key={m.v} type="button" className="ax-mode" aria-pressed={v.prefs.mode === m.v} disabled={saving} onClick={() => void put("prefs", { mode: m.v })}>
              <span className="ax-mode-t">{m.label}</span>
              <span className="ax-mode-m">{m.note}</span>
            </button>
          ))}
        </div>
        <div className="ax-row" style={{ marginTop: 14 }}>
          <span className="ax-meta">Get ahead by</span>
          <select className="ax-select" value={v.prefs.ahead} disabled={saving} onChange={(e) => void put("prefs", { ahead: Number(e.target.value) })}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 1 ? "one topic per teacher" : `${n} topics per teacher`}</option>)}
          </select>
        </div>
      </section>

      <section className="ax-section">
        <div className="ax-section-head"><h2 className="ax-h2">Your data</h2></div>
        <p className="ax-note" style={{ marginTop: 0 }}>Everything of yours here, as one JSON file: school, preferences, every piece of evidence, papers, sessions, flashcards and their reviews.</p>
        <a className="ax-btn ax-btn--ink" style={{ marginTop: 8 }} href={`/api/workspaces/${workspaceId}/alevel/export`} download>Export</a>
      </section>

      <Assessments v={v} saving={saving} onAdd={(a) => void put("school", { addAssessment: a })} onRemove={(id) => void put("school", { removeAssessment: id })} />
    </div>
  );
}

function Assessments({ v, saving, onAdd, onRemove }: { v: View; saving: boolean; onAdd: (a: { title: string; date: string; subject: string; units: string[] }) => void; onRemove: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [unit, setUnit] = useState("");
  const units = v.subjects.flatMap((s) => s.groups.flatMap((g) => g.units.map((u) => ({ ...u, subject: s.id, label: `${s.name}: ${u.code.replace(/^Year \d /, "")} ${u.title}` }))));
  return (
    <section className="ax-section">
      <div className="ax-section-head"><h2 className="ax-h2">School tests coming up</h2></div>
      <p className="ax-note" style={{ marginTop: 0 }}>A test&apos;s topic moves up the plan in the two weeks before it.</p>
      {v.assessments.length > 0 && (
        <ul className="ax-list" style={{ marginTop: 8 }}>
          {v.assessments.map((a) => (
            <li key={a.id} className="ax-li">
              <div className="ax-li-main"><p className="ax-li-t">{a.title}</p><p className="ax-li-m">{new Date(`${a.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</p></div>
              <button type="button" className="ax-quiet" disabled={saving} onClick={() => onRemove(a.id)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <form className="ax-form" onSubmit={(e) => { e.preventDefault(); if (!title.trim() || !date) return; const u = units.find((x) => x.id === unit); onAdd({ title, date, subject: u?.subject ?? "", units: u ? [u.id] : [] }); setTitle(""); setDate(""); setUnit(""); }}>
        <input className="ax-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Chemistry end of topic test" aria-label="Test" />
        <input className="ax-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        <select className="ax-select ax-wide" value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Topic" style={{ height: 38 }}>
          <option value="">Topic (optional)</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
        </select>
        <div className="ax-wide"><button type="submit" className="ax-btn ax-btn--ink" disabled={saving || !title.trim() || !date}>Add test</button></div>
      </form>
    </section>
  );
}
