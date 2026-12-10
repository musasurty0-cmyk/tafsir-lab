"use client";

/**
 * Electrophilic addition, a step at a time, with curly arrows drawn from
 * where the electron pair starts (a bond or a lone pair) to where it goes.
 * Ethene with Br₂, ethene with HBr, and propene with HBr (both routes, to
 * show why one product is major).
 */

import { useState } from "react";

type Atom = { x: number; y: number; t: string; q?: string; lp?: boolean; cls?: string };
type Bond = [number, number, 1 | 2];
type Arrow = { d: string };
type Frame = { atoms: Atom[]; bonds: Bond[]; arrows: Arrow[]; say: string; notes?: { x: number; y: number; t: string; c?: boolean }[] };

/* Ethene skeleton: C1, C2, and four H. */
const eth = (extra: Atom[] = []): Atom[] => [
  { x: 220, y: 100, t: "C" }, { x: 300, y: 100, t: "C" },
  { x: 182, y: 70, t: "H" }, { x: 182, y: 130, t: "H" }, { x: 338, y: 70, t: "H" }, { x: 338, y: 130, t: "H" }, ...extra,
];
const ethBonds: Bond[] = [[0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1]];

function addition(E: string, eq: string, name: string): Frame[] {
  const polar = E === "Br";
  return [
    {
      atoms: eth([{ x: 260, y: 178, t: E, q: "δ+" }, { x: 260, y: 246, t: "Br", q: "δ−" }]),
      bonds: [[0, 1, 2], ...ethBonds, [6, 7, 1]],
      arrows: [{ d: "M256 106 Q214 142 252 166" }, { d: "M258 210 Q226 222 250 238" }],
      say: polar
        ? "Br₂ is non-polar, but as it nears the electron-rich π-bond, its electrons are repelled: a dipole is induced, Brδ+–Brδ−. One arrow from the π-bond to the δ+ Br; one from the Br–Br bond to the δ− Br (heterolytic fission)."
        : "H–Br is polar: Hδ+–Brδ−. One arrow from the π-bond to the δ+ H; one from the H–Br bond to the Br, which takes both electrons (heterolytic fission).",
    },
    {
      atoms: [{ x: 220, y: 100, t: "C", q: "+" }, { x: 300, y: 100, t: "C" }, { x: 182, y: 70, t: "H" }, { x: 182, y: 130, t: "H" }, { x: 300, y: 52, t: "H" }, { x: 346, y: 100, t: "H" }, { x: 300, y: 160, t: E }, { x: 168, y: 222, t: "Br", q: "−", lp: true }],
      bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1], [1, 6, 1]],
      arrows: [{ d: "M178 204 Q176 152 212 114" }],
      say: `A carbocation: the left carbon has only three bonds and a positive charge. The bromide ion, Br⁻, uses a lone pair to bond to it (arrow from the lone pair to the C⁺).`,
    },
    {
      atoms: [{ x: 220, y: 100, t: "C" }, { x: 300, y: 100, t: "C" }, { x: 220, y: 52, t: "H" }, { x: 174, y: 100, t: "H" }, { x: 300, y: 52, t: "H" }, { x: 346, y: 100, t: "H" }, { x: 300, y: 160, t: E }, { x: 220, y: 160, t: "Br" }],
      bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1], [1, 6, 1], [0, 7, 1]],
      arrows: [],
      say: `${eq}: ${name}. Two molecules have become one: an addition reaction.`,
    },
  ];
}

const PROPENE: Frame[] = [
  {
    atoms: [{ x: 200, y: 100, t: "C" }, { x: 280, y: 100, t: "C" }, { x: 162, y: 70, t: "H" }, { x: 162, y: 130, t: "H" }, { x: 280, y: 52, t: "H" }, { x: 350, y: 100, t: "CH₃" }, { x: 240, y: 178, t: "H", q: "δ+" }, { x: 240, y: 246, t: "Br", q: "δ−" }],
    bonds: [[0, 1, 2], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1], [6, 7, 1]],
    arrows: [{ d: "M236 106 Q196 142 232 166" }, { d: "M238 210 Q206 222 230 238" }],
    say: "Propene is unsymmetrical: the H could go to either carbon of the C=C. Each choice gives a different carbocation.",
  },
  {
    atoms: [], bonds: [], arrows: [],
    notes: [
      { x: 140, y: 60, t: "H adds to the end carbon (CH₂)", c: true }, { x: 140, y: 110, t: "CH₃ – C⁺H – CH₃" }, { x: 140, y: 150, t: "secondary carbocation: two alkyl groups" }, { x: 140, y: 175, t: "push electrons onto C⁺: more stable" },
      { x: 420, y: 60, t: "H adds to the middle carbon" }, { x: 420, y: 110, t: "⁺CH₂ – CH₂ – CH₃" }, { x: 420, y: 150, t: "primary carbocation: one alkyl group" }, { x: 420, y: 175, t: "less stable, so forms much less" },
    ],
    say: "Alkyl groups push electron density towards the positive carbon, spreading its charge. The secondary carbocation has two, the primary only one, so the secondary is more stable and forms far more often.",
  },
  {
    atoms: [], bonds: [], arrows: [],
    notes: [
      { x: 140, y: 80, t: "2-bromopropane", c: true }, { x: 140, y: 120, t: "CH₃ – CHBr – CH₃" }, { x: 140, y: 160, t: "major product" },
      { x: 420, y: 80, t: "1-bromopropane" }, { x: 420, y: 120, t: "CH₂Br – CH₂ – CH₃" }, { x: 420, y: 160, t: "minor product" },
    ],
    say: "Br⁻ attacks each carbocation. The major product comes from the more stable (secondary) carbocation: Markownikoff's rule.",
  },
];

