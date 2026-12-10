"use client";

/**
 * Meselson and Stahl. Pick a model of DNA replication and see the bands its
 * prediction would give after each generation in ¹⁴N, next to what was
 * actually found.
 */

import { useState } from "react";

type Band = { d: number; amt: number }; // d: 0 light … 1 heavy
const MODELS: Record<string, { name: string; d: string; at: (g: number) => Band[] }> = {
  semi: { name: "Semi-conservative", d: "each new molecule keeps one old strand", at: (g) => g === 0 ? [{ d: 1, amt: 1 }] : [{ d: 0.5, amt: 2 / 2 ** g }, ...(g > 1 ? [{ d: 0, amt: 1 - 2 / 2 ** g }] : [])] },
  cons: { name: "Conservative", d: "the original molecule stays whole; the copy is all new", at: (g) => g === 0 ? [{ d: 1, amt: 1 }] : [{ d: 1, amt: 1 / 2 ** g }, { d: 0, amt: 1 - 1 / 2 ** g }] },
  disp: { name: "Dispersive", d: "every new molecule is a patchwork of old and new", at: (g) => [{ d: 1 / 2 ** g, amt: 1 }] },
};

function Tube({ bands, x, label }: { bands: Band[]; x: number; label: string }) {
  const top = 30, bot = 200, Y = (d: number) => top + 30 + (1 - d) * 0 + d * (bot - top - 60);
  return (
    <g>
      <path d={`M${x - 18} ${top} L${x - 18} ${bot - 18} Q${x} ${bot + 6} ${x + 18} ${bot - 18} L${x + 18} ${top}`} className="ax-tube" />
      {bands.map((b, i) => <rect key={i} x={x - 15} y={Y(b.d) - 2 - b.amt * 3} width={30} height={4 + b.amt * 6} rx={2} className="ax-dnaband" style={{ opacity: 0.35 + 0.65 * b.amt }} />)}
      <text x={x} y={bot + 24} textAnchor="middle" className="ax-svg-label">{label}</text>
    </g>
  );
}

export default function Replication() {
  const [m, setM] = useState<keyof typeof MODELS>("semi");
  const gens = [0, 1, 2];
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Model of replication">
        {(Object.keys(MODELS) as (keyof typeof MODELS)[]).map((k) => <button key={k} type="button" role="radio" aria-checked={m === k} className="ax-choice" onClick={() => setM(k)}>{MODELS[k].name}</button>)}
      </div>
      <svg viewBox="0 0 560 250" className="ax-svg" role="img" aria-label="Centrifuge tubes: predicted and actual bands">
        <text x="140" y="18" textAnchor="middle" className="ax-svg-text">Predicted by this model</text>
        <text x="430" y="18" textAnchor="middle" className="ax-svg-text">Meselson and Stahl found</text>
        {gens.map((g, i) => <Tube key={`p${g}`} x={60 + i * 80} bands={MODELS[m].at(g)} label={g === 0 ? "start (¹⁵N)" : `${g} gen.`} />)}
        {gens.map((g, i) => <Tube key={`a${g}`} x={350 + i * 80} bands={MODELS.semi.at(g)} label={g === 0 ? "start (¹⁵N)" : `${g} gen.`} />)}
        <text x="285" y="62" className="ax-svg-label" textAnchor="middle">light</text>
        <text x="285" y="172" className="ax-svg-label" textAnchor="middle">heavy</text>
      </svg>
      <div className="ax-lab-read">
        <span><b>{MODELS[m].name}</b>: {MODELS[m].d}.</span>
        <span data-now>{m === "semi" ? "The prediction matches both results: one intermediate band after one generation, intermediate and light after two." : m === "cons" ? "Refuted after one generation: it predicts a heavy and a light band, but only an intermediate band was found." : "Survives the first generation (one intermediate band), but is refuted by the second: it predicts one band, lighter still, but two bands were found."}</span>
      </div>
    </div>
  );
}
