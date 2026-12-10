"use client";

/** The index of diversity, D = N(N − 1) / Σ n(n − 1), for two habitats side by side. */

import { useState } from "react";

const D = (ns: number[]) => { const N = ns.reduce((a, b) => a + b, 0), s = ns.reduce((a, n) => a + n * (n - 1), 0); return s ? (N * (N - 1)) / s : Infinity; };

export default function Diversity() {
  const [a, setA] = useState([10, 10, 10, 10]);
  const [b, setB] = useState([34, 2, 2, 2]);
  const col = (ns: number[], set: (v: number[]) => void, name: string) => {
    const N = ns.reduce((x, y) => x + y, 0), d = D(ns);
    return (
      <div className="ax-div">
        <p className="ax-card-t" style={{ fontSize: 15 }}>{name}</p>
        {ns.map((n, i) => (
          <label key={i} className="ax-field">Species {"ABCD"[i]}: {n}
            <input type="range" min={0} max={40} value={n} onChange={(e) => set(ns.map((x, j) => (j === i ? Number(e.target.value) : x)))} />
          </label>
        ))}
        <div className="ax-div-bar">{ns.map((n, i) => <i key={i} style={{ flex: n, background: ["#3a6db5", "#3e8e68", "#b5793b", "#c4553a"][i] }} />)}</div>
        <p className="ax-lab-read" style={{ margin: 0 }}><span>N = {N} · richness {ns.filter((x) => x > 0).length} · <b>D = {Number.isFinite(d) ? d.toFixed(2) : "—"}</b></span></p>
      </div>
    );
  };
  const da = D(a), db = D(b);
  return (
    <div className="ax-lab">
      <div className="ax-div-grid">{col(a, setA, "Habitat 1")}{col(b, setB, "Habitat 2")}</div>
      <div className="ax-lab-read"><span data-now>{Math.abs(da - db) < 0.01 ? "Equally diverse." : `Habitat ${da > db ? 1 : 2} is more diverse.`} Same number of species can still differ: D rewards an even spread, not one species dominating.</span></div>
    </div>
  );
}
