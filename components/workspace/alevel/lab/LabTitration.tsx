"use client";

/**
 * An acid–base titration that behaves like one. 25.0 cm³ of an acid of
 * unknown concentration, phenolphthalein, 0.100 mol dm⁻³ NaOH in the
 * burette. The flask turns pink for good only once the NaOH added passes the
 * end point, which comes from the acid's real concentration. You read the
 * burette yourself, to the nearest 0.05 cm³, from a magnified scale; your
 * readings are checked against the true ones. Repeat until two titres
 * agree within 0.10 cm³, then work out the concentration.
 */

import { useEffect, useMemo, useState } from "react";
import { concordant, endPoint, newTitration } from "@/lib/alevel/lab";
import { check } from "@/lib/alevel/check";

type Run = { start: number; end: number | null; startRead: string; endRead: string; rough: boolean };

const round05 = (v: number) => Math.round(v * 20) / 20;

export default function LabTitration({ onResult }: { onResult: (r: { objective: string; correct: boolean }[]) => void }) {
  /* Drawn after the page loads: a random unknown on the server wouldn't match the browser's. */
  const [setup, setSetup] = useState<ReturnType<typeof newTitration> | null>(null);
  useEffect(() => { setSetup(newTitration()); }, []);
  const ep = useMemo(() => (setup ? endPoint(setup) : Infinity), [setup]);
  const [level, setLevel] = useState<number | null>(null); // burette reading now, cm³ (0 at the top)
  const [run, setRun] = useState<Run | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [readErr, setReadErr] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<string | null>(null);

  const added = run && level != null ? level - run.start : 0;
  const pink = added >= ep - 1e-9;
  const nearlyPink = !pink && added > ep - 0.6 && added > 0; // a flash of pink that fades, near the end
  const titres = runs.filter((r) => r.end != null && !r.rough).map((r) => Math.round((r.end! - r.start) * 100) / 100);
  const conc = concordant(titres);
  const mean = conc.length ? conc.reduce((a, b) => a + b, 0) / conc.length : null;

  function fill() {
    /* Not exactly zero, as in a real lab: the student reads where it is. */
    const start = round05(Math.random() * 1.2);
    setLevel(start);
    setRun({ start, end: null, startRead: "", endRead: "", rough: runs.length === 0 });
    setReadErr(null);
  }
  function add(v: number) {
    if (level == null || !run) return;
    setLevel(Math.min(50, round05(level + v)));
  }
  function finish() {
    if (!run || level == null) return;
    const s = Number(run.startRead), e = Number(run.endRead);
    if (!run.startRead || !run.endRead || !Number.isFinite(s) || !Number.isFinite(e)) { setReadErr("Read the burette at the start and the end, to the nearest 0.05 cm³."); return; }
    const offS = Math.abs(s - run.start) > 0.051, offE = Math.abs(e - level) > 0.051;
    if (offS || offE) { setReadErr(`Read it again: the ${offS ? "start" : "end"} reading is off. Read the bottom of the meniscus, at eye level.`); return; }
    if (Math.round(e * 100) % 5 !== 0 || Math.round(s * 100) % 5 !== 0) { setReadErr("Burette readings go to the nearest 0.05 cm³, so they end in 0 or 5 (e.g. 23.45)."); return; }
    setRuns([...runs, { ...run, end: level }]);
    setRun(null); setLevel(null); setReadErr(null);
  }
  function mark() {
    if (mean == null || !setup) return;
    const acidConc = (setup.baseConc * mean / 1000) / setup.ratio / (setup.aliquot / 1000);
    const v = check(answer, { kind: "number", value: acidConc, sf: 3 });
    if (v.result === "unreadable") { setVerdict(v.note ?? "Type a number."); return; }
    const ok = v.result === "correct";
    setVerdict(ok
      ? `Right: ${acidConc.toPrecision(3)} mol dm⁻³.`
      : `Not quite. n(NaOH) = 0.100 × ${mean.toFixed(2)}/1000; n(acid) = n(NaOH)${setup.ratio === 2 ? " ÷ 2 (H₂SO₄ is diprotic)" : ""}; c = n ÷ 0.0250 = ${acidConc.toPrecision(3)} mol dm⁻³.`);
    onResult([{ objective: "H432/2.1.4e", correct: ok }, { objective: "H432/2.1.3g", correct: ok }]);
  }
  function again() {
    setSetup(newTitration()); setRuns([]); setRun(null); setLevel(null); setAnswer(""); setVerdict(null); setReadErr(null);
  }

  if (!setup) return <p className="ax-meta">Setting up the bench…</p>;
  const acidName = setup.acid === "HCl" ? "hydrochloric acid, HCl" : "sulfuric acid, H₂SO₄";
  return (
    <div className="ax-lab">
      <p className="ax-card-m" style={{ marginTop: 0 }}>
        25.0 cm³ of {acidName} of unknown concentration is in the conical flask with phenolphthalein. The burette holds 0.100 mol dm⁻³ sodium hydroxide.
        {" "}{setup.acid === "H2SO4" ? "H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O." : "HCl + NaOH → NaCl + H₂O."}
      </p>
      <div className="ax-titr">
        <Burette level={level} />
        <div className="ax-titr-side">
          <div className="ax-flask" data-pink={pink || undefined} data-flash={nearlyPink || undefined} aria-label={pink ? "The flask is pink" : "The flask is colourless"}>
            <svg viewBox="0 0 120 120" aria-hidden><path d="M48 6h24v34l36 62a8 8 0 0 1-7 12H19a8 8 0 0 1-7-12l36-62z" className="ax-flask-glass" /><path d="M22 92h76l8 14a6 6 0 0 1-5 9H19a6 6 0 0 1-5-9z" className="ax-flask-liquid" /></svg>
            <span>{pink ? "Pink, and it stays" : nearlyPink ? "Pink where it lands, then it fades" : "Colourless"}</span>
          </div>
          {!run ? (
            <button type="button" className="ax-btn ax-btn--ink" onClick={fill}>{runs.length ? "Refill and take another 25.0 cm³" : "Fill the burette"}</button>
          ) : (
            <>
              <div className="ax-row">
                <button type="button" className="ax-quiet" onClick={() => add(1)}>Open the tap (1 cm³)</button>
                <button type="button" className="ax-quiet" onClick={() => add(0.1)}>Slowly (0.10 cm³)</button>
                <button type="button" className="ax-quiet" onClick={() => add(0.05)}>One drop</button>
              </div>
              <div className="ax-reads">
                <label className="ax-field">Start reading / cm³<input className="ax-input" inputMode="decimal" value={run.startRead} onChange={(e) => setRun({ ...run, startRead: e.target.value })} /></label>
                <label className="ax-field">End reading / cm³<input className="ax-input" inputMode="decimal" value={run.endRead} onChange={(e) => setRun({ ...run, endRead: e.target.value })} /></label>
              </div>
              <button type="button" className="ax-btn ax-btn--ink" onClick={finish}>{run.rough ? "Record the rough titre" : "Record this titre"}</button>
              {readErr && <p className="ax-error">{readErr}</p>}
              <p className="ax-note">{run.rough ? "First a rough titre: go fast to find roughly where the end point is." : "Go fast to about 1 cm³ before the rough titre, then drop by drop, swirling."}</p>
            </>
          )}
        </div>
      </div>

      {runs.length > 0 && (
        <table className="ax-table">
          <thead><tr><th></th>{runs.map((_, i) => <th key={i}>{i === 0 ? "Rough" : `Run ${i}`}</th>)}</tr></thead>
          <tbody>
            <tr><td>Final reading / cm³</td>{runs.map((r, i) => <td key={i}>{r.endRead}</td>)}</tr>
            <tr><td>Initial reading / cm³</td>{runs.map((r, i) => <td key={i}>{r.startRead}</td>)}</tr>
            <tr><td>Titre / cm³</td>{runs.map((r, i) => { const t = (r.end! - r.start).toFixed(2); return <td key={i} data-conc={!r.rough && conc.includes(Number(t)) || undefined}>{t}</td>; })}</tr>
          </tbody>
        </table>
      )}
      {mean != null ? (
        <section className="ax-card" style={{ marginTop: 14 }}>
          <p className="ax-card-t">Concordant: mean titre {mean.toFixed(2)} cm³</p>
          <p className="ax-card-m">Now calculate the concentration of the acid, in mol dm⁻³, to 3 significant figures.</p>
          <div className="ax-row">
            <input className="ax-input" style={{ maxWidth: 160, background: "var(--ax-bg)" }} value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Concentration" />
            {!verdict || verdict.startsWith("Type") ? <button type="button" className="ax-btn ax-btn--ink" onClick={mark}>Check</button> : <button type="button" className="ax-quiet" onClick={again}>A new unknown</button>}
          </div>
          {verdict && <p className="ax-note">{verdict}</p>}
        </section>
      ) : runs.length > 1 ? <p className="ax-note">No two titres agree within 0.10 cm³ yet: do another run.</p> : null}
      <p className="ax-note">A simulation for understanding the method and the calculation. It doesn&apos;t count towards the practical endorsement, which needs real practical work.</p>
    </div>
  );
}

