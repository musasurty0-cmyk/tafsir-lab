"use client";

/**
 * Addition polymers: a monomer and its repeat unit, drawn the way exams want
 * (brackets, bonds out through them, n). Then backwards: given a stretch of
 * polymer, pick the monomer.
 */

import { useState } from "react";

const MONOMERS = [
  { id: "ethene", name: "ethene", poly: "poly(ethene)", g: ["H", "H", "H", "H"] },
  { id: "propene", name: "propene", poly: "poly(propene)", g: ["H", "H", "H", "CH₃"] },
  { id: "chloroethene", name: "chloroethene", poly: "poly(chloroethene), PVC", g: ["H", "H", "H", "Cl"] },
  { id: "tfe", name: "tetrafluoroethene", poly: "poly(tetrafluoroethene), PTFE", g: ["F", "F", "F", "F"] },
  { id: "phenylethene", name: "phenylethene", poly: "poly(phenylethene), polystyrene", g: ["H", "H", "H", "C₆H₅"] },
];

function Unit({ g, x, brackets, n }: { g: string[]; x: number; brackets?: boolean; n?: boolean }) {
  return (
    <g>
      {brackets && <path d={`M${x - 52} 70 L${x - 60} 70 L${x - 60} 190 L${x - 52} 190 M${x + 132} 70 L${x + 140} 70 L${x + 140} 190 L${x + 132} 190`} className="ax-bond" fill="none" />}
      <line x1={x - 70} y1={130} x2={x - 12} y2={130} className="ax-bond" />
      <line x1={x + 12} y1={130} x2={x + 68} y2={130} className="ax-bond" />
      <line x1={x + 92} y1={130} x2={x + 150} y2={130} className="ax-bond" />
      <text x={x} y={136} textAnchor="middle" className="ax-atom-t">C</text>
      <text x={x + 80} y={136} textAnchor="middle" className="ax-atom-t">C</text>
      {[[x, 0], [x, 1], [x + 80, 2], [x + 80, 3]].map(([cx, i]) => (
        <g key={i}>
          <line x1={cx} y1={i % 2 ? 145 : 115} x2={cx} y2={i % 2 ? 172 : 88} className="ax-bond" />
          <text x={cx} y={i % 2 ? 190 : 80} textAnchor="middle" className="ax-atom-t">{g[i]}</text>
        </g>
      ))}
      {n && <text x={x + 150} y={200} className="ax-atom-t">n</text>}
    </g>
  );
}

export default function Polymer() {
  const [m, setM] = useState(MONOMERS[1]);
  const [mode, setMode] = useState<"forward" | "back">("forward");
  const [q, setQ] = useState(MONOMERS[2]);
  const [pick, setPick] = useState<string | null>(null);
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Mode">
        <button type="button" role="radio" aria-checked={mode === "forward"} className="ax-choice" onClick={() => setMode("forward")}>Monomer to polymer</button>
        <button type="button" role="radio" aria-checked={mode === "back"} className="ax-choice" onClick={() => { setMode("back"); setPick(null); setQ(MONOMERS[Math.floor(Math.random() * MONOMERS.length)]); }}>Polymer to monomer</button>
      </div>
      {mode === "forward" ? (
        <>
          <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Monomer">
            {MONOMERS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={m.id === x.id} className="ax-choice" onClick={() => setM(x)}>{x.name}</button>)}
          </div>
          <svg viewBox="0 0 560 230" className="ax-svg" role="img" aria-label={`${m.name} and the repeat unit of ${m.poly}`}>
            {/* monomer */}
            <line x1="62" y1="125" x2="118" y2="125" className="ax-bond" /><line x1="62" y1="135" x2="118" y2="135" className="ax-bond" />
            <text x="50" y="136" textAnchor="middle" className="ax-atom-t">C</text><text x="130" y="136" textAnchor="middle" className="ax-atom-t">C</text>
            {[[50, 0], [50, 1], [130, 2], [130, 3]].map(([cx, i]) => <g key={i}><line x1={cx} y1={i % 2 ? 145 : 115} x2={cx} y2={i % 2 ? 172 : 88} className="ax-bond" /><text x={cx} y={i % 2 ? 190 : 80} textAnchor="middle" className="ax-atom-t">{m.g[i]}</text></g>)}
            <text x="30" y="136" textAnchor="end" className="ax-atom-t">n</text>
            <text x="200" y="136" textAnchor="middle" className="ax-svg-text ax-svg-text--big">→</text>
            <Unit g={m.g} x={330} brackets n />
            <text x="90" y="222" textAnchor="middle" className="ax-svg-label">{m.name}</text>
            <text x="370" y="222" textAnchor="middle" className="ax-svg-label">{m.poly}</text>
          </svg>
          <p className="ax-note" style={{ margin: 0 }}>The double bond opens; the bonds out through the brackets join each unit to the next. The side group ({m.g[3]}) hangs off the chain; it&apos;s never part of it.</p>
        </>
      ) : (
        <>
          <svg viewBox="0 0 560 230" className="ax-svg" role="img" aria-label="A section of polymer">
            <g transform="translate(-30 0) scale(0.62 1)"><Unit g={q.g} x={120} /><Unit g={q.g} x={280} /><Unit g={q.g} x={440} /><Unit g={q.g} x={600} /><Unit g={q.g} x={760} /></g>
          </svg>
          <p className="ax-card-t" style={{ fontSize: 15 }}>Which monomer made this polymer?</p>
          <div className="ax-choices ax-choices--sm" role="radiogroup">
            {MONOMERS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={pick === x.id} disabled={!!pick} className="ax-choice" data-right={pick && q.id === x.id || undefined} onClick={() => setPick(x.id)}>{x.name}</button>)}
          </div>
          {pick && <p className="ax-note" style={{ margin: 0 }}><b>{pick === q.id ? "Right." : `It's ${q.name}.`}</b> The chain repeats every two carbons; put a double bond between those two and you have the monomer.</p>}
          {pick && <div className="ax-lab-row"><button type="button" className="ax-btn ax-btn--ink" onClick={() => { setPick(null); setQ(MONOMERS[Math.floor(Math.random() * MONOMERS.length)]); }}>Another</button></div>}
        </>
      )}
    </div>
  );
}
