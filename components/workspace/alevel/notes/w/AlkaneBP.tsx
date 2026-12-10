"use client";

/** Boiling points of the straight-chain alkanes (C1 to C10), and of pentane's three isomers. */

import { useState } from "react";

const CHAIN = [["methane", -162], ["ethane", -89], ["propane", -42], ["butane", -1], ["pentane", 36], ["hexane", 69], ["heptane", 98], ["octane", 126], ["nonane", 151], ["decane", 174]] as const;
const ISOMERS = [["pentane", 36, "straight chain"], ["2-methylbutane", 28, "one branch"], ["2,2-dimethylpropane", 10, "two branches, nearly a ball"]] as const;

export default function AlkaneBP() {
  const [view, setView] = useState<"chain" | "branch">("chain");
  const W = 560, H = 260, x0 = 50, y0 = 200, lo = -180, hi = 190;
  const Y = (t: number) => y0 - ((t - lo) / (hi - lo)) * (y0 - 20);
  const rows = view === "chain" ? CHAIN.map(([n, t], i) => ({ n, t, l: `C${i + 1}` })) : ISOMERS.map(([n, t, d]) => ({ n, t, l: d }));
  const bw = (W - x0 - 20) / rows.length;
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="View">
        <button type="button" role="radio" aria-checked={view === "chain"} className="ax-choice" onClick={() => setView("chain")}>Longer chains</button>
        <button type="button" role="radio" aria-checked={view === "branch"} className="ax-choice" onClick={() => setView("branch")}>More branching (C₅H₁₂)</button>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Boiling points of alkanes">
        <line x1={x0} y1={Y(0)} x2={W - 10} y2={Y(0)} className="ax-svg-axis" />
        <line x1={x0} y1={20} x2={x0} y2={y0} className="ax-svg-axis" />
        {[-150, -100, -50, 0, 50, 100, 150].map((t) => <text key={t} x={x0 - 6} y={Y(t) + 4} className="ax-svg-label" textAnchor="end">{t}</text>)}
        <text x={12} y={110} className="ax-svg-label" textAnchor="middle" transform="rotate(-90 12 110)">Boiling point / °C</text>
        {rows.map((r, i) => {
          const x = x0 + i * bw + bw * 0.18, w = bw * 0.64, top = Math.min(Y(r.t), Y(0)), h = Math.abs(Y(r.t) - Y(0));
          return (
            <g key={r.n}>
              <rect x={x} y={top} width={w} height={Math.max(2, h)} rx={4} fill="var(--c)" opacity={0.85} />
              <text x={x + w / 2} y={r.t >= 0 ? top - 5 : top + h + 13} className="ax-svg-text ax-svg-text--sm" textAnchor="middle">{r.t}</text>
              <text x={x + w / 2} y={H - 30} className="ax-svg-label" textAnchor="middle">{view === "chain" ? r.l : r.n}</text>
              {view === "branch" && <text x={x + w / 2} y={H - 14} className="ax-svg-label" textAnchor="middle">{r.l}</text>}
            </g>
          );
        })}
      </svg>
      <div className="ax-lab-read"><span data-now>{view === "chain" ? "Each extra CH₂ adds electrons and surface area: stronger London forces, so a higher boiling point. Up to butane they're gases at room temperature." : "Same formula, same number of electrons, but branched molecules can't pack as closely: fewer points of contact, weaker London forces, lower boiling point."}</span></div>
    </div>
  );
}
