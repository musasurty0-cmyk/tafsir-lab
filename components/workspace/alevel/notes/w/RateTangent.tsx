"use client";

/**
 * Gas volume against time for a reaction that slows down as it runs out.
 * Slide along the curve: the tangent and its gradient (the rate at that
 * moment) are drawn, with the triangle you'd draw on paper.
 */

import { useState } from "react";

const VMAX = 80, K = 0.05, TMAX = 120;
const V = (t: number) => VMAX * (1 - Math.exp(-K * t));
const dV = (t: number) => VMAX * K * Math.exp(-K * t);

export default function RateTangent() {
  const [t, setT] = useState(20);
  const W = 560, H = 300, x0 = 62, y0 = 260, X = (s: number) => x0 + (s / TMAX) * (W - x0 - 16), Y = (v: number) => y0 - (v / 90) * (y0 - 16);
  const curve = Array.from({ length: 121 }, (_, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(V(i)).toFixed(1)}`).join(" ");
  const m = dV(t), v = V(t);
  /* The tangent across a wide stretch, and a triangle 30 s wide on it. */
  const t1 = Math.max(0, t - 40), t2 = Math.min(TMAX, t + 40);
  const line = (s: number) => v + m * (s - t);
  const a = Math.max(0, t - 15), b = a + 30;
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Volume of gas against time, with a tangent">
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" />
        <line x1={x0} y1={y0} x2={x0} y2={10} className="ax-svg-axis" />
        {[0, 20, 40, 60, 80, 100, 120].map((s) => <text key={s} x={X(s)} y={y0 + 16} className="ax-svg-label" textAnchor="middle">{s}</text>)}
        {[0, 20, 40, 60, 80].map((s) => <text key={s} x={x0 - 8} y={Y(s) + 4} className="ax-svg-label" textAnchor="end">{s}</text>)}
        <text x={(W + x0) / 2} y={H - 4} className="ax-svg-label" textAnchor="middle">Time / s</text>
        <text x={14} y={y0 / 2} className="ax-svg-label" textAnchor="middle" transform={`rotate(-90 14 ${y0 / 2})`}>Volume of gas / cm³</text>
        <defs><clipPath id="rt-clip"><rect x={x0} y={10} width={W - x0 - 10} height={y0 - 10} /></clipPath></defs>
        <path d={curve} className="ax-svg-curve" />
        <line clipPath="url(#rt-clip)" x1={X(t1)} y1={Y(line(t1))} x2={X(t2)} y2={Y(line(t2))} className="ax-svg-arrow ax-svg-arrow--c" />
        <path d={`M${X(a)} ${Y(line(a))} L${X(b)} ${Y(line(a))} L${X(b)} ${Y(line(b))}`} className="ax-svg-dash ax-svg-dash--c" fill="none" />
        <text x={(X(a) + X(b)) / 2} y={Y(line(a)) + 16} className="ax-svg-text ax-svg-text--sm" textAnchor="middle">30 s</text>
        <text x={X(b) + 6} y={(Y(line(a)) + Y(line(b))) / 2 + 4} className="ax-svg-text ax-svg-text--sm">{(m * 30).toFixed(1)} cm³</text>
        <circle cx={X(t)} cy={Y(v)} r={6} fill="var(--c)" />
      </svg>
      <div className="ax-lab-read">
        <span>At {t} s: rate = gradient of the tangent = {(m * 30).toFixed(1)} ÷ 30 = <b>{m.toFixed(2)} cm³ s⁻¹</b>{t === 0 ? " (the initial rate)" : ""}.</span>
        <span>{t < 15 ? "Steepest at the start, where the reactants are most concentrated." : t > 80 ? "Almost flat: a reactant has nearly run out, so the rate is nearly zero." : "Shallower than at the start: the reactants are being used up."}</span>
      </div>
      <label className="ax-field">Time: {t} s<input type="range" min={0} max={110} step={5} value={t} onChange={(e) => setT(Number(e.target.value))} /></label>
    </div>
  );
}
