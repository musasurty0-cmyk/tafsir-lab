"use client";

/**
 * Natural selection on one gene. Each generation, genotypes survive in
 * proportion to their fitness; a finite population adds chance (drift).
 * The favoured allele's frequency is plotted over generations.
 */

import { useEffect, useState } from "react";

function run(start: number, s: number, n: number, gens: number, seed: number) {
  let q = start, r = seed;
  const rand = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const out = [q];
  for (let g = 0; g < gens; g++) {
    /* The favoured allele A: AA and Aa have fitness 1 + s, aa has 1. */
    const p = q, w = p * p * (1 + s) + 2 * p * (1 - p) * (1 + s) + (1 - p) ** 2;
    const pNext = (p * p * (1 + s) + p * (1 - p) * (1 + s)) / w;
    /* Drift: sample 2n alleles. */
    let k = 0;
    for (let i = 0; i < 2 * n; i++) if (rand() < pNext) k++;
    q = k / (2 * n);
    out.push(q);
  }
  return out;
}

export default function Selection() {
  const [s, setS] = useState(0.1), [n, setN] = useState(200), [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(1 + Math.floor(Math.random() * 100000)); }, []);
  const gens = 100, series = [0, 1, 2].map((k) => run(0.05, s, n, gens, seed * 3 + k));
  const W = 560, H = 230, x0 = 40, y0 = 200, X = (g: number) => x0 + (g / gens) * (W - x0 - 14), Y = (f: number) => y0 - f * (y0 - 16);
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Allele frequency over generations">
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" /><line x1={x0} y1={y0} x2={x0} y2={12} className="ax-svg-axis" />
        {[0, 0.5, 1].map((f) => <text key={f} x={x0 - 6} y={Y(f) + 4} className="ax-svg-label" textAnchor="end">{f}</text>)}
        {[0, 50, 100].map((g) => <text key={g} x={X(g)} y={y0 + 15} className="ax-svg-label" textAnchor="middle">{g}</text>)}
        <text x={(W + x0) / 2} y={H - 2} className="ax-svg-label" textAnchor="middle">Generations</text>
        {series.map((sr, k) => <path key={k} d={sr.map((f, g) => `${g ? "L" : "M"}${X(g).toFixed(1)} ${Y(f).toFixed(1)}`).join(" ")} className="ax-svg-curve" style={{ opacity: 1 - k * 0.3, strokeWidth: 2.2 }} />)}
      </svg>
      <div className="ax-sliders">
        <label className="ax-field">Advantage of the allele: {Math.round(s * 100)}%<input type="range" min={0} max={0.5} step={0.05} value={s} onChange={(e) => setS(Number(e.target.value))} /></label>
        <label className="ax-field">Population size: {n}<input type="range" min={10} max={1000} step={10} value={n} onChange={(e) => setN(Number(e.target.value))} /></label>
      </div>
      <div className="ax-lab-row"><button type="button" className="ax-quiet" onClick={() => setSeed(seed + 1)}>Run again</button></div>
      <div className="ax-lab-read"><span data-now>Three populations, each starting with the allele at 5%. {s === 0 ? "No advantage: frequencies just wander by chance (genetic drift), more in small populations." : "With an advantage, the allele spreads in an S-shape; small populations are more affected by chance, and can even lose it."}</span></div>
    </div>
  );
}