/** A magnified burette scale around the meniscus: read the bottom of the curve. */
function Burette({ level }: { level: number | null }) {
  const view = level == null ? 0 : level;
  const top = view - 1.0; // show 2 cm³ of scale around the meniscus
  const y = (v: number) => ((v - top) / 2.0) * 240;
  const ticks: number[] = [];
  for (let v = Math.ceil(top * 10) / 10; v <= top + 2.0001; v = Math.round((v + 0.1) * 10) / 10) ticks.push(v);
  return (
    <div className="ax-burette" aria-label="Burette, magnified around the meniscus">
      <svg viewBox="0 0 120 240">
        <rect x="38" y="0" width="44" height="240" className="ax-bur-glass" />
        {level != null && <path d={`M38 ${y(level) - 5} Q60 ${y(level) + 5} 82 ${y(level) - 5} V240 H38 Z`} className="ax-bur-liquid" />}
        {ticks.map((v) => {
          const whole = Math.abs(v - Math.round(v)) < 1e-6, half = Math.abs(v * 2 - Math.round(v * 2)) < 1e-6;
          return (
            <g key={v.toFixed(1)}>
              <line x1="38" x2={whole ? 64 : half ? 56 : 48} y1={y(v)} y2={y(v)} className="ax-bur-tick" />
              {whole && <text x="90" y={y(v) + 4} className="ax-bur-num">{Math.round(v)}</text>}
            </g>
          );
        })}
      </svg>
      {level == null && <span className="ax-meta">Empty</span>}
    </div>
  );
}
