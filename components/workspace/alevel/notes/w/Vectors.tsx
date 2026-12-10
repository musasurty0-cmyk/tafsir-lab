"use client";

/** Two vectors on a grid, their sum, and the magnitude and direction of each. */

import { useState } from "react";

export default function Vectors() {
  const [a, setA] = useState<[number, number]>([3, 1]);
  const [b, setB] = useState<[number, number]>([1, 3]);
  const s: [number, number] = [a[0] + b[0], a[1] + b[1]];
  const U = 28, O = { x: 200, y: 200 }, P = (v: [number, number]) => ({ x: O.x + v[0] * U, y: O.y - v[1] * U });
  const mag = (v: [number, number]) => Math.hypot(v[0], v[1]), dir = (v: [number, number]) => ((Math.atan2(v[1], v[0]) * 180) / Math.PI + 360) % 360;
  const fmt = (v: [number, number]) => `${v[0]}i ${v[1] < 0 ? "−" : "+"} ${Math.abs(v[1])}j`;
  const Arrow = ({ from, to, cls, m }: { from: { x: number; y: number }; to: { x: number; y: number }; cls: string; m: string }) => <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={cls} markerEnd={`url(#${m})`} />;
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 300" className="ax-svg" role="img" aria-label="Vector addition">
        <defs>{[["vec-b", "#3a6db5"], ["vec-r", "#c4553a"], ["vec-c", "var(--c-ink)"]].map(([id, c]) => <marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill={c} /></marker>)}</defs>
        {Array.from({ length: 17 }, (_, i) => <line key={`v${i}`} x1={O.x + (i - 6) * U} y1={20} x2={O.x + (i - 6) * U} y2={290} className="ax-grid" />)}
        {Array.from({ length: 10 }, (_, i) => <line key={`h${i}`} x1={30} y1={O.y - (i - 3) * U} x2={540} y2={O.y - (i - 3) * U} className="ax-grid" />)}
        <line x1={30} y1={O.y} x2={540} y2={O.y} className="ax-svg-axis" /><line x1={O.x} y1={20} x2={O.x} y2={290} className="ax-svg-axis" />
        <g style={{ color: "#3a6db5" }}><Arrow from={O} to={P(a)} cls="ax-vec" m="vec-b" /></g>
        <g style={{ color: "#c4553a" }}><Arrow from={P(a)} to={P(s)} cls="ax-vec" m="vec-r" /></g>
        <g style={{ color: "var(--c-ink)" }}><Arrow from={O} to={P(s)} cls="ax-vec ax-vec--sum" m="vec-c" /></g>
        <text x={(O.x + P(a).x) / 2} y={(O.y + P(a).y) / 2 + 18} className="ax-svg-text" style={{ fill: "#3a6db5" }}>a</text>
        <text x={(P(a).x + P(s).x) / 2 + 8} y={(P(a).y + P(s).y) / 2} className="ax-svg-text" style={{ fill: "#c4553a" }}>b</text>
        <text x={(O.x + P(s).x) / 2 - 22} y={(O.y + P(s).y) / 2} className="ax-svg-text ax-svg-text--c">a + b</text>
      </svg>
      <div className="ax-sliders">
        <label className="ax-field">a = {fmt(a)}<span className="ax-row" style={{ gap: 6 }}><input type="range" min={-5} max={5} value={a[0]} onChange={(e) => setA([Number(e.target.value), a[1]])} /><input type="range" min={-5} max={5} value={a[1]} onChange={(e) => setA([a[0], Number(e.target.value)])} /></span></label>
        <label className="ax-field">b = {fmt(b)}<span className="ax-row" style={{ gap: 6 }}><input type="range" min={-5} max={5} value={b[0]} onChange={(e) => setB([Number(e.target.value), b[1]])} /><input type="range" min={-5} max={5} value={b[1]} onChange={(e) => setB([b[0], Number(e.target.value)])} /></span></label>
      </div>
      <div className="ax-lab-read">
        <span>a + b = <b>{fmt(s)}</b>: add the i parts and the j parts.</span>
        <span>|a + b| = √({s[0]}² + {s[1]}²) = <b>{mag(s).toFixed(2)}</b>, at <b>{dir(s).toFixed(1)}°</b> to the positive x-axis.</span>
      </div>
    </div>
  );
}
