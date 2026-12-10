"use client";

/**
 * A Hess cycle, one arrow at a time. The direct route sits on top; the
 * indirect route goes down (or up) through the box at the bottom. Going with
 * an arrow adds its value; going against it subtracts.
 */

import { useState } from "react";

type Cycle = {
  id: string; label: string; top: [string, string]; bottom: string; kind: "formation" | "combustion";
  left: { label: string; value: number }; right: { label: string; value: number }; answer: string;
};
const CYCLES: Cycle[] = [
  { id: "ch4", label: "ΔcH of methane, from ΔfH", kind: "formation", top: ["CH₄ + 2O₂", "CO₂ + 2H₂O"], bottom: "C + 2H₂ + 2O₂ (elements)",
    left: { label: "ΔfH(CH₄) = −75", value: -75 }, right: { label: "ΔfH(CO₂) + 2ΔfH(H₂O) = −394 + 2(−286) = −966", value: -966 }, answer: "ΔcH" },
  { id: "eth", label: "ΔfH of ethanol, from ΔcH", kind: "combustion", top: ["2C + 3H₂ + ½O₂", "C₂H₅OH"], bottom: "2CO₂ + 3H₂O (combustion products)",
    left: { label: "2ΔcH(C) + 3ΔcH(H₂) = 2(−394) + 3(−286) = −1646", value: -1646 }, right: { label: "ΔcH(C₂H₅OH) = −1367", value: -1367 }, answer: "ΔfH" },
];

const n = (v: number) => (v < 0 ? "−" : "") + Math.abs(v);
const signed = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v);

export default function HessCycle() {
  const [c, setC] = useState(CYCLES[0]);
  const [step, setStep] = useState(0);
  const up = c.kind === "formation"; // arrows point up from the elements; down to combustion products
  /* Indirect route: left side then right side, each with or against its arrow. */
  const leftSign = up ? -1 : 1;  // formation: go against the left arrow (down to elements)
  const rightSign = up ? 1 : -1; // combustion: go against the right arrow (up from the products)
  const result = leftSign * c.left.value + rightSign * c.right.value;
  const steps = [
    `The direct route is the top arrow: the ${c.answer} you want.`,
    `Go the other way: from ${c.top[0]} along the left arrow. You're going ${leftSign < 0 ? "against" : "with"} it, so ${leftSign < 0 ? "subtract" : "add"} its value, ${n(c.left.value)}: ${signed(leftSign * c.left.value)}.`,
    `Then along the right arrow to ${c.top[1]}. You're going ${rightSign < 0 ? "against" : "with"} it, so ${rightSign < 0 ? "subtract" : "add"} its value, ${n(c.right.value)}: ${signed(rightSign * c.right.value)}.`,
    `Both routes are equal (Hess' law): ${c.answer} = ${n(leftSign * c.left.value)} ${rightSign * c.right.value >= 0 ? "+" : "−"} ${Math.abs(rightSign * c.right.value)} = ${n(result)} kJ mol⁻¹.`,
  ];
  const W = 560, H = 260;
  const L = { x: 110, y: 50 }, R = { x: 450, y: 50 }, B = { x: 280, y: 210 };
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Cycle">
        {CYCLES.map((x) => <button key={x.id} type="button" role="radio" aria-checked={c.id === x.id} className="ax-choice" onClick={() => { setC(x); setStep(0); }}>{x.label}</button>)}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label="Hess cycle">
        <defs><marker id="hc-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor" /></marker></defs>
        <text x={L.x} y={L.y} className="ax-svg-text ax-svg-text--big" textAnchor="middle">{c.top[0]}</text>
        <text x={R.x} y={R.y} className="ax-svg-text ax-svg-text--big" textAnchor="middle">{c.top[1]}</text>
        <text x={B.x} y={B.y + 22} className="ax-svg-text" textAnchor="middle">{c.bottom}</text>
        <line x1={L.x + 70} y1={L.y - 5} x2={R.x - 70} y2={R.y - 5} className="ax-svg-arrow" data-on={step === 0 || step === 3 || undefined} markerEnd="url(#hc-a)" />
        <text x={(L.x + R.x) / 2} y={L.y - 14} className="ax-svg-text" textAnchor="middle">{c.answer} = ?</text>
        {up ? <>
          <line x1={B.x - 30} y1={B.y} x2={L.x + 10} y2={L.y + 16} className="ax-svg-arrow" data-on={step === 1 || undefined} markerEnd="url(#hc-a)" />
          <line x1={B.x + 30} y1={B.y} x2={R.x - 10} y2={R.y + 16} className="ax-svg-arrow" data-on={step === 2 || undefined} markerEnd="url(#hc-a)" />
        </> : <>
          <line x1={L.x + 10} y1={L.y + 16} x2={B.x - 30} y2={B.y} className="ax-svg-arrow" data-on={step === 1 || undefined} markerEnd="url(#hc-a)" />
          <line x1={R.x - 10} y1={R.y + 16} x2={B.x + 30} y2={B.y} className="ax-svg-arrow" data-on={step === 2 || undefined} markerEnd="url(#hc-a)" />
        </>}
        <text x={(L.x + B.x) / 2 - 16} y={(L.y + B.y) / 2 + 10} className="ax-svg-text ax-svg-text--sm" textAnchor="end">{c.left.label.split(" = ")[0]}</text>
        <text x={(R.x + B.x) / 2 + 16} y={(R.y + B.y) / 2 + 10} className="ax-svg-text ax-svg-text--sm">{c.right.label.split(" = ")[0]}</text>
      </svg>
      <div className="ax-lab-read">
        {steps.slice(0, step + 1).map((s, i) => <span key={i} data-now={i === step || undefined}>{s}</span>)}
        {step >= 1 && <span className="ax-note" style={{ margin: 0 }}>Values: {c.left.label}; {c.right.label}.</span>}
      </div>
      <div className="ax-lab-row">
        {step < 3 ? <button type="button" className="ax-btn ax-btn--ink" onClick={() => setStep(step + 1)}>Next arrow</button> : <button type="button" className="ax-quiet" onClick={() => setStep(0)}>Again</button>}
      </div>
    </div>
  );
}
