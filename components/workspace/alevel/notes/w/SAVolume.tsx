"use client";

/**
 * Surface area to volume: a cube that grows, with its area, volume, ratio
 * and the distance to its middle. In Fick mode: area, concentration
 * difference and thickness on sliders, and the rate they give.
 */

import { useState } from "react";

export default function SAVolume({ props }: { props: Record<string, unknown> }) {
  const [s, setS] = useState(1);
  const [a, setA] = useState(1), [c, setC] = useState(1), [t, setT] = useState(1);
  if (props.fick) {
    const rate = (a * c) / t;
    return (
      <div className="ax-lab">
        <div className="ax-fick">
          <div className="ax-fick-bar"><i style={{ width: `${Math.min(100, (rate / 16) * 100)}%` }} /></div>
          <p className="ax-lab-read" style={{ margin: 0 }}><span>Rate of diffusion ∝ (area × concentration difference) ÷ thickness = ({a} × {c}) ÷ {t} = <b>{rate % 1 ? rate.toFixed(2) : rate}</b> × the starting rate.</span></p>
        </div>
        <div className="ax-sliders">
          <label className="ax-field">Surface area: ×{a}<input type="range" min={1} max={4} step={1} value={a} onChange={(e) => setA(Number(e.target.value))} /></label>
          <label className="ax-field">Concentration difference: ×{c}<input type="range" min={1} max={4} step={1} value={c} onChange={(e) => setC(Number(e.target.value))} /></label>
          <label className="ax-field">Thickness: ×{t}<input type="range" min={1} max={4} step={1} value={t} onChange={(e) => setT(Number(e.target.value))} /></label>
        </div>
      </div>
    );
  }
  const SA = 6 * s * s, V = s * s * s, k = 22 + s * 14;
  const x = 200, y = 150;
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 260" className="ax-svg" role="img" aria-label={`A cube of side ${s}`}>
        <g transform={`translate(${x - k * 0.2} ${y + k * 0.4})`}>
          <path d={`M0 0 L${k} 0 L${k} ${-k} L0 ${-k} Z`} className="ax-cube ax-cube--f" />
          <path d={`M0 ${-k} L${k * 0.5} ${-k * 1.35} L${k * 1.5} ${-k * 1.35} L${k} ${-k} Z`} className="ax-cube ax-cube--t" />
          <path d={`M${k} 0 L${k * 1.5} ${-k * 0.35} L${k * 1.5} ${-k * 1.35} L${k} ${-k} Z`} className="ax-cube ax-cube--s" />
          <circle cx={k * 0.75} cy={-k * 0.67} r={4} fill="var(--ax-bad)" />
        </g>
        <text x="420" y="80" className="ax-svg-text">Side: {s} cm</text>
        <text x="420" y="110" className="ax-svg-text">Surface area: {SA} cm²</text>
        <text x="420" y="140" className="ax-svg-text">Volume: {V} cm³</text>
        <text x="420" y="176" className="ax-svg-text ax-svg-text--c ax-svg-text--big">SA : V = {(SA / V).toFixed(2)} : 1</text>
        <text x="420" y="206" className="ax-svg-label">Middle (red) is {s / 2} cm from the surface</text>
      </svg>
      <label className="ax-field">Side of the cube: {s} cm<input type="range" min={1} max={6} step={1} value={s} onChange={(e) => setS(Number(e.target.value))} /></label>
      <p className="ax-note" style={{ margin: 0 }}>{s === 1 ? "A small organism: lots of surface for its volume, and nowhere far from the outside." : `${s} times wider, but only 1/${s} as much surface for each cm³ of body, and ${s} times as far to the middle. Diffusion alone can't keep up.`}</p>
    </div>
  );
}