const SN2: Frame[] = [
  {
    atoms: [{ x: 190, y: 110, t: "CH₃" }, { x: 280, y: 110, t: "C", q: "δ+" }, { x: 280, y: 60, t: "H" }, { x: 280, y: 160, t: "H" }, { x: 370, y: 110, t: "Br", q: "δ−" }, { x: 200, y: 215, t: "HO", q: "−", lp: true }],
    bonds: [[0, 1, 1], [1, 2, 1], [1, 3, 1], [1, 4, 1]],
    arrows: [{ d: "M208 196 Q226 150 268 124" }, { d: "M326 104 Q346 80 368 94" }],
    say: "The C–Br bond is polar: the carbon is δ+. A lone pair on the hydroxide ion (the nucleophile) is attracted to it: one arrow from the lone pair to the carbon. As the new bond forms, the C–Br bond breaks heterolytically: an arrow from the bond to the Br.",
  },
  {
    atoms: [{ x: 190, y: 110, t: "CH₃" }, { x: 280, y: 110, t: "C" }, { x: 280, y: 60, t: "H" }, { x: 280, y: 160, t: "H" }, { x: 370, y: 110, t: "OH" }, { x: 470, y: 200, t: "Br", q: "−", lp: true }],
    bonds: [[0, 1, 1], [1, 2, 1], [1, 3, 1], [1, 4, 1]],
    arrows: [],
    say: "CH₃CH₂Br + OH⁻ → CH₃CH₂OH + Br⁻. The OH has replaced the Br: nucleophilic substitution. Bromide leaves with both electrons from the old bond.",
  },
];

const REACTIONS: Record<string, { label: string; frames: Frame[] }> = {
  sn2: { label: "Bromoethane + OH⁻", frames: SN2 },
  br2: { label: "Ethene + Br₂", frames: addition("Br", "CH₂=CH₂ + Br₂ → CH₂BrCH₂Br", "1,2-dibromoethane") },
  hbr: { label: "Ethene + HBr", frames: addition("H", "CH₂=CH₂ + HBr → CH₃CH₂Br", "bromoethane") },
  propene: { label: "Propene + HBr", frames: PROPENE },
};

export default function Mechanism({ props }: { props: Record<string, unknown> }) {
  const [rx, setRx] = useState(String(props.reaction ?? "br2") in REACTIONS ? String(props.reaction ?? "br2") : "br2");
  const [i, setI] = useState(0);
  const frames = REACTIONS[rx].frames, f = frames[i];
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Reaction">
        {Object.entries(REACTIONS).map(([k, r]) => <button key={k} type="button" role="radio" aria-checked={rx === k} className="ax-choice" onClick={() => { setRx(k); setI(0); }}>{r.label}</button>)}
      </div>
      <svg viewBox="0 0 560 280" className="ax-svg" role="img" aria-label={`${REACTIONS[rx].label}, step ${i + 1}`}>
        <defs><marker id="mx-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--c-ink)" /></marker></defs>
        {f.bonds.map(([a, b, o], k) => {
          const A = f.atoms[a], B = f.atoms[b], dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, s = 15;
          const p = { x1: A.x + ux * s, y1: A.y + uy * s, x2: B.x - ux * s, y2: B.y - uy * s };
          return o === 2
            ? <g key={k}><line {...p} y1={p.y1 - 5} y2={p.y2 - 5} className="ax-bond" /><line {...p} y1={p.y1 + 5} y2={p.y2 + 5} className="ax-bond" /></g>
            : <line key={k} {...p} className="ax-bond" />;
        })}
        {f.atoms.map((a, k) => (
          <g key={k}>
            <text x={a.x} y={a.y + 6} textAnchor="middle" className="ax-atom-t">{a.t}</text>
            {a.q && <text x={a.x + (a.t.length > 1 ? 22 : 14)} y={a.y - 8} className="ax-atom-q">{a.q}</text>}
            {a.lp && <><circle cx={a.x + 4} cy={a.y - 16} r={2.4} className="ax-lp" /><circle cx={a.x + 12} cy={a.y - 14} r={2.4} className="ax-lp" /></>}
          </g>
        ))}
        {f.arrows.map((a, k) => <path key={k} d={a.d} className="ax-curly" markerEnd="url(#mx-a)" />)}
        {f.notes?.map((n, k) => <text key={k} x={n.x} y={n.y} textAnchor="middle" className={n.c ? "ax-svg-text ax-svg-text--c" : k % 4 === 1 || (k % 3 === 1 && frames.length === 3 && i === 2) ? "ax-svg-text ax-svg-text--big" : "ax-svg-label"}>{n.t}</text>)}
      </svg>
      <div className="ax-lab-read"><span data-now><b>Step {i + 1} of {frames.length}.</b> {f.say}</span></div>
      <div className="ax-lab-row">
        <button type="button" className="ax-quiet" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
        {i < frames.length - 1 ? <button type="button" className="ax-btn ax-btn--ink" onClick={() => setI(i + 1)}>Next step</button> : <button type="button" className="ax-quiet" onClick={() => setI(0)}>From the start</button>}
      </div>
    </div>
  );
}
