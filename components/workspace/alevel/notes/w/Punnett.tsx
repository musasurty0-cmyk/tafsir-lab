"use client";

/** Monohybrid crosses: a Punnett square with genotype and phenotype ratios, dominant or incomplete. */

import { useState } from "react";

const TRAITS = {
  cf: { label: "Cystic fibrosis", A: "F", a: "f", dom: "no CF", rec: "cystic fibrosis", het: null as string | null },
  flower: { label: "Snapdragon colour (incomplete dominance)", A: "R", a: "W", dom: "red", rec: "white", het: "pink" },
};
type T = keyof typeof TRAITS;
const GENOS = ["AA", "Aa", "aa"] as const;

export default function Punnett() {
  const [t, setT] = useState<T>("cf");
  const [p1, setP1] = useState<(typeof GENOS)[number]>("Aa");
  const [p2, setP2] = useState<(typeof GENOS)[number]>("Aa");
  const tr = TRAITS[t];
  const show = (g: string) => g.replace(/A/g, tr.A).replace(/a/g, tr.a);
  const kids = [...p1].flatMap((x) => [...p2].map((y) => [x, y].sort().join("")));
  const pheno = (g: string) => g === "AA" ? tr.dom : g === "aa" ? tr.rec : tr.het ?? tr.dom;
  const count = (f: (g: string) => string) => { const m = new Map<string, number>(); for (const k of kids) m.set(f(k), (m.get(f(k)) ?? 0) + 1); return [...m.entries()]; };
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Trait">
        {(Object.keys(TRAITS) as T[]).map((k) => <button key={k} type="button" role="radio" aria-checked={t === k} className="ax-choice" onClick={() => setT(k)}>{TRAITS[k].label}</button>)}
      </div>
      <div className="ax-row">
        <label className="ax-field">Parent 1<select className="ax-select" value={p1} onChange={(e) => setP1(e.target.value as typeof p1)}>{GENOS.map((g) => <option key={g} value={g}>{show(g)} ({pheno(g)})</option>)}</select></label>
        <span className="ax-svg-text" style={{ fontSize: 20 }}>×</span>
        <label className="ax-field">Parent 2<select className="ax-select" value={p2} onChange={(e) => setP2(e.target.value as typeof p2)}>{GENOS.map((g) => <option key={g} value={g}>{show(g)} ({pheno(g)})</option>)}</select></label>
      </div>
      <div className="ax-punnett">
        <span />{[...p2].map((y, j) => <b key={j}>{show(y)}</b>)}
        {[...p1].map((x, i) => [<b key={`r${i}`}>{show(x)}</b>, ...[...p2].map((y, j) => { const g = [x, y].sort().join(""); return <span key={`${i}${j}`} data-p={g}>{show(g)}<small>{pheno(g)}</small></span>; })])}
      </div>
      <div className="ax-lab-read">
        <span>Genotypes: <b>{count((g) => show(g)).map(([g, n]) => `${n} ${g}`).join(" : ")}</b></span>
        <span>Phenotypes: <b>{count(pheno).map(([p, n]) => `${n} ${p}`).join(" : ")}</b> (each child has these chances: {count(pheno).map(([p, n]) => `${(n / 4) * 100}% ${p}`).join(", ")})</span>
      </div>
    </div>
  );
}
