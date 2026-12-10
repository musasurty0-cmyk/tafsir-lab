"use client";

/** B(n, p) as bars; in test mode, H₀: p = p₀ against a one-tailed alternative, with the critical region found at the chosen level. */

import { useState } from "react";

const C = (n: number, r: number) => { let v = 1; for (let i = 1; i <= r; i++) v = (v * (n - r + i)) / i; return v; };
const pmf = (n: number, p: number) => Array.from({ length: n + 1 }, (_, r) => C(n, r) * p ** r * (1 - p) ** (n - r));

export default function Binomial({ props }: { props: Record<string, unknown> }) {
  const test = !!props.test;
  const [n, setN] = useState(20), [p, setP] = useState(0.5), [lvl, setLvl] = useState(0.05), [tail, setTail] = useState<"upper" | "lower">("upper"), [obs, setObs] = useState(15);
  const probs = pmf(n, p), max = Math.max(...probs);
  /* Critical region: the most extreme values whose total probability stays at or under the level. */
  let cv = -1, actual = 0;
  if (test) {
    if (tail === "upper") { let s = 0; for (let r = n; r >= 0; r--) { if (s + probs[r] > lvl) break; s += probs[r]; cv = r; } actual = s; }
    else { let s = 0; for (let r = 0; r <= n; r++) { if (s + probs[r] > lvl) break; s += probs[r]; cv = r; } actual = s; }
  }
  const inCR = (r: number) => test && cv >= 0 && (tail === "upper" ? r >= cv : r <= cv);
  const pval = tail === "upper" ? probs.slice(obs).reduce((a, b) => a + b, 0) : probs.slice(0, obs + 1).reduce((a, b) => a + b, 0);
  const W = 560, H = 220, x0 = 30, y0 = 190, bw = (W - x0 - 10) / (n + 1);
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label={`Binomial distribution B(${n}, ${p})`}>
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" />
        {probs.map((q, r) => (
          <g key={r}>
            <rect x={x0 + r * bw + bw * 0.1} y={y0 - (q / max) * 160} width={bw * 0.8} height={(q / max) * 160} rx={2} fill={inCR(r) ? "#c4553a" : "var(--c)"} opacity={test && r === obs ? 1 : 0.8} stroke={test && r === obs ? "var(--ax-text)" : "none"} strokeWidth={2} />
            {(n <= 20 || r % 5 === 0) && <text x={x0 + r * bw + bw / 2} y={y0 + 14} className="ax-svg-label" textAnchor="middle">{r}</text>}
          </g>
        ))}
      </svg>
      <div className="ax-sliders">
        <label className="ax-field">n = {n}<input type="range" min={5} max={40} value={n} onChange={(e) => { setN(Number(e.target.value)); setObs(Math.min(obs, Number(e.target.value))); }} /></label>
        <label className="ax-field">p = {p.toFixed(2)}<input type="range" min={0.05} max={0.95} step={0.05} value={p} onChange={(e) => setP(Number(e.target.value))} /></label>
        {test && <label className="ax-field">Observed: {obs}<input type="range" min={0} max={n} value={obs} onChange={(e) => setObs(Number(e.target.value))} /></label>}
      </div>
      {test && (
        <div className="ax-row">
          <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Alternative">
            <button type="button" role="radio" aria-checked={tail === "upper"} className="ax-choice" onClick={() => setTail("upper")}>H₁: p &gt; {p.toFixed(2)}</button>
            <button type="button" role="radio" aria-checked={tail === "lower"} className="ax-choice" onClick={() => setTail("lower")}>H₁: p &lt; {p.toFixed(2)}</button>
          </div>
          <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Significance level">
            {[0.1, 0.05, 0.01].map((l) => <button key={l} type="button" role="radio" aria-checked={lvl === l} className="ax-choice" onClick={() => setLvl(l)}>{l * 100}%</button>)}
          </div>
        </div>
      )}
      <div className="ax-lab-read">
        {!test && <span>Mean np = <b>{(n * p).toFixed(1)}</b>. {p === 0.5 ? "Symmetrical when p = 0.5." : p < 0.5 ? "Skewed: most results are low." : "Skewed: most results are high."}</span>}
        {test && <>
          <span>Critical region (red): <b>{cv < 0 ? "none possible at this level" : tail === "upper" ? `X ≥ ${cv}` : `X ≤ ${cv}`}</b>{cv >= 0 ? `, actual significance level ${(actual * 100).toFixed(2)}%` : ""}.</span>
          <span data-now>P(X {tail === "upper" ? "≥" : "≤"} {obs}) = <b>{pval.toFixed(4)}</b> {pval <= lvl ? `≤ ${lvl}: reject H₀. There is evidence that p ${tail === "upper" ? ">" : "<"} ${p.toFixed(2)}.` : `> ${lvl}: insufficient evidence to reject H₀.`}</span>
        </>}
      </div>
    </div>
  );
}
