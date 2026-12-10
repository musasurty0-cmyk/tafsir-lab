"use client";

/** Melting points across Period 3 (K), coloured by structure. */

import { useState } from "react";

const DATA: [string, number, "metallic" | "covalent" | "molecular", string][] = [
  ["Na", 371, "metallic", "1 delocalised electron per atom, Na⁺ ions"],
  ["Mg", 923, "metallic", "2 delocalised electrons per atom, smaller Mg²⁺"],
  ["Al", 933, "metallic", "3 delocalised electrons per atom, smaller Al³⁺"],
  ["Si", 1687, "covalent", "giant covalent: strong bonds throughout"],
  ["P", 317, "molecular", "P₄: 60 electrons"],
  ["S", 388, "molecular", "S₈: 128 electrons, the strongest London forces of these"],
  ["Cl", 172, "molecular", "Cl₂: 34 electrons"],
  ["Ar", 84, "molecular", "single atoms: 18 electrons"],
];
const COL = { metallic: "#3a6db5", covalent: "#7558b8", molecular: "#b5793b" };


export default function MeltingPoints() {
  const [k, setK] = useState(3);
  const W = 560, H = 250, x0 = 50, y0 = 210, bw = (W - x0 - 20) / DATA.length, Y = (v: number) => y0 - (v / 1800) * (y0 - 20);
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Melting points across Period 3">
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" /><line x1={x0} y1={y0} x2={x0} y2={14} className="ax-svg-axis" />
        {[0, 500, 1000, 1500].map((v) => <text key={v} x={x0 - 6} y={Y(v) + 4} className="ax-svg-label" textAnchor="end">{v}</text>)}
        <text x={14} y={110} className="ax-svg-label" textAnchor="middle" transform="rotate(-90 14 110)">Melting point / K</text>
        {DATA.map(([s, v, t], i) => (
          <g key={s} onClick={() => setK(i)} style={{ cursor: "pointer" }}>
            <rect x={x0 + i * bw + 8} y={Y(v)} width={bw - 16} height={y0 - Y(v)} rx={4} fill={COL[t]} opacity={k === i ? 1 : 0.7} />
            <text x={x0 + i * bw + bw / 2} y={Y(v) - 5} className="ax-svg-text ax-svg-text--sm" textAnchor="middle">{v}</text>
            <text x={x0 + i * bw + bw / 2} y={y0 + 16} className="ax-svg-text" textAnchor="middle">{s}</text>
          </g>
        ))}
        {Object.entries(COL).map(([t, c], i) => <g key={t}><rect x={W - 150} y={24 + i * 18} width={10} height={10} rx={2} fill={c} /><text x={W - 134} y={33 + i * 18} className="ax-svg-label">{t === "molecular" ? "simple molecular" : `giant ${t}`}</text></g>)}
      </svg>
      <div className="ax-lab-read"><span data-now><b>{DATA[k][0]}</b>, {DATA[k][1]} K: {DATA[k][3]}. Tap a bar.</span></div>
    </div>
  );
}
