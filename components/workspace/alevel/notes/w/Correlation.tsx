"use client";

/**
 * Correlation or causation? Made-up practice data that correlate well, and
 * a question about what they show. Labelled as invented, never as a finding.
 */

import { useState } from "react";

/* Invented: 14 countries, cars per 1000 people against CHD death rate. Both follow wealth and age. */
const DATA = [[80, 95], [120, 120], [150, 118], [200, 160], [240, 150], [300, 190], [330, 210], [380, 205], [420, 240], [460, 238], [500, 270], [540, 262], [580, 300], [620, 295]];
function r(xs: number[], ys: number[]) {
  const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
}

export default function Correlation() {
  const [pick, setPick] = useState<number | null>(null);
  const W = 560, H = 270, x0 = 50, y0 = 230, X = (v: number) => x0 + (v / 700) * (W - x0 - 14), Y = (v: number) => y0 - (v / 320) * (y0 - 14);
  const rr = r(DATA.map((d) => d[0]), DATA.map((d) => d[1]));
  const opts = [
    { t: "Yes: owning cars causes heart disease", ok: false },
    { t: "No: a correlation alone doesn't show causation; a third factor such as wealth (richer diets, less exercise, older populations) could explain both", ok: true },
    { t: "No: the correlation is too weak to mean anything", ok: false },
  ];
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Scatter graph of cars per 1000 people against CHD deaths">
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" /><line x1={x0} y1={y0} x2={x0} y2={10} className="ax-svg-axis" />
        <text x={(W + x0) / 2} y={H - 4} className="ax-svg-label" textAnchor="middle">Cars per 1000 people</text>
        <text x={14} y={y0 / 2} className="ax-svg-label" textAnchor="middle" transform={`rotate(-90 14 ${y0 / 2})`}>CHD deaths per 100 000</text>
        {DATA.map(([a, b], i) => <circle key={i} cx={X(a)} cy={Y(b)} r={5} fill="var(--c)" />)}
        <text x={W - 20} y={30} className="ax-svg-text" textAnchor="end">r = {rr.toFixed(2)}</text>
        <text x={W - 20} y={50} className="ax-svg-label" textAnchor="end">Invented data, for practice</text>
      </svg>
      <p className="ax-card-t" style={{ fontSize: 15 }}>There is a strong positive correlation. Does this show that car ownership causes heart disease?</p>
      <div className="ax-q-opts">
        {opts.map((o, i) => <button key={i} type="button" className="ax-q-opt" data-state={pick == null ? undefined : o.ok ? "right" : pick === i ? "wrong" : undefined} onClick={() => setPick(i)}>{o.t}</button>)}
      </div>
      {pick != null && <p className="ax-note" style={{ margin: 0 }}>{opts[pick].ok ? "Right. To show causation you'd need a mechanism, and a study that controls for the other variables." : "Look again: r is close to 1, so it's a strong correlation. The question is what's behind it."}</p>}
    </div>
  );
}
