"use client";

/**
 * A combustion calorimetry experiment. Weigh the burner, heat a can of
 * water, weigh again, then work out ΔcH from your own readings. Some heat is
 * always lost (as in a real lab), so your value comes out less exothermic
 * than the data book's, which is the point to explain.
 */

import { useEffect, useState } from "react";
import { check } from "@/lib/alevel/check";

const FUELS = [
  { id: "methanol", name: "Methanol, CH₃OH", M: 32.0, dH: -726 },
  { id: "ethanol", name: "Ethanol, C₂H₅OH", M: 46.0, dH: -1367 },
  { id: "propanol", name: "Propan-1-ol, C₃H₇OH", M: 60.0, dH: -2021 },
  { id: "butanol", name: "Butan-1-ol, C₄H₉OH", M: 74.0, dH: -2676 },
];

export default function Calorimeter() {
  const [fuel, setFuel] = useState(FUELS[1]);
  const [water, setWater] = useState(150);
  const [eff, setEff] = useState(0.55);
  const [start] = useState({ T: 19.5, m: 182.41 });
  const [burnt, setBurnt] = useState(0); // grams
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<string | null>(null);
  useEffect(() => { setEff(0.45 + Math.random() * 0.15); }, [fuel]);

  const n = burnt / fuel.M;
  const q = eff * n * -fuel.dH * 1000; // J reaching the water
  const dT = q / (water * 4.18);
  const T = Math.round((start.T + dT) * 10) / 10;
  const mAfter = Math.round((start.m - burnt) * 100) / 100;
  const measured = { dT: Math.round((T - start.T) * 10) / 10, dm: Math.round((start.m - mAfter) * 100) / 100 };
  const theirs = measured.dm > 0 ? -(water * 4.18 * measured.dT / 1000) / (measured.dm / fuel.M) : 0;

  function mark() {
    const v = check(answer, { kind: "number", value: theirs, tol: Math.abs(theirs) * 0.02 });
    if (v.result === "unreadable") { setVerdict(v.note ?? "Type a number, in kJ mol⁻¹."); return; }
    setVerdict(v.result === "correct"
      ? `Right, from your readings: about ${Math.round(theirs)} kJ mol⁻¹. The data book says ${fuel.dH}. Yours is ${Math.round((1 - theirs / fuel.dH) * 100)}% less exothermic: heat lost to the air and the can, and some incomplete combustion.`
      : `Not quite. q = ${water} × 4.18 × ${measured.dT} = ${Math.round(water * 4.18 * measured.dT)} J; n = ${measured.dm} ÷ ${fuel.M} = ${(measured.dm / fuel.M).toFixed(5)} mol; ΔcH = −q ÷ n, in kJ: ${Math.round(theirs)} kJ mol⁻¹.`);
  }

  return (
    <div className="ax-lab">
      <div className="ax-row">
        <select className="ax-select" value={fuel.id} onChange={(e) => { setFuel(FUELS.find((f) => f.id === e.target.value)!); setBurnt(0); setVerdict(null); }} aria-label="Fuel" style={{ height: 38 }}>
          {FUELS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <label className="ax-field" style={{ flex: 1, minWidth: 200 }}>Water in the can: {water} g
          <input type="range" min={100} max={300} step={50} value={water} disabled={burnt > 0} onChange={(e) => setWater(Number(e.target.value))} />
        </label>
      </div>
      <div className="ax-cal">
        <svg viewBox="0 0 220 200" className="ax-svg" aria-hidden>
          <rect x="60" y="20" width="100" height="80" rx="6" className="ax-svg-can" />
          <rect x="63" y={100 - 60 * (water / 300)} width="94" height={60 * (water / 300) - 3} className="ax-svg-water" />
          <line x1="140" y1="8" x2="140" y2="90" className="ax-svg-thermo" />
          {burnt > 0 && burnt < 1.8 && <path d="M110 150 q -10 -14 0 -30 q 10 16 0 30" className="ax-svg-flame" />}
          <rect x="88" y="150" width="44" height="34" rx="6" className="ax-svg-burner" />
          <rect x="106" y="140" width="8" height="12" className="ax-svg-burner" />
        </svg>
        <table className="ax-table">
          <tbody>
            <tr><td>Burner before</td><td>{start.m.toFixed(2)} g</td></tr>
            <tr><td>Burner after</td><td>{burnt ? `${mAfter.toFixed(2)} g` : "—"}</td></tr>
            <tr><td>Water at start</td><td>{start.T.toFixed(1)} °C</td></tr>
            <tr><td>Water now</td><td>{T.toFixed(1)} °C</td></tr>
          </tbody>
        </table>
      </div>
      <div className="ax-lab-row">
        <button type="button" className="ax-btn ax-btn--ink" disabled={dT > 40} onClick={() => { setBurnt((b) => Math.round((b + 0.15 + Math.random() * 0.05) * 100) / 100); setVerdict(null); }}>{burnt ? "Burn for longer" : "Light the burner"}</button>
        <button type="button" className="ax-quiet" onClick={() => { setBurnt(0); setAnswer(""); setVerdict(null); }}>Start again</button>
      </div>
      {burnt > 0 && (
        <section className="ax-card">
          <p className="ax-card-t">Your result</p>
          <p className="ax-card-m">From your readings, calculate ΔcH of {fuel.name.split(",")[0].toLowerCase()} in kJ mol⁻¹. Use c = 4.18 J g⁻¹ K⁻¹ and M = {fuel.M.toFixed(1)} g mol⁻¹.</p>
          <div className="ax-row">
            <input className="ax-input" style={{ maxWidth: 160, background: "var(--ax-bg)" }} value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="ΔcH in kJ per mole" placeholder="e.g. -950" />
            <button type="button" className="ax-btn ax-btn--ink" onClick={mark}>Check</button>
          </div>
          {verdict && <p className="ax-note">{verdict}</p>}
        </section>
      )}
    </div>
  );
}
