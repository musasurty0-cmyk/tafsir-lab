"use client";

/**
 * The Boltzmann distribution of molecular energies at a temperature you set,
 * against the one you started at, with the activation energy marked and the
 * fraction of molecules at or above it worked out from the curve itself.
 */

import { useMemo, useState } from "react";

const T0 = 300;
/* Energy distribution, f(E) ∝ √E · e^(−E/kT), in units where kT at 300 K is 1. */
const f = (E: number, T: number) => { const kT = T / T0; return 2 * Math.sqrt(E / Math.PI) * Math.pow(kT, -1.5) * Math.exp(-E / kT); };
function above(Ea: number, T: number) { let s = 0; const d = 0.01; for (let E = Ea; E < 40; E += d) s += f(E, T) * d; return s; }

export default function Boltzmann({ props }: { props: Record<string, unknown> }) {
  const [T, setT] = useState(Number(props.T ?? 300));
  const [cat, setCat] = useState(false);
  const Ea = Number(props.Ea ?? 4.5), EaCat = Ea * 0.62;
  const W = 560, H = 290, x0 = 40, y0 = 250, xMax = 7, yMax = 0.62;
  const X = (E: number) => x0 + (E / xMax) * (W - x0 - 20), Y = (v: number) => y0 - (v / yMax) * (y0 - 20);
  const line = (T_: number) => Array.from({ length: 201 }, (_, i) => { const E = (i / 200) * xMax; return `${i ? "L" : "M"}${X(E).toFixed(1)} ${Y(f(E, T_)).toFixed(1)}`; }).join(" ");
  const shade = (from: number, T_: number) => {
    const pts = Array.from({ length: 81 }, (_, i) => { const E = from + (i / 80) * (xMax - from); return `L${X(E).toFixed(1)} ${Y(f(E, T_)).toFixed(1)}`; }).join(" ");
    return `M${X(from)} ${y0} ${pts} L${X(xMax)} ${y0} Z`;
  };
  const used = cat ? EaCat : Ea;
  const frac = useMemo(() => above(used, T), [used, T]);
  const base = useMemo(() => above(Ea, T0), [Ea]);
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Boltzmann distribution">
        <line x1={x0} y1={y0} x2={W - 10} y2={y0} className="ax-svg-axis" />
        <line x1={x0} y1={y0} x2={x0} y2={12} className="ax-svg-axis" />
        <text x={(W + x0) / 2} y={H - 8} className="ax-svg-label" textAnchor="middle">Energy</text>
        <text x={14} y={y0 / 2 + 20} className="ax-svg-label" textAnchor="middle" transform={`rotate(-90 14 ${y0 / 2 + 20})`}>Number of molecules</text>
        <path d={shade(used, T)} className="ax-svg-shade" />
        {T !== T0 && <path d={line(T0)} className="ax-svg-curve ax-svg-curve--ghost" />}
        <path d={line(T)} className="ax-svg-curve" />
        <line x1={X(Ea)} y1={y0} x2={X(Ea)} y2={20} className="ax-svg-dash ax-svg-dash--strong" />
        <text x={X(Ea) + 5} y={30} className="ax-svg-text">Eₐ</text>
        {cat && <><line x1={X(EaCat)} y1={y0} x2={X(EaCat)} y2={40} className="ax-svg-dash ax-svg-dash--c" /><text x={X(EaCat) + 5} y={52} className="ax-svg-text ax-svg-text--c">Eₐ with catalyst</text></>}
        {T !== T0 && <text x={X(1.1)} y={Y(f(0.5, T0)) - 8} className="ax-svg-text ax-svg-text--ghost">{T0} K</text>}
      </svg>
      <div className="ax-lab-read">
        <span>Molecules with at least the activation energy: <b>{(frac * 100).toFixed(frac < 0.01 ? 2 : 1)}%</b>{(T !== T0 || cat) && <> — <b>{(frac / base).toFixed(1)}×</b> as many as at {T0} K without a catalyst</>}.</span>
        <span>The area under the curve is the total number of molecules, so it stays the same: {T > T0 ? "a higher temperature flattens the peak and moves it right" : T < T0 ? "a lower temperature makes the peak taller and moves it left" : "change the temperature and watch the shape"}.</span>
      </div>
      <div className="ax-sliders">
        <label className="ax-field">Temperature: {T} K<input type="range" min={250} max={450} step={10} value={T} onChange={(e) => setT(Number(e.target.value))} /></label>
      </div>
      {props.catalyst !== false && <div className="ax-lab-row"><button type="button" className="ax-quiet" aria-pressed={cat} onClick={() => setCat(!cat)}>{cat ? "Remove the catalyst" : "Add a catalyst"}</button>{cat && <span className="ax-note" style={{ margin: 0 }}>The curve is the same; the line moves left, so more of the area is beyond it.</span>}</div>}
    </div>
  );
}
