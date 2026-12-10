"use client";

/**
 * One cardiac cycle on the left side of the heart (0.8 s). Pressures in the
 * left atrium, left ventricle and aorta; the valves are open or shut purely
 * by which pressure is higher, which is the point.
 */

import { useState } from "react";

/* [time s, pressure kPa], joined by straight lines. A typical textbook shape. */
const ATRIUM: [number, number][] = [[0, 0.6], [0.05, 1.4], [0.1, 0.9], [0.13, 0.4], [0.3, 0.7], [0.45, 1.1], [0.5, 0.7], [0.8, 0.6]];
const VENT: [number, number][] = [[0, 0.4], [0.05, 1.0], [0.1, 0.8], [0.13, 6], [0.16, 10.8], [0.24, 16], [0.33, 14], [0.4, 10.4], [0.44, 4], [0.47, 0.6], [0.8, 0.4]];
const AORTA: [number, number][] = [[0, 11.2], [0.16, 10.5], [0.24, 15.6], [0.33, 14.2], [0.4, 12.8], [0.42, 13.3], [0.8, 11.2]];
const at = (pts: [number, number][], t: number) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [t0, p0] = pts[i - 1], [t1, p1] = pts[i]; return p0 + ((t - t0) / (t1 - t0)) * (p1 - p0); } return pts[pts.length - 1][1]; };

export default function HeartCycle() {
  const [t, setT] = useState(0.2);
  const W = 560, H = 260, x0 = 46, y0 = 220, X = (s: number) => x0 + (s / 0.8) * (W - x0 - 14), Y = (p: number) => y0 - (p / 17) * (y0 - 14);
  const line = (pts: [number, number][]) => Array.from({ length: 161 }, (_, i) => { const s = (i / 160) * 0.8; return `${i ? "L" : "M"}${X(s).toFixed(1)} ${Y(at(pts, s)).toFixed(1)}`; }).join(" ");
  const pa = at(ATRIUM, t), pv = at(VENT, t), pao = at(AORTA, t);
  const av = pa > pv, sl = pv > pao;
  const stage = t < 0.1 ? { n: "Atrial systole", d: "The atria contract, pushing the last of the blood into the ventricles." } : t < 0.4 ? { n: "Ventricular systole", d: "The ventricles contract, raising their pressure: first the AV valves shut, then the semilunar valves open and blood is forced into the aorta." } : { n: "Cardiac diastole", d: "Everything relaxes. The semilunar valves shut; blood flows into the atria from the veins and on into the ventricles once the AV valves open." };
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Pressure in the left atrium, left ventricle and aorta over one heartbeat">
        <rect x={X(0)} y={14} width={X(0.1) - X(0)} height={y0 - 14} className="ax-band" />
        <rect x={X(0.4)} y={14} width={X(0.8) - X(0.4)} height={y0 - 14} className="ax-band ax-band--2" />
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" /><line x1={x0} y1={y0} x2={x0} y2={10} className="ax-svg-axis" />
        {[0, 5, 10, 15].map((p) => <text key={p} x={x0 - 6} y={Y(p) + 4} className="ax-svg-label" textAnchor="end">{p}</text>)}
        {[0, 0.2, 0.4, 0.6, 0.8].map((s) => <text key={s} x={X(s)} y={y0 + 15} className="ax-svg-label" textAnchor="middle">{s}</text>)}
        <text x={(W + x0) / 2} y={H - 2} className="ax-svg-label" textAnchor="middle">Time / s</text>
        <text x={12} y={y0 / 2} className="ax-svg-label" textAnchor="middle" transform={`rotate(-90 12 ${y0 / 2})`}>Pressure / kPa</text>
        <path d={line(AORTA)} className="ax-hc ax-hc--ao" /><path d={line(VENT)} className="ax-hc ax-hc--v" /><path d={line(ATRIUM)} className="ax-hc ax-hc--a" />
        <text x={X(0.6)} y={Y(12.4)} className="ax-svg-text ax-hc-t--ao">aorta</text>
        <text x={X(0.27)} y={Y(16.6)} className="ax-svg-text ax-hc-t--v">ventricle</text>
        <text x={X(0.6)} y={Y(1.9)} className="ax-svg-text ax-hc-t--a">atrium</text>
        <line x1={X(t)} y1={14} x2={X(t)} y2={y0} className="ax-svg-dash ax-svg-dash--strong" />
      </svg>
      <div className="ax-valves">
        <span data-open={av || undefined}><b>AV (bicuspid) valve</b> {av ? "open" : "shut"}<small>atrium {pa.toFixed(1)} {av ? ">" : "<"} ventricle {pv.toFixed(1)} kPa</small></span>
        <span data-open={sl || undefined}><b>Semilunar valve</b> {sl ? "open" : "shut"}<small>ventricle {pv.toFixed(1)} {sl ? ">" : "<"} aorta {pao.toFixed(1)} kPa</small></span>
      </div>
      <div className="ax-lab-read"><span data-now><b>{stage.n}.</b> {stage.d}</span></div>
      <label className="ax-field">Time in the cycle: {t.toFixed(2)} s<input type="range" min={0} max={0.79} step={0.01} value={t} onChange={(e) => setT(Number(e.target.value))} /></label>
    </div>
  );
}
