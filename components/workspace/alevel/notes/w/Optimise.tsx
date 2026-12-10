"use client";

/**
 * The open-box problem. Cut squares of side x from the corners of a 30 cm
 * card and fold up: V = x(30 − 2x)². The net, the box, and the volume graph
 * with the tangent at x, so you can see where dV/dx = 0.
 */

import { useState } from "react";

const S = 30;
const V = (x: number) => x * (S - 2 * x) ** 2;
const dV = (x: number) => 12 * x * x - 240 * x + 900;

export default function Optimise() {
  const [x, setX] = useState(3);
  const [shown, setShown] = useState(false);
  const k = 5; // px per cm in the net
  const W = 560, gx0 = 300, gy0 = 200, GX = (v: number) => gx0 + (v / 15) * 240, GY = (v: number) => gy0 - (v / 2200) * 170;
  const curve = Array.from({ length: 151 }, (_, i) => `${i ? "L" : "M"}${GX(i / 10).toFixed(1)} ${GY(V(i / 10)).toFixed(1)}`).join(" ");
  const m = dV(x), t1 = Math.max(0, x - 2.5), t2 = Math.min(15, x + 2.5);
  const tan = (u: number) => V(x) + m * (u - x);
  const base = S - 2 * x;
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} 230`} className="ax-svg" role="img" aria-label={`Box with cut-outs of ${x} cm: volume ${Math.round(V(x))} cubic centimetres`}>
        {/* the net */}
        <g transform="translate(20 30)">
          <rect x={0} y={0} width={S * k} height={S * k} className="ax-net" />
          {[[0, 0], [S - x, 0], [0, S - x], [S - x, S - x]].map(([a, b], i) => <rect key={i} x={a * k} y={b * k} width={x * k} height={x * k} className="ax-net-cut" />)}
          <rect x={x * k} y={x * k} width={base * k} height={base * k} className="ax-net-base" />
          <text x={(S * k) / 2} y={S * k + 18} textAnchor="middle" className="ax-svg-label">30 cm card, cut-outs of {x} cm</text>
        </g>
        {/* the volume graph */}
        <line x1={gx0} y1={gy0} x2={gx0 + 250} y2={gy0} className="ax-svg-axis" /><line x1={gx0} y1={gy0} x2={gx0} y2={20} className="ax-svg-axis" />
        {[0, 5, 10, 15].map((v) => <text key={v} x={GX(v)} y={gy0 + 15} className="ax-svg-label" textAnchor="middle">{v}</text>)}
        {[1000, 2000].map((v) => <text key={v} x={gx0 - 5} y={GY(v) + 4} className="ax-svg-label" textAnchor="end">{v}</text>)}
        <text x={gx0 + 125} y={gy0 + 26} className="ax-svg-label" textAnchor="middle">x / cm</text>
        <text x={gx0 + 6} y={16} className="ax-svg-label">V / cm³</text>
        <path d={curve} className="ax-svg-curve" />
        <line x1={GX(t1)} y1={GY(tan(t1))} x2={GX(t2)} y2={GY(tan(t2))} className="ax-svg-arrow ax-svg-arrow--c" />
        <circle cx={GX(x)} cy={GY(V(x))} r={5} fill="var(--c)" />
        {shown && <><line x1={GX(5)} y1={GY(2000)} x2={GX(5)} y2={gy0} className="ax-svg-dash ax-svg-dash--c" /><text x={GX(5) + 6} y={GY(2000) - 6} className="ax-svg-text ax-svg-text--sm ax-svg-text--c">max: x = 5, V = 2000</text></>}
      </svg>
      <label className="ax-field">Cut-out side x: {x} cm<input type="range" min={0.5} max={14.5} step={0.5} value={x} onChange={(e) => setX(Number(e.target.value))} /></label>
      <div className="ax-lab-read">
        <span>Box: {base} × {base} base, {x} high. V = {x} × {base}² = <b>{Math.round(V(x)).toLocaleString()} cm³</b>.</span>
        <span>dV/dx = 12x² − 240x + 900 = <b>{m.toFixed(0)}</b>{Math.abs(m) < 1 ? ": zero, a stationary point." : m > 0 ? ": positive, so a bigger cut-out still adds volume." : ": negative, so the cut-outs are now too big."}</span>
      </div>
      <div className="ax-lab-row">{!shown ? <button type="button" className="ax-btn ax-btn--ink" onClick={() => setShown(true)}>Show the maximum</button> : <span className="ax-note" style={{ margin: 0 }}>dV/dx = 0 when (x − 5)(x − 15) = 0. x = 15 leaves no base, so x = 5, and d²V/dx² = 24(5) − 240 &lt; 0 confirms a maximum.</span>}</div>
    </div>
  );
}
