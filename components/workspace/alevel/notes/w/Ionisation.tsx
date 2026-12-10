"use client";

/** First ionisation energies for H to Ca, and successive ionisation energies (log scale) for Na to Si. Data in kJ mol⁻¹. */

import { useState } from "react";

const FIRST: [string, number][] = [["H", 1312], ["He", 2372], ["Li", 520], ["Be", 900], ["B", 801], ["C", 1086], ["N", 1402], ["O", 1314], ["F", 1681], ["Ne", 2081], ["Na", 496], ["Mg", 738], ["Al", 578], ["Si", 787], ["P", 1012], ["S", 1000], ["Cl", 1251], ["Ar", 1521], ["K", 419], ["Ca", 590]];
const SUCC: Record<string, number[]> = {
  Na: [496, 4562, 6910, 9543, 13354, 16613, 20117, 25496, 28932, 141362, 159076],
  Mg: [738, 1451, 7733, 10543, 13630, 18020, 21711, 25661, 31653, 35458, 169988, 189368],
  Al: [578, 1817, 2745, 11577, 14842, 18379, 23326, 27465, 31853, 38473, 42647, 201266, 222316],
  Si: [787, 1577, 3232, 4356, 16091, 19805, 23780, 29287, 33878, 38726, 45962, 50502, 235196, 257923],
};

export default function Ionisation() {
  const [view, setView] = useState<"first" | "succ">("first");
  const [el, setEl] = useState("Mg");
  const W = 560, H = 260, x0 = 50, y0 = 220;
  if (view === "first") {
    const X = (i: number) => x0 + 10 + i * ((W - x0 - 20) / 19), Y = (v: number) => y0 - (v / 2500) * (y0 - 20);
    const path = FIRST.map(([, v], i) => `${i ? "L" : "M"}${X(i)} ${Y(v)}`).join(" ");
    return (
      <div className="ax-lab">
        <Toggle view={view} setView={setView} />
        <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="First ionisation energies">
          <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" /><line x1={x0} y1={y0} x2={x0} y2={14} className="ax-svg-axis" />
          {[0, 500, 1000, 1500, 2000, 2500].map((v) => <text key={v} x={x0 - 6} y={Y(v) + 4} className="ax-svg-label" textAnchor="end">{v}</text>)}
          <path d={path} className="ax-svg-curve" />
          {FIRST.map(([s, v], i) => <g key={s}><circle cx={X(i)} cy={Y(v)} r={4} fill="var(--c)" /><text x={X(i)} y={y0 + 15} className="ax-svg-label" textAnchor="middle">{s}</text></g>)}
          <text x={X(4)} y={Y(801) + 18} className="ax-svg-text ax-svg-text--sm ax-svg-text--c" textAnchor="middle">B: 2p</text>
          <text x={X(7) + 4} y={Y(1314) + 18} className="ax-svg-text ax-svg-text--sm ax-svg-text--c" textAnchor="middle">O: paired 2p</text>
        </svg>
        <div className="ax-lab-read"><span data-now>Rising across each period, falling at each new period (a new shell). The small dips at B and O repeat at Al and S. Noble gases are the peaks; Group 1 the troughs.</span></div>
      </div>
    );
  }
  const vals = SUCC[el], lg = (v: number) => Math.log10(v);
  const bw = (W - x0 - 20) / vals.length, Y = (v: number) => y0 - ((lg(v) - 2.5) / 3) * (y0 - 20);
  const jump = vals.findIndex((v, i) => i > 0 && v / vals[i - 1] > 2.5);
  return (
    <div className="ax-lab">
      <Toggle view={view} setView={setView} />
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Element">
        {Object.keys(SUCC).map((k) => <button key={k} type="button" role="radio" aria-checked={el === k} className="ax-choice" onClick={() => setEl(k)}>{k}</button>)}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label={`Successive ionisation energies of ${el}`}>
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" /><line x1={x0} y1={y0} x2={x0} y2={14} className="ax-svg-axis" />
        {[1000, 10000, 100000].map((v) => <text key={v} x={x0 - 6} y={Y(v) + 4} className="ax-svg-label" textAnchor="end">{v >= 1000 ? `${v / 1000}k` : v}</text>)}
        {vals.map((v, i) => <g key={i}><rect x={x0 + i * bw + 3} y={Y(v)} width={bw - 6} height={y0 - Y(v)} rx={3} fill={i >= jump && jump > 0 && i < (vals.length - 2) ? "var(--c)" : i >= vals.length - 2 ? "#c4553a" : "color-mix(in srgb, var(--c) 45%, transparent)"} /><text x={x0 + i * bw + bw / 2} y={y0 + 15} className="ax-svg-label" textAnchor="middle">{i + 1}</text></g>)}
        <text x={(W + x0) / 2} y={H - 4} className="ax-svg-label" textAnchor="middle">Electron removed (log scale of energy)</text>
      </svg>
      <div className="ax-lab-read"><span data-now>The first big jump comes after electron {jump}: {el} has {jump} outer electron{jump > 1 ? "s" : ""}, so it&apos;s in Group {jump}. The next jump (red) is the move into the first shell, right by the nucleus.</span></div>
    </div>
  );
}

function Toggle({ view, setView }: { view: string; setView: (v: "first" | "succ") => void }) {
  return (
    <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="View">
      <button type="button" role="radio" aria-checked={view === "first"} className="ax-choice" onClick={() => setView("first")}>First ionisation energies</button>
      <button type="button" role="radio" aria-checked={view === "succ"} className="ax-choice" onClick={() => setView("succ")}>Successive ionisation energies</button>
    </div>
  );
}
