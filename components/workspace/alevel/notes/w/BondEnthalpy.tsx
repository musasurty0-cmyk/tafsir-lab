"use client";

/**
 * Count the bonds yourself. Pick a reaction, set how many of each bond are
 * broken and made, then check your counts; ΔH = broken − made builds up as
 * an energy-in, energy-out bar.
 */

import { useState } from "react";

const BE: Record<string, number> = { "H–H": 436, "Cl–Cl": 243, "H–Cl": 432, "C–H": 413, "O=O": 498, "C=O": 805, "O–H": 464, "C=C": 612, "C–C": 347, "Br–Br": 193, "C–Br": 290, "N≡N": 945, "N–H": 391 };
const RX = [
  { id: "hcl", eq: "H₂ + Cl₂ → 2HCl", broken: { "H–H": 1, "Cl–Cl": 1 }, made: { "H–Cl": 2 } },
  { id: "ch4", eq: "CH₄ + 2O₂ → CO₂ + 2H₂O", broken: { "C–H": 4, "O=O": 2 }, made: { "C=O": 2, "O–H": 4 } },
  { id: "ethene", eq: "C₂H₄ + H₂ → C₂H₆", broken: { "C=C": 1, "C–H": 4, "H–H": 1 }, made: { "C–C": 1, "C–H": 6 } },
  { id: "br", eq: "C₂H₄ + Br₂ → C₂H₄Br₂", broken: { "C=C": 1, "C–H": 4, "Br–Br": 1 }, made: { "C–C": 1, "C–H": 4, "C–Br": 2 } },
  { id: "nh3", eq: "N₂ + 3H₂ → 2NH₃", broken: { "N≡N": 1, "H–H": 3 }, made: { "N–H": 6 } },
] as const;

export default function BondEnthalpy() {
  const [rx, setRx] = useState<(typeof RX)[number]>(RX[1]);
  const bonds = [...new Set([...Object.keys(rx.broken), ...Object.keys(rx.made)])];
  const [b, setB] = useState<Record<string, number>>({});
  const [m, setM] = useState<Record<string, number>>({});
  const [checked, setChecked] = useState(false);
  const inE = bonds.reduce((s, k) => s + (b[k] ?? 0) * BE[k], 0);
  const outE = bonds.reduce((s, k) => s + (m[k] ?? 0) * BE[k], 0);
  const right = bonds.every((k) => (b[k] ?? 0) === ((rx.broken as Record<string, number>)[k] ?? 0) && (m[k] ?? 0) === ((rx.made as Record<string, number>)[k] ?? 0));
  const max = Math.max(inE, outE, 1);
  const step = (set: typeof setB, cur: Record<string, number>, k: string, d: number) => { set({ ...cur, [k]: Math.max(0, (cur[k] ?? 0) + d) }); setChecked(false); };
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Reaction">
        {RX.map((r) => <button key={r.id} type="button" role="radio" aria-checked={rx.id === r.id} className="ax-choice" onClick={() => { setRx(r); setB({}); setM({}); setChecked(false); }}>{r.eq}</button>)}
      </div>
      <table className="ax-table ax-bonds">
        <thead><tr><th>Bond</th><th>kJ mol⁻¹</th><th>Broken</th><th>Made</th></tr></thead>
        <tbody>
          {bonds.map((k) => (
            <tr key={k} data-bad={checked && ((b[k] ?? 0) !== ((rx.broken as Record<string, number>)[k] ?? 0) || (m[k] ?? 0) !== ((rx.made as Record<string, number>)[k] ?? 0)) || undefined}>
              <td><b>{k}</b></td><td>{BE[k]}</td>
              <td><span className="ax-stepper"><button type="button" onClick={() => step(setB, b, k, -1)} aria-label={`One fewer ${k} broken`}>−</button><output>{b[k] ?? 0}</output><button type="button" onClick={() => step(setB, b, k, 1)} aria-label={`One more ${k} broken`}>+</button></span></td>
              <td><span className="ax-stepper"><button type="button" onClick={() => step(setM, m, k, -1)} aria-label={`One fewer ${k} made`}>−</button><output>{m[k] ?? 0}</output><button type="button" onClick={() => step(setM, m, k, 1)} aria-label={`One more ${k} made`}>+</button></span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ax-energybars" aria-label="Energy in and out">
        <span>In (broken)</span><i style={{ width: `${(inE / max) * 100}%` }} data-k="in" /><b>+{inE}</b>
        <span>Out (made)</span><i style={{ width: `${(outE / max) * 100}%` }} data-k="out" /><b>−{outE}</b>
      </div>
      <div className="ax-lab-read">
        <span>ΔH = {inE} − {outE} = <b>{inE - outE > 0 ? "+" : inE - outE < 0 ? "−" : ""}{Math.abs(inE - outE)} kJ mol⁻¹</b>{inE || outE ? (inE - outE < 0 ? ": more energy out than in, so exothermic." : inE - outE > 0 ? ": more energy in than out, so endothermic." : "") : ""}</span>
      </div>
      <div className="ax-lab-row">
        <button type="button" className="ax-btn ax-btn--ink" onClick={() => setChecked(true)}>Check my counts</button>
        {checked && <span className="ax-note" style={{ margin: 0 }}>{right ? "All right. Draw every bond out and this is easy." : "The rows marked aren't right yet. Draw out each molecule with all its bonds and count again."}</span>}
      </div>
    </div>
  );
}
