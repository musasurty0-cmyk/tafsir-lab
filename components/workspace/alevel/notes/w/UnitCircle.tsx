"use client";

/**
 * The unit circle beside the graphs of sin and cos. Move θ and the point's
 * height (sin θ) and across distance (cos θ) are traced. In solve mode, set
 * a value of sin θ and see both angles in 0° to 360°.
 */

import { useState } from "react";

const rad = (d: number) => (d * Math.PI) / 180;

export default function UnitCircle({ props }: { props: Record<string, unknown> }) {
  const [t, setT] = useState(40);
  const [k, setK] = useState(0.5);
  const solve = !!props.solve;
  const R = 80, cx = 110, cy = 130, gx = 230, gw = 310, Y = (v: number) => cy - v * R, X = (d: number) => gx + (d / 360) * gw;
  const sinPath = Array.from({ length: 181 }, (_, i) => `${i ? "L" : "M"}${X(i * 2)} ${Y(Math.sin(rad(i * 2)))}`).join(" ");
  const cosPath = Array.from({ length: 181 }, (_, i) => `${i ? "L" : "M"}${X(i * 2)} ${Y(Math.cos(rad(i * 2)))}`).join(" ");
  const a1 = (Math.asin(Math.max(-1, Math.min(1, k))) * 180) / Math.PI, sols = [((a1 % 360) + 360) % 360, 180 - a1].map((x) => ((x % 360) + 360) % 360).filter((v, i, arr) => arr.indexOf(v) === i).sort((p, q) => p - q);
  const angles = solve ? sols : [t];
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 260" className="ax-svg" role="img" aria-label="Unit circle and trig graphs">
        <circle cx={cx} cy={cy} r={R} fill="none" className="ax-svg-axis" />
        <line x1={cx - R - 10} y1={cy} x2={cx + R + 10} y2={cy} className="ax-svg-axis" /><line x1={cx} y1={cy - R - 10} x2={cx} y2={cy + R + 10} className="ax-svg-axis" />
        <line x1={gx} y1={cy} x2={gx + gw + 6} y2={cy} className="ax-svg-axis" /><line x1={gx} y1={cy - R - 6} x2={gx} y2={cy + R + 6} className="ax-svg-axis" />
        {[90, 180, 270, 360].map((d) => <text key={d} x={X(d)} y={cy + 16} className="ax-svg-label" textAnchor="middle">{d}°</text>)}
        <path d={cosPath} className="ax-svg-curve ax-svg-curve--alt" style={{ opacity: solve ? 0.25 : 0.8 }} />
        <path d={sinPath} className="ax-svg-curve" />
        {solve && <line x1={gx} y1={Y(k)} x2={gx + gw} y2={Y(k)} className="ax-svg-dash ax-svg-dash--c" />}
        {angles.map((d) => {
          const px = cx + R * Math.cos(rad(d)), py = cy - R * Math.sin(rad(d));
          return (
            <g key={d}>
              <line x1={cx} y1={cy} x2={px} y2={py} className="ax-bond" />
              <line x1={px} y1={py} x2={px} y2={cy} stroke="var(--c)" strokeWidth="3" />
              {!solve && <line x1={cx} y1={cy} x2={px} y2={cy} stroke="#c4553a" strokeWidth="3" />}
              <circle cx={px} cy={py} r="5" fill="var(--c)" />
              <line x1={px} y1={py} x2={X(d)} y2={py} className="ax-svg-dash" />
              <circle cx={X(d)} cy={Y(Math.sin(rad(d)))} r="5" fill="var(--c)" />
              {solve && <text x={X(d)} y={cy + 32} className="ax-svg-text ax-svg-text--c" textAnchor="middle">{d.toFixed(1).replace(/\.0$/, "")}°</text>}
            </g>
          );
        })}
      </svg>
      {solve ? (
        <>
          <label className="ax-field">sin θ = {k.toFixed(2)}<input type="range" min={-1} max={1} step={0.05} value={k} onChange={(e) => setK(Number(e.target.value))} /></label>
          <div className="ax-lab-read"><span data-now>sin⁻¹({k.toFixed(2)}) = {a1.toFixed(1)}°. In 0° to 360°: <b>{sols.map((s) => `${s.toFixed(1).replace(/\.0$/, "")}°`).join(" and ")}</b>{sols.length === 2 ? ` (the second is 180° − ${a1.toFixed(1)}°${a1 < 0 ? ", and the first is 360° + the calculator's value" : ""})` : ""}.</span></div>
        </>
      ) : (
        <>
          <label className="ax-field">θ = {t}°<input type="range" min={0} max={360} value={t} onChange={(e) => setT(Number(e.target.value))} /></label>
          <div className="ax-lab-read"><span data-now>sin {t}° = <b>{Math.sin(rad(t)).toFixed(3)}</b> (the blue height) · cos {t}° = <b>{Math.cos(rad(t)).toFixed(3)}</b> (the red width){Math.abs(Math.cos(rad(t))) > 1e-9 ? ` · tan ${t}° = ${Math.tan(rad(t)).toFixed(3)}` : " · tan is undefined here"}</span></div>
        </>
      )}
    </div>
  );
}
