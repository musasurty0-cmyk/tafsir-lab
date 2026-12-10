"use client";

/** Summary statistics for a data set you type: mean, σ, median, quartiles, a box plot, and coding. */

import { useState } from "react";

function quart(xs: number[], p: number) {
  /* The position method Edexcel uses for raw data: np; whole → average with the next; else round up. */
  const np = xs.length * p;
  return Number.isInteger(np) ? (xs[np - 1] + xs[np]) / 2 : xs[Math.ceil(np) - 1];
}
const r = (v: number) => Number(v.toFixed(3)).toString().replace("-", "−");

export default function Stats() {
  const [raw, setRaw] = useState("2, 4, 4, 4, 5, 5, 7, 9");
  const [a, setA] = useState(0), [b, setB] = useState(1);
  const xs = raw.split(/[\s,;]+/).map(Number).filter((x) => Number.isFinite(x) && raw.trim() !== "").sort((p, q) => p - q);
  const ok = xs.length >= 2;
  const n = xs.length, mean = ok ? xs.reduce((s, x) => s + x, 0) / n : 0;
  const sd = ok ? Math.sqrt(xs.reduce((s, x) => s + x * x, 0) / n - mean * mean) : 0;
  const q1 = ok ? quart(xs, 0.25) : 0, med = ok ? quart(xs, 0.5) : 0, q3 = ok ? quart(xs, 0.75) : 0;
  const lo = ok ? xs[0] : 0, hi = ok ? xs[n - 1] : 1, pad = (hi - lo) * 0.1 || 1;
  const W = 560, X = (v: number) => 30 + ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (W - 60);
  return (
    <div className="ax-lab">
      <label className="ax-field">Data
        <input className="ax-input" value={raw} onChange={(e) => setRaw(e.target.value)} style={{ background: "var(--ax-bg)" }} />
      </label>
      {ok && (
        <>
          <svg viewBox={`0 0 ${W} 90`} className="ax-svg" role="img" aria-label="Box plot">
            <line x1={X(lo)} y1={45} x2={X(q1)} y2={45} className="ax-bond" /><line x1={X(q3)} y1={45} x2={X(hi)} y2={45} className="ax-bond" />
            <rect x={X(q1)} y={25} width={Math.max(1, X(q3) - X(q1))} height={40} rx={4} className="ax-svg-shade" stroke="var(--c-ink)" />
            <line x1={X(med)} y1={25} x2={X(med)} y2={65} stroke="var(--c-ink)" strokeWidth={3} />
            {[lo, hi].map((v, k) => <line key={k} x1={X(v)} y1={35} x2={X(v)} y2={55} className="ax-bond" />)}
            {[lo, q1, med, q3, hi].map((v, k) => <text key={k} x={X(v)} y={84} textAnchor="middle" className="ax-svg-label">{r(v)}</text>)}
          </svg>
          <div className="ax-lab-read">
            <span>n = {n} · mean = <b>{r(mean)}</b> · σ = <b>{r(sd)}</b> · variance = {r(sd * sd)}</span>
            <span>Q₁ = <b>{r(q1)}</b> · median = <b>{r(med)}</b> · Q₃ = <b>{r(q3)}</b> · IQR = {r(q3 - q1)}</span>
          </div>
          <p className="ax-card-t" style={{ fontSize: 15 }}>Coding: y = (x − a) ÷ b</p>
          <div className="ax-sliders">
            <label className="ax-field">a = {a}<input type="range" min={-10} max={10} value={a} onChange={(e) => setA(Number(e.target.value))} /></label>
            <label className="ax-field">b = {b}<input type="range" min={1} max={10} value={b} onChange={(e) => setB(Number(e.target.value))} /></label>
          </div>
          <div className="ax-lab-read"><span data-now>Coded mean = ({r(mean)} − {a}) ÷ {b} = <b>{r((mean - a) / b)}</b> · coded σ = {r(sd)} ÷ {b} = <b>{r(sd / b)}</b>. Subtracting a moves the mean but not σ; dividing by b scales both.</span></div>
        </>
      )}
    </div>
  );
}
