"use client";

/** An enthalpy profile you can reshape: ΔH and Ea on sliders, and a catalyst's lower route. */

import { useState } from "react";

export default function EnergyProfile({ props }: { props: Record<string, unknown> }) {
  const [dH, setDH] = useState(Number(props.dH ?? -90));
  const [Ea, setEa] = useState(Number(props.Ea ?? 70));
  const [cat, setCat] = useState(false);
  const showCat = props.catalyst !== false;
  const ea = Math.max(Ea, dH + 10);
  const W = 560, Hh = 290;
  /* Fit the levels into the drawing, whatever the values. */
  const hi = Math.max(0, dH, ea) + 12, lo = Math.min(0, dH) - 12, scale = 200 / (hi - lo);
  const Y = (h: number) => 40 + (hi - h) * scale;
  const rY = Y(0), pY = Y(dH), peak = Y(ea), cPeak = Y(Math.max(dH + 5, ea * 0.55));
  const path = (pk: number) => `M40 ${rY} L150 ${rY} C 220 ${rY}, 230 ${pk}, 280 ${pk} C 330 ${pk}, 340 ${pY}, 410 ${pY} L530 ${pY}`;
  const exo = dH < 0;
  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${Hh}`} className="ax-svg" role="img" aria-label={`Enthalpy profile: ΔH ${dH} kJ per mole, activation energy ${ea} kJ per mole`}>
        <defs>
          <marker id="ep-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor" /></marker>
        </defs>
        <line x1="24" y1="18" x2="24" y2={Hh - 14} className="ax-svg-axis" markerStart="url(#ep-a)" />
        <text x="14" y={Hh / 2} className="ax-svg-label" transform={`rotate(-90 14 ${Hh / 2})`} textAnchor="middle">Enthalpy</text>
        <text x="300" y={Hh - 4} className="ax-svg-label" textAnchor="middle">Progress of reaction</text>
        <path d={path(peak)} className="ax-svg-curve" />
        {cat && <path d={path(cPeak)} className="ax-svg-curve ax-svg-curve--2" />}
        <text x="60" y={rY - 8} className="ax-svg-text">Reactants</text>
        <text x="414" y={pY + (exo ? 18 : -8)} className="ax-svg-text">Products</text>
        {/* ΔH: reactants to products */}
        <line x1="505" y1={rY} x2="505" y2={pY} className="ax-svg-arrow ax-svg-arrow--c" markerEnd="url(#ep-a)" />
        <line x1="150" y1={rY} x2="530" y2={rY} className="ax-svg-dash" />
        <text x="513" y={(rY + pY) / 2 + 4} className="ax-svg-text ax-svg-text--c">ΔH</text>
        {/* Ea: reactants to the peak */}
        <line x1="280" y1={rY} x2="280" y2={peak + 2} className="ax-svg-arrow" markerEnd="url(#ep-a)" />
        <text x="288" y={(rY + peak) / 2 + 4} className="ax-svg-text">Eₐ</text>
        {cat && <><line x1="266" y1={rY} x2="266" y2={cPeak + 2} className="ax-svg-arrow ax-svg-arrow--2" markerEnd="url(#ep-a)" />
          <line x1="40" y1={Hh - 30} x2="66" y2={Hh - 30} className="ax-svg-curve ax-svg-curve--2" /><text x="74" y={Hh - 26} className="ax-svg-label">With a catalyst: a lower Eₐ</text></>}
      </svg>
      <div className="ax-lab-read">
        <span><b>{exo ? "Exothermic" : dH === 0 ? "No overall change" : "Endothermic"}</b>: ΔH = {dH > 0 ? "+" : dH < 0 ? "−" : ""}{Math.abs(dH)} kJ mol⁻¹, so the products are {exo ? "lower" : "higher"} than the reactants{exo ? " and energy is given out to the surroundings" : dH > 0 ? " and energy is taken in from the surroundings" : ""}.</span>
        <span>Activation energy: <b>{ea} kJ mol⁻¹</b>{dH > 0 ? " (it can never be less than ΔH for an endothermic reaction)" : ""}.</span>
      </div>
      <div className="ax-sliders">
        <label className="ax-field">ΔH: {dH > 0 ? "+" : dH < 0 ? "−" : ""}{Math.abs(dH)} kJ mol⁻¹<input type="range" min={-200} max={160} step={5} value={dH} onChange={(e) => setDH(Number(e.target.value))} /></label>
        <label className="ax-field">Eₐ: {ea} kJ mol⁻¹<input type="range" min={10} max={220} step={5} value={ea} onChange={(e) => setEa(Number(e.target.value))} /></label>
      </div>
      {showCat && <div className="ax-lab-row"><button type="button" className="ax-quiet" aria-pressed={cat} onClick={() => setCat(!cat)}>{cat ? "Remove the catalyst" : "Add a catalyst"}</button>{cat && <span className="ax-note" style={{ margin: 0 }}>A different route with a lower activation energy. ΔH doesn&apos;t change.</span>}</div>}
    </div>
  );
}
