"use client";

/** Hardy–Weinberg from the recessive phenotype: q² → q → p → 2pq, shown as proportions of a population. */

import { useState } from "react";

export default function HardyWeinberg() {
  const [rec, setRec] = useState(16); // % showing the recessive phenotype
  const q2 = rec / 100, q = Math.sqrt(q2), p = 1 - q, het = 2 * p * q, hom = p * p;
  const people = 100, rows = 10;
  const kinds = Array.from({ length: people }, (_, i) => (i < Math.round(hom * people) ? "AA" : i < Math.round((hom + het) * people) ? "Aa" : "aa"));
  return (
    <div className="ax-lab">
      <div className="ax-hw" aria-label="100 people by genotype">
        {kinds.map((k, i) => <i key={i} data-g={k} style={{ gridRow: (i % rows) + 1 }} />)}
      </div>
      <p className="ax-hw-key"><span><i style={{ background: "color-mix(in srgb, var(--c) 30%, var(--ax-bg))" }} />AA</span><span><i style={{ background: "color-mix(in srgb, var(--c) 30%, var(--ax-bg))", boxShadow: "inset 0 0 0 3px var(--c)" }} />Aa (carrier)</span><span><i style={{ background: "#c4553a" }} />aa (affected)</span></p>
      <div className="ax-lab-read">
        <span>q² = {q2.toFixed(2)} → q = √{q2.toFixed(2)} = <b>{q.toFixed(3)}</b> → p = 1 − q = <b>{p.toFixed(3)}</b></span>
        <span>Homozygous dominant p² = <b>{(hom * 100).toFixed(1)}%</b> · carriers 2pq = <b>{(het * 100).toFixed(1)}%</b> · affected q² = <b>{rec}%</b></span>
      </div>
      <label className="ax-field">Showing the recessive phenotype: {rec}%<input type="range" min={1} max={81} value={rec} onChange={(e) => setRec(Number(e.target.value))} /></label>
      <p className="ax-note" style={{ margin: 0 }}>Even when few people show a recessive condition, many more carry it: the carriers are hidden in the population.</p>
    </div>
  );
}
