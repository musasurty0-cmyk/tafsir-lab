"use client";

/**
 * Build an alkene and name its E/Z isomer with the CIP rules: on each carbon
 * the group whose first atom has the higher atomic number wins (ties go to
 * the next atoms out). Then test yourself on random ones.
 */

import { useState } from "react";

/* Each group: its first atom's atomic number, then the atoms attached to it, highest first. */
const GROUPS: Record<string, { label: string; rank: number[] }> = {
  H: { label: "H", rank: [1] },
  CH3: { label: "CH₃", rank: [6, 1, 1, 1] },
  C2H5: { label: "C₂H₅", rank: [6, 6, 1, 1] },
  CH2OH: { label: "CH₂OH", rank: [6, 8, 1, 1] },
  OH: { label: "OH", rank: [8, 1] },
  F: { label: "F", rank: [9] },
  Cl: { label: "Cl", rank: [17] },
  Br: { label: "Br", rank: [35] },
};
type G = keyof typeof GROUPS;
const cmp = (a: G, b: G) => { const x = GROUPS[a].rank, y = GROUPS[b].rank; for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0); return 0; };

/** [top-left, bottom-left, top-right, bottom-right] → "E" | "Z" | a reason there's none. */
export function ez([tl, bl, tr, br]: G[]): { kind: "E" | "Z" | "none"; why: string; left: G | null; right: G | null } {
  if (tl === bl) return { kind: "none", why: `The left carbon has two ${GROUPS[tl].label} groups, so swapping sides makes the same molecule.`, left: null, right: null };
  if (tr === br) return { kind: "none", why: `The right carbon has two ${GROUPS[tr].label} groups, so swapping sides makes the same molecule.`, left: null, right: null };
  const left = cmp(tl, bl) > 0 ? tl : bl, right = cmp(tr, br) > 0 ? tr : br;
  const same = (left === tl) === (right === tr);
  const tie = (a: G, b: G) => GROUPS[a].rank[0] === GROUPS[b].rank[0];
  const why = (a: G, b: G, w: G) => tie(a, b) ? `${GROUPS[w].label} beats ${GROUPS[w === a ? b : a].label}: the first atoms tie (C), so look at the next atoms along` : `${GROUPS[w].label} beats ${GROUPS[w === a ? b : a].label} (atomic number ${GROUPS[w].rank[0]} vs ${GROUPS[w === a ? b : a].rank[0]})`;
  return { kind: same ? "Z" : "E", left, right, why: `Left carbon: ${why(tl, bl, left)}. Right carbon: ${why(tr, br, right)}. They're on ${same ? "the same side: Z" : "opposite sides: E"}.` };
}

const NAMES = Object.keys(GROUPS) as G[];
const rand = (): G[] => Array.from({ length: 4 }, () => NAMES[Math.floor(Math.random() * NAMES.length)]);

export default function EZIsomer() {
  const [g, setG] = useState<G[]>(["CH3", "H", "CH3", "H"]);
  const [quiz, setQuiz] = useState<G[] | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const shown = quiz ?? g;
  const r = ez(shown);
  const pos = [[140, 70], [140, 200], [420, 70], [420, 200]];
  const hi = (i: number) => !quiz || pick ? (i < 2 ? r.left === shown[i] && shown[0] !== shown[1] : r.right === shown[i] && shown[2] !== shown[3]) : false;
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 270" className="ax-svg" role="img" aria-label="An alkene with four groups">
        <line x1="236" y1="128" x2="324" y2="128" className="ax-bond" /><line x1="236" y1="142" x2="324" y2="142" className="ax-bond" />
        <text x="226" y="142" textAnchor="middle" className="ax-atom-t ax-atom-t--big">C</text>
        <text x="334" y="142" textAnchor="middle" className="ax-atom-t ax-atom-t--big">C</text>
        {pos.map(([x, y], i) => (
          <g key={i}>
            <line x1={i < 2 ? 214 : 346} y1={i % 2 ? 148 : 122} x2={x + (i < 2 ? 26 : -26)} y2={y + (i % 2 ? -14 : 14)} className="ax-bond" />
            {hi(i) && <rect x={x - 38} y={y - 20} width={76} height={34} rx={10} className="ax-hi" />}
            <text x={x} y={y + 4} textAnchor="middle" className="ax-atom-t">{GROUPS[shown[i]].label}</text>
          </g>
        ))}
        {(!quiz || pick) && <text x="280" y="250" textAnchor="middle" className="ax-svg-text ax-svg-text--c ax-svg-text--big">{r.kind === "none" ? "No E/Z isomers" : `${r.kind} isomer`}</text>}
      </svg>
      {!quiz ? (
        <>
          <div className="ax-ez-pick">
            {["Top left", "Bottom left", "Top right", "Bottom right"].map((label, i) => (
              <label key={i} className="ax-field">{label}
                <select className="ax-select" value={g[i]} onChange={(e) => setG(g.map((x, j) => (j === i ? e.target.value as G : x)))}>{NAMES.map((n) => <option key={n} value={n}>{GROUPS[n].label}</option>)}</select>
              </label>
            ))}
          </div>
          <p className="ax-note" style={{ margin: 0 }}>{r.why}</p>
          <div className="ax-lab-row"><button type="button" className="ax-btn ax-btn--ink" onClick={() => { setQuiz(rand()); setPick(null); }}>Test yourself</button></div>
        </>
      ) : (
        <>
          <p className="ax-card-t" style={{ fontSize: 15 }}>E, Z, or no E/Z isomers?</p>
          <div className="ax-choices ax-choices--sm" role="radiogroup">
            {["E", "Z", "none"].map((k) => <button key={k} type="button" role="radio" aria-checked={pick === k} disabled={!!pick} className="ax-choice" data-right={pick && r.kind === k || undefined} onClick={() => setPick(k)}>{k === "none" ? "No E/Z isomers" : k}</button>)}
          </div>
          {pick && <p className="ax-note" style={{ margin: 0 }}><b>{pick === r.kind ? "Right." : "Not this time."}</b> {r.why}</p>}
          <div className="ax-lab-row">
            {pick && <button type="button" className="ax-btn ax-btn--ink" onClick={() => { setQuiz(rand()); setPick(null); }}>Another</button>}
            <button type="button" className="ax-quiet" onClick={() => setQuiz(null)}>Build your own</button>
          </div>
        </>
      )}
    </div>
  );
}
