"use client";

/** A velocity–time graph for constant acceleration: gradient = a, area = s, and the suvat values. */

import { useState } from "react";

const n = (v: number) => (v < 0 ? "−" : "") + Number(Math.abs(v).toFixed(2));

export default function Suvat() {
  const [u, setU] = useState(4), [a, setA] = useState(2), [t, setT] = useState(5);
  const v = u + a * t, s = u * t + 0.5 * a * t * t;
  const W = 560, H = 260, x0 = 46, y0 = 130, X = (q: number) => x0 + (q / 10) * (W - x0 - 20), Y = (q: number) => y0 - (q / 30) * 110;
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Velocity against time">
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" /><line x1={x0} y1={14} x2={x0} y2={H - 14} className="ax-svg-axis" />
        {[-20, -10, 10, 20, 30].map((q) => <text key={q} x={x0 - 6} y={Y(q) + 4} className="ax-svg-label" textAnchor="end">{q}</text>)}
        {[2, 4, 6, 8, 10].map((q) => <text key={q} x={X(q)} y={y0 + 15} className="ax-svg-label" textAnchor="middle">{q}</text>)}
        <text x={W - 14} y={y0 - 6} className="ax-svg-label" textAnchor="end">t / s</text>
        <text x={x0 + 6} y={20} className="ax-svg-label">v / m s⁻¹</text>
        <path d={`M${X(0)} ${Y(0)} L${X(0)} ${Y(u)} L${X(t)} ${Y(v)} L${X(t)} ${Y(0)} Z`} className="ax-svg-shade" />
        <line x1={X(0)} y1={Y(u)} x2={X(t)} y2={Y(v)} className="ax-svg-curve" />
        <circle cx={X(0)} cy={Y(u)} r={5} fill="var(--c)" /><circle cx={X(t)} cy={Y(v)} r={5} fill="var(--c)" />
        <text x={X(0) + 8} y={Y(u) - 8} className="ax-svg-text ax-svg-text--sm">u = {n(u)}</text>
        <text x={X(t) + 8} y={Y(v) - 8} className="ax-svg-text ax-svg-text--sm">v = {n(v)}</text>
      </svg>
      <div className="ax-lab-read">
        <span>v = u + at = {n(u)} + ({n(a)})({t}) = <b>{n(v)} m s⁻¹</b></span>
        <span>s = ut + ½at² = <b>{n(s)} m</b>: the shaded area{u * v < 0 ? " (part below the axis counts as negative displacement: it has turned back)" : ""}.</span>
        <span>Gradient of the line = acceleration = <b>{n(a)} m s⁻²</b>.</span>
      </div>
      <div className="ax-sliders">
        <label className="ax-field">u (initial velocity): {n(u)} m s⁻¹<input type="range" min={-10} max={20} value={u} onChange={(e) => setU(Number(e.target.value))} /></label>
        <label className="ax-field">a (acceleration): {n(a)} m s⁻²<input type="range" min={-5} max={5} step={0.5} value={a} onChange={(e) => setA(Number(e.target.value))} /></label>
        <label className="ax-field">t (time): {t} s<input type="range" min={1} max={10} value={t} onChange={(e) => setT(Number(e.target.value))} /></label>
      </div>
    </div>
  );
}
