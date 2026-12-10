"use client";

/**
 * Polygenic inheritance: n genes, each with an allele that adds one unit
 * (frequency ½), so the number of "adding" alleles in 2n copies follows a
 * binomial distribution. Add environmental spread and it becomes smooth.
 */

import { useState } from "react";

const C = (n: number, r: number) => { let v = 1; for (let i = 1; i <= r; i++) v = (v * (n - r + i)) / i; return v; };

export default function Polygenic() {
  const [genes, setGenes] = useState(1);
  const [env, setEnv] = useState(false);
  const n = 2 * genes, probs = Array.from({ length: n + 1 }, (_, k) => C(n, k) / 2 ** n);
  const W = 560, H = 220, x0 = 30, y0 = 190, max = Math.max(...probs);
  const bw = (W - x0 - 20) / (n + 1);
  /* With the environment: blur each bar into a normal curve. */
  const sd = env ? 0.6 : 0;
  const curve = env ? Array.from({ length: 201 }, (_, i) => { const x = -0.5 + (i / 200) * (n + 1); const y = probs.reduce((s, p, k) => s + p * Math.exp(-((x - k) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI)), 0); return [x, y] as const; }) : [];
  const cmax = env ? Math.max(...curve.map((c) => c[1])) : 1;
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Distribution of phenotypes">
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" />
        {!env && probs.map((p, k) => <rect key={k} x={x0 + k * bw + bw * 0.12} y={y0 - (p / max) * 160} width={bw * 0.76} height={(p / max) * 160} rx="3" fill="var(--c)" opacity="0.85" />)}
        {env && <path d={curve.map(([x, y], i) => `${i ? "L" : "M"}${x0 + (x + 0.5) * bw} ${y0 - (y / cmax) * 160}`).join(" ")} className="ax-svg-curve" />}
        <text x={W / 2} y={H - 4} className="ax-svg-label" textAnchor="middle">Phenotype (e.g. height) →</text>
      </svg>
      <div className="ax-sliders">
        <label className="ax-field">Genes controlling it: {genes}<input type="range" min={1} max={8} value={genes} onChange={(e) => setGenes(Number(e.target.value))} /></label>
      </div>
      <div className="ax-lab-row"><button type="button" className="ax-quiet" aria-pressed={env} onClick={() => setEnv(!env)}>{env ? "Remove the environment's effect" : "Add the environment's effect"}</button></div>
      <div className="ax-lab-read"><span data-now>{genes === 1 && !env ? "One gene, two alleles: three distinct phenotypes. Discontinuous variation." : env ? "Many genes plus the environment: a smooth bell curve. Continuous variation." : `${genes} genes: ${n + 1} possible phenotypes, most people near the middle. Add the environment to fill the gaps.`}</span></div>
    </div>
  );
}
