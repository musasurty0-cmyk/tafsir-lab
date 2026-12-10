"use client";

/** The fluid mosaic model: tap a part to see what it is and what it does. */

import { useState } from "react";

const PARTS = {
  phospholipid: { name: "Phospholipid", d: "Hydrophilic phosphate head (faces the water inside and outside), two hydrophobic fatty acid tails (face inwards). Two layers make the bilayer, a barrier to polar and charged substances." },
  channel: { name: "Channel protein", d: "Spans the membrane with a water-filled pore, letting specific ions through by facilitated diffusion. Some can open and close." },
  carrier: { name: "Carrier protein", d: "Binds a specific molecule and changes shape to move it across: facilitated diffusion, or active transport using ATP." },
  glycoprotein: { name: "Glycoprotein", d: "A protein with a carbohydrate chain on the outside: a receptor (e.g. for hormones) and for cells recognising each other." },
  glycolipid: { name: "Glycolipid", d: "A lipid with a carbohydrate chain: cell recognition, and helps keep the membrane stable." },
  cholesterol: { name: "Cholesterol", d: "Sits between the phospholipids and regulates how fluid the membrane is." },
} as const;
type K = keyof typeof PARTS;

export default function Membrane() {
  const [k, setK] = useState<K>("phospholipid");
  const heads = Array.from({ length: 22 }, (_, i) => 30 + i * 23);
  const hidden = (x: number) => (x > 150 && x < 215) || (x > 300 && x < 365);
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 230" className="ax-svg" role="img" aria-label="A cell membrane">
        <text x="10" y="22" className="ax-svg-label">Outside the cell</text>
        <text x="10" y="222" className="ax-svg-label">Cytoplasm</text>
        <g onClick={() => setK("phospholipid")} className="ax-part" data-on={k === "phospholipid" || undefined}>
          {heads.filter((x) => !hidden(x)).map((x) => (
            <g key={x}>
              <circle cx={x} cy={70} r={9} className="ax-head" /><path d={`M${x - 3} 79 l0 34 M${x + 3} 79 l0 34`} className="ax-tail" />
              <circle cx={x} cy={160} r={9} className="ax-head" /><path d={`M${x - 3} 151 l0 -34 M${x + 3} 151 l0 -34`} className="ax-tail" />
            </g>
          ))}
        </g>
        <g onClick={() => setK("channel")} className="ax-part" data-on={k === "channel" || undefined}>
          <path d="M158 56 q-8 59 0 118 l22 0 q-6 -59 0 -118 Z M198 56 q6 59 0 118 l22 0 q8 -59 0 -118 Z" className="ax-prot" />
        </g>
        <g onClick={() => setK("carrier")} className="ax-part" data-on={k === "carrier" || undefined}>
          <path d="M305 60 q30 -16 60 0 q10 55 0 110 q-30 16 -60 0 q-10 -55 0 -110 Z" className="ax-prot" />
        </g>
        <g onClick={() => setK("glycoprotein")} className="ax-part" data-on={k === "glycoprotein" || undefined}>
          <ellipse cx="450" cy="72" rx="22" ry="20" className="ax-prot" />
          <path d="M450 52 l0 -14 l-10 -10 M450 38 l10 -10 M440 28 l-6 -8 M460 28 l6 -8" className="ax-sugar" />
        </g>
        <g onClick={() => setK("glycolipid")} className="ax-part" data-on={k === "glycolipid" || undefined}>
          <path d="M100 61 l0 -14 l-8 -9 M100 47 l8 -9 M92 38 l-5 -8" className="ax-sugar" />
          <circle cx={100} cy={70} r={10} className="ax-head ax-head--g" />
        </g>
        <g onClick={() => setK("cholesterol")} className="ax-part" data-on={k === "cholesterol" || undefined}>
          <rect x="257" y="84" width="10" height="28" rx="4" className="ax-chol" />
          <rect x="510" y="120" width="10" height="28" rx="4" className="ax-chol" />
        </g>
      </svg>
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Part of the membrane">
        {(Object.keys(PARTS) as K[]).map((p) => <button key={p} type="button" role="radio" aria-checked={k === p} className="ax-choice" onClick={() => setK(p)}>{PARTS[p].name}</button>)}
      </div>
      <div className="ax-lab-read"><span data-now><b>{PARTS[k].name}.</b> {PARTS[k].d}</span></div>
    </div>
  );
}
