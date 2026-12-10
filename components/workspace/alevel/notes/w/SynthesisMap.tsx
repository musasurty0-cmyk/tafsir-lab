"use client";

/** The reactions of AS organic chemistry as a map: tap a compound to see where it goes; or find a two-step route. */

import { useState } from "react";

const NODES: Record<string, { label: string; x: number; y: number }> = {
  alkane: { label: "alkane", x: 90, y: 60 },
  alkene: { label: "alkene", x: 280, y: 60 },
  halo: { label: "haloalkane", x: 90, y: 200 },
  alcohol1: { label: "primary alcohol", x: 280, y: 200 },
  alcohol2: { label: "secondary alcohol", x: 480, y: 200 },
  aldehyde: { label: "aldehyde", x: 150, y: 330 },
  acid: { label: "carboxylic acid", x: 320, y: 330 },
  ketone: { label: "ketone", x: 480, y: 330 },
  polymer: { label: "addition polymer", x: 480, y: 60 },
};
const EDGES: { from: string; to: string; how: string }[] = [
  { from: "alkene", to: "alkane", how: "H₂, Ni catalyst, ~150 °C" },
  { from: "alkane", to: "halo", how: "Cl₂ or Br₂, UV light (radical substitution)" },
  { from: "alkene", to: "halo", how: "HBr (electrophilic addition)" },
  { from: "alkene", to: "alcohol1", how: "steam, H₃PO₄ catalyst (hydration)" },
  { from: "alkene", to: "polymer", how: "addition polymerisation" },
  { from: "halo", to: "alcohol1", how: "NaOH(aq), heat under reflux (nucleophilic substitution)" },
  { from: "alcohol1", to: "halo", how: "NaBr + H₂SO₄ (makes HBr)" },
  { from: "alcohol1", to: "alkene", how: "H₃PO₄ or conc. H₂SO₄, heat (dehydration)" },
  { from: "alcohol1", to: "aldehyde", how: "K₂Cr₂O₇/H₂SO₄, distil as it forms" },
  { from: "alcohol1", to: "acid", how: "K₂Cr₂O₇/H₂SO₄, excess, heat under reflux" },
  { from: "aldehyde", to: "acid", how: "K₂Cr₂O₇/H₂SO₄, heat under reflux" },
  { from: "alcohol2", to: "ketone", how: "K₂Cr₂O₇/H₂SO₄, heat under reflux" },
];
const TWO = [["alkene", "acid"], ["alkane", "alcohol1"], ["halo", "aldehyde"], ["alkene", "aldehyde"], ["alcohol1", "alkane"], ["halo", "alkene"]];

export default function SynthesisMap({ props }: { props: Record<string, unknown> }) {
  const [sel, setSel] = useState("alkene");
  const [q, setQ] = useState(0);
  const [path, setPath] = useState<string[]>([]);
  const quiz = !!props.quiz;
  const [qa, qb] = TWO[q % TWO.length];
  const out = EDGES.filter((e) => e.from === sel);
  function tap(id: string) {
    if (!quiz) { setSel(id); return; }
    const p = path.length ? path : [qa];
    const last = p[p.length - 1];
    if (EDGES.some((e) => e.from === last && e.to === id)) setPath([...p, id]);
  }
  const done = quiz && path[path.length - 1] === qb;
  const on = (e: (typeof EDGES)[number]) => quiz ? path.some((n, i) => i && path[i - 1] === e.from && n === e.to) : e.from === sel;
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 370" className="ax-svg" role="img" aria-label="Map of organic reactions">
        <defs><marker id="sm-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--ax-text-3)" /></marker><marker id="sm-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="var(--c-ink)" /></marker></defs>
        {EDGES.map((e, i) => {
          const a = NODES[e.from], b = NODES[e.to], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
          const back = EDGES.some((f) => f.from === e.to && f.to === e.from), off = back ? 7 : 0;
          /* Start and end just outside each box (half-size 58 × 17), so the arrowhead shows. */
          const t = Math.min(ux ? 58 / Math.abs(ux) : Infinity, uy ? 17 / Math.abs(uy) : Infinity) + 5;
          return <line key={i} x1={a.x + ux * t - uy * off} y1={a.y + uy * t + ux * off} x2={b.x - ux * t - uy * off} y2={b.y - uy * t + ux * off} className={on(e) ? "ax-sm-edge ax-sm-edge--on" : "ax-sm-edge"} markerEnd={on(e) ? "url(#sm-b)" : "url(#sm-a)"} />;
        })}
        {Object.entries(NODES).map(([id, n]) => (
          <g key={id} onClick={() => tap(id)} style={{ cursor: "pointer" }}>
            <rect x={n.x - 58} y={n.y - 17} width={116} height={34} rx={11} className="ax-sm-node" data-on={(!quiz && id === sel) || (quiz && (path.includes(id) || id === qa || id === qb)) || undefined} />
            <text x={n.x} y={n.y + 5} textAnchor="middle" className="ax-svg-text ax-svg-text--sm">{n.label}</text>
          </g>
        ))}
      </svg>
      {quiz ? (
        <div className="ax-lab-read">
          <span data-now>From <b>{NODES[qa].label}</b> to <b>{NODES[qb].label}</b> in two steps: tap the compounds in order.</span>
          {path.slice(1).map((n, i) => <span key={i}>{i + 1}. {NODES[path[i]].label} → {NODES[n].label}: {EDGES.find((e) => e.from === path[i] && e.to === n)!.how}</span>)}
          {done && <span><b>{path.length === 3 ? "Done: two steps." : `Done, in ${path.length - 1} steps.`}</b></span>}
          <span className="ax-row" style={{ gap: 6 }}>{(done || path.length > 3) && <button type="button" className="ax-btn ax-btn--ink" onClick={() => { setQ(q + 1); setPath([]); }}>Another</button>}{path.length > 0 && !done && <button type="button" className="ax-quiet" onClick={() => setPath([])}>Start again</button>}</span>
        </div>
      ) : (
        <div className="ax-lab-read">
          <span data-now>From <b>{NODES[sel].label}</b>{out.length ? ":" : ": nothing further in this part of the course."}</span>
          {out.map((e) => <span key={e.to}>→ <b>{NODES[e.to].label}</b>: {e.how}</span>)}
        </div>
      )}
    </div>
  );
}
