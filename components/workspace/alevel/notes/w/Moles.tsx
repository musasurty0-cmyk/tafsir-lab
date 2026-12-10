"use client";

/** The four ways into moles, with the unit conversions written out. */

import { useState } from "react";

const MODES = {
  mass: { label: "Mass", fields: [["m", "Mass, g", 4.0], ["M", "Molar mass, g mol⁻¹", 40.0]] },
  gas: { label: "Gas at RTP", fields: [["V", "Volume, cm³", 120]] },
  sol: { label: "Solution", fields: [["c", "Concentration, mol dm⁻³", 0.2], ["V", "Volume, cm³", 25.0]] },
  ideal: { label: "pV = nRT", fields: [["p", "Pressure, kPa", 100], ["V", "Volume, dm³", 2.4], ["T", "Temperature, °C", 25]] },
} as const;
type M = keyof typeof MODES;
const sig = (v: number) => (Number.isFinite(v) ? Number(v.toPrecision(3)).toString() : "—");

export default function Moles() {
  const [mode, setMode] = useState<M>("mass");
  const [vals, setVals] = useState<Record<string, number>>({});
  const v = (k: string) => vals[`${mode}.${k}`] ?? (MODES[mode].fields.find((f) => f[0] === k)![2] as number);
  let n = 0, working = "";
  if (mode === "mass") { n = v("m") / v("M"); working = `n = m ÷ M = ${v("m")} ÷ ${v("M")}`; }
  if (mode === "gas") { n = v("V") / 24000; working = `n = V ÷ 24 000 (cm³) = ${v("V")} ÷ 24 000`; }
  if (mode === "sol") { n = v("c") * (v("V") / 1000); working = `n = c × V = ${v("c")} × (${v("V")} ÷ 1000) dm³`; }
  if (mode === "ideal") { n = (v("p") * 1000 * v("V") / 1000) / (8.314 * (v("T") + 273)); working = `n = pV ÷ RT = (${v("p")} × 10³ Pa × ${v("V")} × 10⁻³ m³) ÷ (8.314 × ${v("T") + 273} K)`; }
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="What you know">
        {(Object.keys(MODES) as M[]).map((k) => <button key={k} type="button" role="radio" aria-checked={mode === k} className="ax-choice" onClick={() => setMode(k)}>{MODES[k].label}</button>)}
      </div>
      <div className="ax-sliders">
        {MODES[mode].fields.map(([k, label]) => (
          <label key={k} className="ax-field">{label}
            <input className="ax-input" type="number" step="any" value={v(k)} onChange={(e) => setVals({ ...vals, [`${mode}.${k}`]: Number(e.target.value) })} style={{ background: "var(--ax-bg)" }} />
          </label>
        ))}
      </div>
      <div className="ax-lab-read">
        <span>{working}</span>
        <span data-now>n = <b>{sig(n)} mol</b>{Number.isFinite(n) ? <> = {sig(n * 6.02e23).replace(/e\+?(\d+)/, " × 10^$1")} particles</> : null}</span>
      </div>
    </div>
  );
}
