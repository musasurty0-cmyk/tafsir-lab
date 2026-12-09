"use client";

/**
 * Progress, the parts you act on: log a paper done outside the app, and see
 * what material each topic has (and lacks).
 */

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { key } from "./words";

type Unit = { id: string; code: string; title: string; year: number; objectives: number; papers: number; questions: number; booklets: number; objectivesWithQuestions: number; cards: number; lab: number; videos: number };
type Cov = { id: string; name: string; qual: string; version: string; objectives: number; objectivesWithQuestions: number; units: Unit[]; note: string };

export type OfficialSeries = Record<string, { key: string; label: string; papers: { n: string; max: number; name: string | null }[] }[]>;

export function LogPaper({ workspaceId, official }: { workspaceId: string; official: OfficialSeries }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ subject: "maths", title: "", series: "", paper: "1", official: true, date: new Date().toISOString().slice(0, 10), marks: "", maxMarks: "", minutes: "", seen: false, assisted: false });
  const offs = official[f.subject] ?? [];
  const ser = offs.find((s) => s.key === f.series) ?? offs[0];
  const pap = ser?.papers.find((p) => p.n === f.paper) ?? ser?.papers[0];
  const [units, setUnits] = useState<string[]>([]);
  const [all, setAll] = useState<Cov[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (open && !all) fetch(`/api/workspaces/${workspaceId}/alevel/coverage`).then((r) => r.json()).then((j) => setAll(j.subjects)); }, [open, all, workspaceId]);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/alevel/external`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, ...(f.official ? { series: ser?.key, paper: pap?.n, maxMarks: pap?.max } : {}), marks: Number(f.marks), maxMarks: f.official ? pap?.max : Number(f.maxMarks), minutes: f.minutes ? Number(f.minutes) : undefined, units, idem: key() }),
    });
    const j = await res.json();
    if (!res.ok) { setMsg({ ok: false, text: j.error ?? "That didn't save." }); return; }
    setMsg({ ok: true, text: "Logged." }); setOpen(false); setUnits([]); setF({ ...f, title: "", series: "", marks: "", maxMarks: "", minutes: "" });
    router.refresh();
  }
  const subjUnits = all?.find((s) => s.id === f.subject)?.units ?? [];
  if (!open) return (
    <div className="ax-row" style={{ marginTop: 10 }}>
      <button type="button" className="ax-quiet ax-quiet--c" onClick={() => setOpen(true)}>Log a paper done on paper</button>
      {msg && <span className="ax-note" style={{ margin: 0 }}>{msg.text}</span>}
    </div>
  );
  return (
    <form className="ax-card" style={{ marginTop: 12 }} onSubmit={(e) => void save(e)}>
      <p className="ax-card-t">Log a paper</p>
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Kind of paper" style={{ marginTop: 10 }}>
        <button type="button" role="radio" aria-checked={f.official} className="ax-choice" onClick={() => setF({ ...f, official: true })}>Official past paper</button>
        <button type="button" role="radio" aria-checked={!f.official} className="ax-choice" onClick={() => setF({ ...f, official: false })}>Mock or other paper</button>
      </div>
      <p className="ax-card-m">{f.official ? "Graded against that series' published boundaries for that paper." : "No grade: only official papers have real boundaries."}</p>
      <div className="ax-form">
        <select className="ax-select" value={f.subject} onChange={(e) => { setF({ ...f, subject: e.target.value, series: "", paper: "1" }); setUnits([]); }} aria-label="Subject" style={{ height: 38 }}>
          <option value="biology">Biology</option><option value="chemistry">Chemistry</option><option value="maths">Maths</option>
        </select>
        {f.official ? (
          <>
            <select className="ax-select" value={ser?.key ?? ""} onChange={(e) => setF({ ...f, series: e.target.value })} aria-label="Series" style={{ height: 38 }}>
              {offs.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <select className="ax-select" value={pap?.n ?? ""} onChange={(e) => setF({ ...f, paper: e.target.value })} aria-label="Paper" style={{ height: 38 }}>
              {ser?.papers.map((p) => <option key={p.n} value={p.n}>Paper {p.n}{p.name ? `: ${p.name}` : ""} ({p.max} marks)</option>)}
            </select>
          </>
        ) : (
          <>
            <input className="ax-input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="School mock, Paper 1" aria-label="Paper" />
            <input className="ax-input" value={f.series} onChange={(e) => setF({ ...f, series: e.target.value })} placeholder="When, e.g. Spring mock" aria-label="Series" />
          </>
        )}
        <input className="ax-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Date" />
        <input className="ax-input" inputMode="decimal" value={f.marks} onChange={(e) => setF({ ...f, marks: e.target.value })} placeholder={f.official && pap ? `Your mark, out of ${pap.max}` : "Your mark"} aria-label="Your mark" />
        {!f.official && <input className="ax-input" inputMode="decimal" value={f.maxMarks} onChange={(e) => setF({ ...f, maxMarks: e.target.value })} placeholder="Out of" aria-label="Out of" />}
        <input className="ax-input" inputMode="numeric" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} placeholder="Minutes taken (optional)" aria-label="Minutes" />
      </div>
      <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
        <label className="ax-check"><input type="checkbox" checked={f.seen} onChange={(e) => setF({ ...f, seen: e.target.checked })} /> I&apos;d seen these questions before</label>
        <label className="ax-check"><input type="checkbox" checked={f.assisted} onChange={(e) => setF({ ...f, assisted: e.target.checked })} /> I used notes or help</label>
      </div>
      <p className="ax-block-t" style={{ marginTop: 14 }}>Topics it covered (optional: they then count it as exam evidence)</p>
      <div className="ax-chips">
        {subjUnits.map((u) => <button key={u.id} type="button" className="ax-chip" data-s={units.includes(u.id) ? "taught" : undefined} data-subject={f.subject} onClick={() => setUnits(units.includes(u.id) ? units.filter((x) => x !== u.id) : [...units, u.id])}><b>{u.code.replace(/^Year \d /, "")}</b> {u.title}</button>)}
      </div>
      <div className="ax-row" style={{ marginTop: 14 }}>
        <button type="submit" className="ax-btn ax-btn--ink" disabled={!f.marks || (f.official ? !pap : !f.title.trim() || !f.maxMarks)}>Log it</button>
        <button type="button" className="ax-quiet" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {msg && !msg.ok && <p className="ax-error">{msg.text}</p>}
    </form>
  );
}

export function Coverage({ workspaceId }: { workspaceId: string }) {
  const [data, setData] = useState<Cov[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { fetch(`/api/workspaces/${workspaceId}/alevel/coverage`).then((r) => r.json()).then((j) => setData(j.subjects)).catch(() => setData([])); }, [workspaceId]);
  if (!data) return <p className="ax-meta">Loading…</p>;
  return (
    <div>
      {data.map((s) => (
        <div key={s.id} data-subject={s.id}>
          <button type="button" className="ax-unit-h ax-deck-h" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
            <ChevronRight size={14} aria-hidden />
            <span className="ax-unit-t">{s.name} <span className="ax-meta">{s.qual}, {s.version}</span></span>
            <span className="ax-unit-n">{s.objectivesWithQuestions}/{s.objectives} with questions</span>
            <span className="ax-unit-n">{s.units.length} topics</span>
          </button>
          {open === s.id && (
            <div style={{ overflowX: "auto", padding: "6px 0 14px" }}>
              <table className="ax-table">
                <thead><tr><th>Topic</th><th>Objectives</th><th>With questions</th><th>Questions</th><th>Papers</th><th>Booklets</th><th>Cards</th><th>Lab</th><th>Videos</th></tr></thead>
                <tbody>
                  {s.units.map((u) => (
                    <tr key={u.id}>
                      <td>{u.code.replace(/^Year \d /, "")} {u.title}</td><td>{u.objectives}</td>
                      <td data-gap={u.objectivesWithQuestions === 0 || undefined}>{u.objectivesWithQuestions}</td><td>{u.questions}</td><td>{u.papers}</td><td>{u.booklets}</td><td>{u.cards}</td><td>{u.lab}</td><td>{u.videos}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="ax-note">{s.note} No videos are mapped yet.</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
