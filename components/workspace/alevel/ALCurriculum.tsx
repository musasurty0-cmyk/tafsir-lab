"use client";

/**
 * The curriculum: every unit of a subject in teaching order, with where
 * school is and how much of it is secure. Opening a unit shows its
 * objectives in the board's words, what each needs first, and what there is
 * to work from, with Learn, Practise and Test one tap away.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { SCHOOL, STATE } from "./words";
import type { SchoolStatus } from "@/lib/alevel/school";

type Obj = { id: string; code: string; name: string; text: string; points: string[]; page: number | null; state: keyof typeof STATE; review: boolean; due: string | null; needs: { id: string; name: string; unit: string; state: keyof typeof STATE }[] };
type Unit = { id: string; code: string; title: string; year: number; stream: string | null; module: string | null; page: number | null; school: SchoolStatus; throughout: boolean; objectives: Obj[]; resources: { id: string; title: string; kind: string; marks: number | null; pages: string | null; attempted: boolean }[] };
type View = {
  subject: { id: string; name: string; qual: string; board: string; title: string; version: string; sourceUrl: string | null; retrieved: string };
  streams: { id: string; name: string; untracked: boolean; units: string[] }[];
  units: Unit[];
};

const SUBJECTS = [{ id: "biology", label: "Biology" }, { id: "chemistry", label: "Chemistry" }, { id: "maths", label: "Maths" }];
const SECURE = new Set(["secure", "mastered", "retained"]);

export default function ALCurriculum({ workspaceId }: { workspaceId: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const [subject, setSubject] = useState(params.get("s") ?? "chemistry");
  const [v, setV] = useState<View | null>(null);
  const [open, setOpen] = useState<string | null>(params.get("u"));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/workspaces/${workspaceId}/alevel`;

  const load = useCallback(async (s: string) => {
    const res = await fetch(`${base}/curriculum/${s}`);
    if (res.ok) setV(await res.json());
  }, [base]);
  useEffect(() => { void load(subject); }, [load, subject]);

  function pick(s: string) {
    setSubject(s); setOpen(null); setV(null);
    router.replace(`?s=${s}`, { scroll: false });
  }

  async function start(unit: string, action: "learn" | "practise" | "test") {
    setBusy(`${unit}:${action}`); setError(null);
    const res = await fetch(`${base}/start`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ unit, action }) });
    const j = await res.json();
    if (!res.ok) { setError(j.error ?? "That didn't start."); setBusy(null); return; }
    router.push(`/workspaces/${workspaceId}/alevel/session/${j.id}`);
  }

  async function setSchool(unit: string, status: SchoolStatus | null) {
    await fetch(`${base}/school`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ units: { [unit]: status } }) });
    await load(subject);
  }

  /* Group units by module (Chemistry) or by stream (Maths); Biology is one list. */
  const groups: { title: string; units: Unit[] }[] = [];
  if (v) {
    for (const u of v.units) {
      const title = u.module ?? (v.streams.length > 1 ? `Year ${u.year} ${v.streams.find((s) => s.id === u.stream)?.name ?? ""}` : `Year ${u.year}`);
      const g = groups.at(-1);
      if (g && g.title === title) g.units.push(u); else groups.push({ title, units: [u] });
    }
  }

  return (
    <div className="al-curr">
      <div className="al-seg al-subject-seg" role="tablist" aria-label="Subject">
        {SUBJECTS.map((s) => <button key={s.id} type="button" role="tab" aria-selected={subject === s.id} className="al-seg-b" onClick={() => pick(s.id)}>{s.label}</button>)}
      </div>
      {!v ? <p className="lit-hint">Loading…</p> : (
        <>
          <h1 className="lit-h1 al-curr-h">{v.subject.name}</h1>
          <p className="lit-lede">
            {v.subject.board} {v.subject.qual}, {v.subject.version}.{" "}
            {v.subject.sourceUrl && <a className="lit-more" href={v.subject.sourceUrl} target="_blank" rel="noopener noreferrer">Specification <ExternalLink size={12} aria-hidden /></a>}
          </p>
          {error && <p className="lit-error" role="alert">{error}</p>}
          {groups.map((g) => (
            <section key={g.title} className="lit-group">
              <h2 className="lit-h3">{g.title}</h2>
              <ul className="al-units">
                {g.units.map((u) => {
                  const total = u.objectives.length;
                  const secure = u.objectives.filter((o) => SECURE.has(o.state)).length;
                  const started = u.objectives.filter((o) => o.state === "developing" || o.state === "learning").length;
                  const due = u.objectives.filter((o) => o.review).length;
                  const isOpen = open === u.id;
                  return (
                    <li key={u.id} className="al-unit" data-open={isOpen || undefined}>
                      <button type="button" className="al-unit-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : u.id)}>
                        <span className="al-unit-code">{u.code}</span>
                        <span className="al-unit-t">{u.title}</span>
                        <span className="al-school" data-s={u.throughout ? undefined : u.school}>{u.throughout ? "Throughout the course" : SCHOOL[u.school]}</span>
                        <span className="al-meter" aria-label={`${secure} of ${total} secure`}>
                          <i style={{ width: `${(secure / Math.max(1, total)) * 100}%` }} />
                          <i data-k="started" style={{ width: `${(started / Math.max(1, total)) * 100}%` }} />
                        </span>
                        <span className="al-unit-n">{secure}/{total}{due ? ` · ${due} due` : ""}</span>
                      </button>
                      {isOpen && (
                        <div className="al-unit-body">
                          <div className="lit-row al-unit-actions">
                            <button type="button" className="lit-soft" disabled={!!busy} onClick={() => void start(u.id, "learn")}>Learn</button>
                            {u.resources.length > 0 && <button type="button" className="lit-soft" disabled={!!busy} onClick={() => void start(u.id, "practise")}>Practise</button>}
                            {u.resources.some((r) => r.kind === "paper") && <button type="button" className="lit-soft" disabled={!!busy} onClick={() => void start(u.id, "test")}>Test</button>}
                            <span className="lit-spacer" />
                            {!u.throughout && <label className="al-school-set">
                              <span>At school</span>
                              <select className="lit-input" value={u.school} onChange={(e) => void setSchool(u.id, e.target.value === "auto" ? null : e.target.value as SchoolStatus)}>
                                <option value="auto">From your class position</option>
                                {(["taught", "missed", "current", "not_taught", "unsure"] as SchoolStatus[]).map((s) => <option key={s} value={s}>{SCHOOL[s]}</option>)}
                              </select>
                            </label>}
                          </div>
                          <ol className="al-obj-list al-obj-list--unit">
                            {u.objectives.map((o) => (
                              <li key={o.id} className="al-obj">
                                <p className="al-obj-code">{o.code} <span className="al-state" data-state={o.state}>{STATE[o.state]}{o.review ? ", due for review" : ""}</span></p>
                                <p className="al-obj-text">{o.name}</p>
                                {o.needs.length > 0 && <p className="al-needs">Builds on: {o.needs.map((n) => `${n.name} (${STATE[n.state].toLowerCase()})`).join("; ")}</p>}
                              </li>
                            ))}
                          </ol>
                          {u.resources.length > 0 ? (
                            <p className="lit-hint">To work from: {u.resources.map((r) => `${r.title}${r.marks ? ` (${r.marks} marks)` : r.pages ? ` (${r.pages})` : ""}${r.attempted ? ", done before" : ""}`).join("; ")}.</p>
                          ) : <p className="lit-hint">No practice papers or booklets for this unit yet.</p>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
