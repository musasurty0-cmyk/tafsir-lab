"use client";

/**
 * The curriculum: every topic of a subject, grouped as the course groups
 * them, with where school is and how much is secure. Opening a topic shows
 * its objectives in the board's words, what each builds on, and what there
 * is to work from, with Learn, Practise and Test one tap away.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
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

  /* The sidebar's subject links change the query, not the component. */
  useEffect(() => { const s = params.get("s"); if (s && s !== subject) { setSubject(s); setV(null); setOpen(null); } }, [params, subject]);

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

  const groups: { title: string; units: Unit[] }[] = [];
  if (v) {
    for (const u of v.units) {
      const strand = v.streams.length > 1 && !u.module ? v.streams.find((s) => s.id === u.stream)?.name : null;
      const title = u.module ?? (strand ? `Year ${u.year} ${strand}` : `Year ${u.year}`);
      const g = groups.find((x) => x.title === title);
      if (g) g.units.push(u); else groups.push({ title, units: [u] });
    }
  }

  return (
    <div className="ax-page" data-subject={subject}>
      <div className="ax-tabs" role="tablist" aria-label="Subject">
        {SUBJECTS.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={subject === s.id} className="ax-tab" data-subject={s.id} onClick={() => pick(s.id)}>
            <span className="ax-dot" aria-hidden /> {s.label}
          </button>
        ))}
      </div>
      {!v ? <p className="ax-meta">Loading…</p> : (
        <>
          <h1 className="ax-h1">{v.subject.name}</h1>
          <p className="ax-sub">
            {v.subject.board} {v.subject.qual}, {v.subject.version}.{" "}
            {v.subject.sourceUrl && <a className="ax-link" href={v.subject.sourceUrl} target="_blank" rel="noopener noreferrer">Specification <ExternalLink size={12} aria-hidden /></a>}
          </p>
          {error && <p className="ax-error" role="alert">{error}</p>}
          {groups.map((g) => (
            <section key={g.title} className="ax-group">
              <h2 className="ax-group-h">{g.title}</h2>
              <ul>
                {g.units.map((u) => {
                  const total = u.objectives.length;
                  const secure = u.objectives.filter((o) => SECURE.has(o.state)).length;
                  const started = u.objectives.filter((o) => o.state === "developing" || o.state === "learning").length;
                  const due = u.objectives.filter((o) => o.review).length;
                  const isOpen = open === u.id;
                  return (
                    <li key={u.id}>
                      <button type="button" className="ax-unit-h" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : u.id)}>
                        <ChevronRight size={14} aria-hidden />
                        <span className="ax-unit-code">{u.code.replace(/^Year \d /, "")}</span>
                        <span className="ax-unit-t">{u.title}</span>
                        <span className="ax-tag" data-s={u.throughout ? "unsure" : u.school}>{u.throughout ? "Throughout" : u.school === "unsure" ? "" : SCHOOL[u.school]}</span>
                        <span className="ax-bar" aria-hidden><i style={{ width: `${(secure / Math.max(1, total)) * 100}%` }} /><i style={{ width: `${(started / Math.max(1, total)) * 100}%` }} /></span>
                        <span className="ax-unit-n">{secure}/{total}{due ? `, ${due} due` : ""}</span>
                      </button>
                      {isOpen && (
                        <div className="ax-unit-b">
                          <div className="ax-unit-acts">
                            <button type="button" className="ax-quiet ax-quiet--c" disabled={!!busy} onClick={() => void start(u.id, "learn")}>Learn</button>
                            {u.resources.length > 0 && <button type="button" className="ax-quiet ax-quiet--c" disabled={!!busy} onClick={() => void start(u.id, "practise")}>Practise</button>}
                            {u.resources.some((r) => r.kind === "paper") && <button type="button" className="ax-quiet ax-quiet--c" disabled={!!busy} onClick={() => void start(u.id, "test")}>Test</button>}
                            <span className="ax-spacer" />
                            {!u.throughout && (
                              <select className="ax-select" aria-label="At school" value={u.school} onChange={(e) => void setSchool(u.id, e.target.value === "unsure" ? null : e.target.value as SchoolStatus)}>
                                {(["unsure", "taught", "missed", "current", "not_taught"] as SchoolStatus[]).map((s) => <option key={s} value={s}>{s === "unsure" ? "School: not marked" : `School: ${SCHOOL[s].toLowerCase()}`}</option>)}
                              </select>
                            )}
                          </div>
                          <ol className="ax-ul">
                            {u.objectives.map((o) => (
                              <li key={o.id}>
                                <p className="ax-obj-c">{o.code} <span className="ax-state" data-state={o.state}>{STATE[o.state]}{o.review ? ", due for review" : ""}</span></p>
                                <p className="ax-obj-x">{o.name}</p>
                                {o.needs.length > 0 && <p className="ax-needs">Builds on {o.needs.map((n) => `${n.name} (${STATE[n.state].toLowerCase()})`).join("; ")}</p>}
                              </li>
                            ))}
                          </ol>
                          <p className="ax-note">
                            {u.resources.length > 0
                              ? <>To work from: {u.resources.map((r) => `${r.title}${r.marks ? ` (${r.marks} marks)` : r.pages ? ` (${r.pages})` : ""}${r.attempted ? ", done before" : ""}`).join("; ")}.</>
                              : "No practice papers or booklets for this topic yet."}
                          </p>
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
