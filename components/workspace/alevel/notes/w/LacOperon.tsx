"use client";

/** The lac operon: with no lactose the repressor sits on the operator; lactose pulls it off and the genes are transcribed. */

import { useState } from "react";

export default function LacOperon() {
  const [lactose, setLactose] = useState(false);
  const Y = 120;
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 230" className="ax-svg" role="img" aria-label={lactose ? "Lactose present: genes transcribed" : "No lactose: repressor bound"}>
        <rect x="20" y={Y - 14} width="80" height="28" rx="6" className="ax-gene ax-gene--reg" /><text x="60" y={Y + 5} textAnchor="middle" className="ax-svg-text ax-svg-text--sm">regulator</text>
        <rect x="140" y={Y - 14} width="70" height="28" rx="6" className="ax-gene ax-gene--prom" /><text x="175" y={Y + 5} textAnchor="middle" className="ax-svg-text ax-svg-text--sm">promoter</text>
        <rect x="210" y={Y - 14} width="66" height="28" rx="6" className="ax-gene ax-gene--op" /><text x="243" y={Y + 5} textAnchor="middle" className="ax-svg-text ax-svg-text--sm">operator</text>
        {["lacZ", "lacY", "lacA"].map((n, i) => <g key={n}><rect x={286 + i * 86} y={Y - 14} width="80" height="28" rx="6" className="ax-gene" data-on={lactose || undefined} /><text x={326 + i * 86} y={Y + 5} textAnchor="middle" className="ax-svg-text ax-svg-text--sm">{n}</text></g>)}
        <line x1="10" y1={Y} x2="550" y2={Y} className="ax-svg-axis" style={{ opacity: 0.25 }} />
        {/* repressor */}
        <g style={{ transition: "transform 500ms cubic-bezier(0.2,0.8,0.2,1)", transform: lactose ? "translate(-150px, 70px)" : "translate(0, 0)" }}>
          <path d={`M218 ${Y - 18} q25 -40 50 0 z`} className="ax-repressor" />
          <text x="243" y={Y - 48} textAnchor="middle" className="ax-svg-text ax-svg-text--sm">repressor</text>
          {lactose && <circle cx="243" cy={Y - 22} r="7" className="ax-lactose" />}
        </g>
        {/* RNA polymerase */}
        <g style={{ transition: "transform 900ms ease", transform: lactose ? "translate(230px, 0)" : "translate(0, 0)" }}>
          <ellipse cx="175" cy={Y + 34} rx="34" ry="16" className="ax-rnap" />
          <text x="175" y={Y + 38} textAnchor="middle" className="ax-svg-text ax-svg-text--sm">RNA pol.</text>
        </g>
        {lactose && <path d={`M290 ${Y + 64} L540 ${Y + 64}`} className="ax-mrna" />}
        {lactose && <text x="415" y={Y + 84} textAnchor="middle" className="ax-svg-text ax-svg-text--sm ax-svg-text--c">mRNA → enzymes to take up and digest lactose</text>}
        {!lactose && <text x="380" y={Y + 60} textAnchor="middle" className="ax-svg-label">RNA polymerase is blocked: no transcription</text>}
      </svg>
      <div className="ax-lab-row"><button type="button" className="ax-btn ax-btn--ink" onClick={() => setLactose(!lactose)}>{lactose ? "Take the lactose away" : "Add lactose"}</button></div>
      <div className="ax-lab-read"><span data-now>{lactose ? "Lactose binds the repressor and changes its shape, so it falls off the operator. RNA polymerase can now transcribe the structural genes." : "The repressor protein is bound to the operator, so RNA polymerase can't transcribe the structural genes. No enzymes are made, so no energy is wasted."}</span></div>
    </div>
  );
}
