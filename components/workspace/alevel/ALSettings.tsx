"use client";

/**
 * Settings, and the first-time setup. Mostly: where each class has got to.
 *
 * For each class, pick the topic it is on now. Say whether everything before
 * it has been covered, and tap any topic you missed. That is all the
 * scheduler needs; nothing here is evidence of knowing anything.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { SchoolStatus, StreamPosition, Assessment } from "@/lib/alevel/school";
import { alHref } from "./ALShell";

type UnitRow = { id: string; code: string; title: string; year: number; status: SchoolStatus; set: SchoolStatus | null };
type View = {
  subjects: { id: string; name: string; qual: string; board: string; streams: { id: string; name: string; position: StreamPosition | null; units: UnitRow[] }[] }[];
  assessments: Assessment[];
  prefs: { minutes: number | null; energy: string; mode: string; subject: string | null; ahead: number };
};

const MODES = [
  { v: "recommended", label: "Recommended", note: "Catch up, keep up, then get ahead, with reviews protected." },
  { v: "catch_up", label: "Catch up", note: "Missed and current work first; nothing ahead." },
  { v: "get_ahead", label: "Get ahead", note: "Learn the next topics before class, once the backlog is small." },
  { v: "exam", label: "Exam practice", note: "Papers and exam-style work on what you know." },
  { v: "weakness", label: "Weak spots", note: "What keeps going wrong, and what it builds on." },
  { v: "maintenance", label: "Keep it fresh", note: "Reviews and exam practice only." },
];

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

  if (!v) return <p className="lit-hint">Loading…</p>;
  const anySet = v.subjects.some((s) => s.streams.some((x) => x.position?.unit));

  return (
    <div className="al-settings">
      <h1 className="lit-h1">{firstTime && !anySet ? "Where are your classes?" : "Settings"}</h1>
      <p className="lit-lede">Pick the topic each class is on now. Everything else is planned from this and from what you can show.</p>

      <section id="school" className="al-school-sec">
        {v.subjects.map((s) => (
          <div key={s.id} className="al-subject-block">
            <h2 className="lit-h2">{s.name} <span className="lit-count">{s.board} {s.qual}</span></h2>
            {s.streams.map((st) => {
              const pos = st.position;
              const at = pos?.unit ? st.units.findIndex((u) => u.id === pos.unit) : -1;
              const before = at > 0 ? st.units.slice(0, at) : [];
              return (
                <div key={st.id} className="al-stream">
                  <label className="lit-field">
                    <span>{s.streams.length > 1 ? `${st.name}: the class is on` : "The class is on"}</span>
                    <select className="lit-input" value={pos?.unit ?? ""} disabled={saving}
                      onChange={(e) => void put("school", { streams: { [st.id]: e.target.value ? { unit: e.target.value, confirmed: pos?.confirmed ?? false } : null } })}>
                      <option value="">Not started, or not sure</option>
                      {[1, 2].map((y) => {
                        const us = st.units.filter((u) => u.year === y);
                        return us.length ? (
                          <optgroup key={y} label={`Year ${y}`}>
                            {us.map((u) => <option key={u.id} value={u.id}>{u.code} {u.title}</option>)}
                          </optgroup>
                        ) : null;
                      })}
                    </select>
                  </label>
                  {pos?.unit && before.length > 0 && (
                    <>
                      <label className="al-check">
                        <input type="checkbox" checked={!!pos.confirmed} disabled={saving}
                          onChange={(e) => void put("school", { streams: { [st.id]: { unit: pos.unit, objective: pos.objective ?? null, confirmed: e.target.checked } } })} />
                        My class has covered everything before this
                      </label>
                      <p className="lit-hint">Tap anything you missed, and it&apos;s taught from the start. If you caught up on one by yourself, leave it: it gets checked with a test instead.</p>
                      <div className="al-chips">
                        {before.map((u) => {
                          const missed = u.set === "missed";
                          return (
                            <button key={u.id} type="button" className="al-chip" aria-pressed={missed} disabled={saving}
                              onClick={() => void put("school", { units: { [u.id]: missed ? null : "missed" } })}>
                              <span className="al-chip-code">{u.code}</span> {u.title}{missed ? ", missed" : ""}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        {error && <p className="lit-error" role="alert">{error}</p>}
        {firstTime && anySet && (
          <div className="lit-row"><Link href={alHref(workspaceId, "today")} className="lit-primary lit-primary--link">Go to Today</Link></div>
        )}
      </section>

      <section className="lit-group">
        <div className="lit-section-head"><h2 className="lit-h2">How you study</h2></div>
        <div className="al-modes">
          {MODES.map((m) => (
            <button key={m.v} type="button" className="al-mode" aria-pressed={v.prefs.mode === m.v} disabled={saving} onClick={() => void put("prefs", { mode: m.v })}>
              <span className="al-mode-t">{m.label}</span>
              <span className="al-mode-m">{m.note}</span>
            </button>
          ))}
        </div>
        <label className="lit-field al-ahead">
          <span>How far ahead of class to go</span>
          <select className="lit-input" value={v.prefs.ahead} disabled={saving} onChange={(e) => void put("prefs", { ahead: Number(e.target.value) })}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 1 ? "The next topic" : `The next ${n} topics`}</option>)}
          </select>
        </label>
      </section>

      <Assessments v={v} saving={saving} onAdd={(a) => void put("school", { addAssessment: a })} onRemove={(id) => void put("school", { removeAssessment: id })} />
    </div>
  );
}

function Assessments({ v, saving, onAdd, onRemove }: { v: View; saving: boolean; onAdd: (a: { title: string; date: string; subject: string; units: string[] }) => void; onRemove: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [unit, setUnit] = useState("");
  const units = v.subjects.flatMap((s) => s.streams.flatMap((st) => st.units.map((u) => ({ ...u, subject: s.id, label: `${s.name}: ${u.code} ${u.title}` }))));
  return (
    <section className="lit-group">
      <div className="lit-section-head"><h2 className="lit-h2">School tests coming up</h2></div>
      <p className="lit-hint">The topics a test covers move up the plan in the two weeks before it.</p>
      {v.assessments.length > 0 && (
        <ul className="al-list">
          {v.assessments.map((a) => (
            <li key={a.id} className="al-item">
              <div className="al-item-main"><p className="al-item-t">{a.title}</p><p className="al-item-m">{new Date(`${a.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</p></div>
              <button type="button" className="lit-link-btn" disabled={saving} onClick={() => onRemove(a.id)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <form className="lit-form al-assess" onSubmit={(e) => { e.preventDefault(); if (!title.trim() || !date) return; const u = units.find((x) => x.id === unit); onAdd({ title, date, subject: u?.subject ?? "", units: u ? [u.id] : [] }); setTitle(""); setDate(""); setUnit(""); }}>
        <div className="lit-form-grid">
          <label className="lit-field"><span>Test</span><input className="lit-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Chemistry end of topic test" /></label>
          <label className="lit-field"><span>Date</span><input className="lit-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="lit-field lit-field--wide"><span>Topic</span>
            <select className="lit-input" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="">Choose a topic</option>
              {units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
            </select>
          </label>
        </div>
        <div className="lit-row"><button type="submit" className="lit-soft" disabled={saving || !title.trim() || !date}>Add test</button></div>
      </form>
    </section>
  );
}
