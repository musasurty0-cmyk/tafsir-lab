"use client";

/** Mass spectra of real elements (isotopic abundances, %), and A_r worked out from the peaks. */

import { useState } from "react";
import { check } from "@/lib/alevel/check";

const ELEMENTS: Record<string, { name: string; peaks: [number, number][] }> = {
  Cl: { name: "Chlorine", peaks: [[35, 75.8], [37, 24.2]] },
  B: { name: "Boron", peaks: [[10, 19.9], [11, 80.1]] },
  Mg: { name: "Magnesium", peaks: [[24, 79.0], [25, 10.0], [26, 11.0]] },
  Br: { name: "Bromine", peaks: [[79, 50.7], [81, 49.3]] },
  Cu: { name: "Copper", peaks: [[63, 69.2], [65, 30.8]] },
  Ne: { name: "Neon", peaks: [[20, 90.5], [21, 0.3], [22, 9.2]] },
};

export default function MassSpectrum() {
  const [el, setEl] = useState("Mg");
  const [ans, setAns] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const e = ELEMENTS[el];
  const total = e.peaks.reduce((s, [, a]) => s + a, 0), Ar = e.peaks.reduce((s, [m, a]) => s + m * a, 0) / total;
  const lo = e.peaks[0][0] - 2, hi = e.peaks[e.peaks.length - 1][0] + 2;
  const W = 560, H = 240, x0 = 50, y0 = 200, X = (m: number) => x0 + ((m - lo) / (hi - lo)) * (W - x0 - 20), Y = (a: number) => y0 - (a / 100) * (y0 - 20);
  function go() {
    const v = check(ans, { kind: "number", value: Ar, tol: 0.015 });
    if (v.result === "unreadable") { setMsg("Type a number."); return; }
    setMsg(v.result === "correct" ? `Right: ${Ar.toFixed(2)}.` : `Not quite. (${e.peaks.map(([m, a]) => `${m} × ${a}`).join(" + ")}) ÷ ${Number(total.toFixed(1))} = ${Ar.toFixed(2)}.`);
  }
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Element">
        {Object.entries(ELEMENTS).map(([k, x]) => <button key={k} type="button" role="radio" aria-checked={el === k} className="ax-choice" onClick={() => { setEl(k); setAns(""); setMsg(null); }}>{x.name}</button>)}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label={`Mass spectrum of ${e.name}`}>
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" /><line x1={x0} y1={y0} x2={x0} y2={14} className="ax-svg-axis" />
        {[0, 25, 50, 75, 100].map((a) => <text key={a} x={x0 - 6} y={Y(a) + 4} className="ax-svg-label" textAnchor="end">{a}</text>)}
        {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((m) => <text key={m} x={X(m)} y={y0 + 15} className="ax-svg-label" textAnchor="middle">{m}</text>)}
        <text x={(W + x0) / 2} y={H - 2} className="ax-svg-label" textAnchor="middle">m/z</text>
        <text x={14} y={y0 / 2 + 10} className="ax-svg-label" textAnchor="middle" transform={`rotate(-90 14 ${y0 / 2 + 10})`}>Abundance / %</text>
        {e.peaks.map(([m, a]) => <g key={m}><line x1={X(m)} y1={y0} x2={X(m)} y2={Y(a)} className="ax-peak" /><text x={X(m)} y={Y(a) - 6} className="ax-svg-text ax-svg-text--sm" textAnchor="middle">{a}</text></g>)}
      </svg>
      <div className="ax-row">
        <input className="ax-input" style={{ maxWidth: 140, background: "var(--ax-bg)" }} value={ans} onChange={(ev) => setAns(ev.target.value)} placeholder="Aᵣ" aria-label="Relative atomic mass" />
        <button type="button" className="ax-btn ax-btn--ink" onClick={go} disabled={!ans.trim()}>Check my Aᵣ</button>
      </div>
      {msg && <p className="ax-note" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
