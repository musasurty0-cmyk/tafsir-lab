"use client";

/**
 * Sketched IR spectra (transmittance against wavenumber, high to low as
 * printed) for four kinds of compound, with the giveaway peaks labelled.
 * Then a quiz: which compound is this?
 */

import { useState } from "react";

type Peak = { at: number; width: number; depth: number; label?: string };
const CH: Peak = { at: 2950, width: 60, depth: 0.55, label: "C–H" };
const COMP: Record<string, { name: string; peaks: Peak[]; says: string }> = {
  alkane: { name: "Hexane (an alkane)", peaks: [CH, { at: 1460, width: 25, depth: 0.35 }, { at: 1380, width: 20, depth: 0.25 }], says: "Only C–H: no O–H, no C=O." },
  alcohol: { name: "Ethanol (an alcohol)", peaks: [{ at: 3350, width: 170, depth: 0.7, label: "O–H, broad" }, CH, { at: 1050, width: 35, depth: 0.6, label: "C–O" }], says: "A broad O–H around 3200–3600, and no C=O." },
  carbonyl: { name: "Propanone (a ketone)", peaks: [CH, { at: 1715, width: 25, depth: 0.85, label: "C=O" }, { at: 1220, width: 30, depth: 0.45 }], says: "A strong, sharp C=O around 1700, and no O–H." },
  acid: { name: "Ethanoic acid (a carboxylic acid)", peaks: [{ at: 2950, width: 420, depth: 0.6, label: "O–H, very broad" }, { at: 1715, width: 25, depth: 0.85, label: "C=O" }, { at: 1250, width: 30, depth: 0.5, label: "C–O" }], says: "C=O plus a very broad O–H spreading from about 2500 to 3300." },
};
const KEYS = Object.keys(COMP);

export default function IR() {
  const [k, setK] = useState("alcohol");
  const [quiz, setQuiz] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const shown = quiz ?? k, c = COMP[shown];
  const W = 560, H = 230, x0 = 30, x1 = 540, y0 = 30, y1 = 190;
  const X = (w: number) => x0 + ((4000 - w) / 3500) * (x1 - x0), T = (w: number) => 1 - c.peaks.reduce((m, p) => Math.max(m, p.depth * Math.exp(-(((w - p.at) / p.width) ** 2))), 0);
  const path = Array.from({ length: 351 }, (_, i) => { const w = 4000 - i * 10; return `${i ? "L" : "M"}${X(w).toFixed(1)} ${(y0 + (1 - T(w)) * (y1 - y0)).toFixed(1)}`; }).join(" ");
  const reveal = !quiz || pick;
  return (
    <div className="ax-lab">
      {!quiz && <div className="ax-choices ax-choices--sm" role="radiogroup">{KEYS.map((x) => <button key={x} type="button" role="radio" aria-checked={k === x} className="ax-choice" onClick={() => setK(x)}>{COMP[x].name.split(" (")[1].replace(")", "")}</button>)}</div>}
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Infrared spectrum">
        <line x1={x0} y1={y1 + 4} x2={x1} y2={y1 + 4} className="ax-svg-axis" />
        {[4000, 3000, 2000, 1500, 1000, 500].map((w) => <text key={w} x={X(w)} y={y1 + 20} className="ax-svg-label" textAnchor="middle">{w}</text>)}
        <text x={(x0 + x1) / 2} y={H - 2} className="ax-svg-label" textAnchor="middle">Wavenumber / cm⁻¹</text>
        <rect x={X(1500)} y={y0 - 6} width={X(500) - X(1500)} height={y1 - y0 + 10} fill="var(--ax-surface-2)" opacity="0.5" />
        <text x={(X(1500) + X(500)) / 2} y={y0 + 6} className="ax-svg-label" textAnchor="middle">fingerprint region</text>
        <path d={`M${x0} ${y0} L${x1} ${y0}`} className="ax-svg-dash" />
        <path d={path} className="ax-svg-curve" style={{ strokeWidth: 2 }} />
        {reveal && c.peaks.filter((p) => p.label).map((p) => <text key={p.at} x={X(p.at)} y={y0 + p.depth * (y1 - y0) + 16} className="ax-svg-text ax-svg-text--sm ax-svg-text--c" textAnchor="middle">{p.label}</text>)}
      </svg>
      {quiz ? (
        <>
          <p className="ax-card-t" style={{ fontSize: 15 }}>Which compound gives this spectrum?</p>
          <div className="ax-choices ax-choices--sm">{KEYS.map((x) => <button key={x} type="button" className="ax-choice" disabled={!!pick} data-right={pick && x === quiz || undefined} onClick={() => setPick(x)}>{COMP[x].name}</button>)}</div>
          {pick && <p className="ax-note" style={{ margin: 0 }}><b>{pick === quiz ? "Right." : `It's ${COMP[quiz].name}.`}</b> {COMP[quiz].says}</p>}
          <div className="ax-lab-row">{pick && <button type="button" className="ax-btn ax-btn--ink" onClick={() => { setQuiz(KEYS[Math.floor(Math.random() * KEYS.length)]); setPick(null); }}>Another</button>}<button type="button" className="ax-quiet" onClick={() => setQuiz(null)}>Back to the spectra</button></div>
        </>
      ) : (
        <>
          <div className="ax-lab-read"><span data-now><b>{c.name}.</b> {c.says}</span></div>
          <div className="ax-lab-row"><button type="button" className="ax-btn ax-btn--ink" onClick={() => { setQuiz(KEYS[Math.floor(Math.random() * KEYS.length)]); setPick(null); }}>Test me</button></div>
        </>
      )}
    </div>
  );
}
