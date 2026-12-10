"use client";

/** Redox by oxidation numbers: each element before and after, and what was oxidised and reduced. Then test yourself. */

import { useState } from "react";

type Row = { el: string; from: number; to: number | [number, number] };
const RX: { eq: string; rows: Row[] }[] = [
  { eq: "Mg + 2HCl → MgCl₂ + H₂", rows: [{ el: "Mg", from: 0, to: 2 }, { el: "H", from: 1, to: 0 }, { el: "Cl", from: -1, to: -1 }] },
  { eq: "Zn + CuSO₄ → ZnSO₄ + Cu", rows: [{ el: "Zn", from: 0, to: 2 }, { el: "Cu", from: 2, to: 0 }, { el: "S", from: 6, to: 6 }, { el: "O", from: -2, to: -2 }] },
  { eq: "Cl₂ + 2KBr → 2KCl + Br₂", rows: [{ el: "Cl", from: 0, to: -1 }, { el: "Br", from: -1, to: 0 }, { el: "K", from: 1, to: 1 }] },
  { eq: "2Fe³⁺ + 2I⁻ → 2Fe²⁺ + I₂", rows: [{ el: "Fe", from: 3, to: 2 }, { el: "I", from: -1, to: 0 }] },
  { eq: "4Fe + 3O₂ → 2Fe₂O₃", rows: [{ el: "Fe", from: 0, to: 3 }, { el: "O", from: 0, to: -2 }] },
  { eq: "Cl₂ + H₂O → HClO + HCl", rows: [{ el: "Cl", from: 0, to: [1, -1] }, { el: "H", from: 1, to: 1 }, { el: "O", from: -2, to: -2 }] },
];
const s = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
const verdict = (r: Row) => Array.isArray(r.to) ? "both: disproportionation" : r.to > r.from ? "oxidised" : r.to < r.from ? "reduced" : "no change";

export default function Redox() {
  const [i, setI] = useState(0);
  const [test, setTest] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const rx = RX[i];
  const ox = rx.rows.find((r) => verdict(r) === "oxidised" || verdict(r).startsWith("both"))?.el;
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Reaction">
        {RX.map((r, k) => <button key={r.eq} type="button" role="radio" aria-checked={i === k} className="ax-choice" onClick={() => { setI(k); setPick(null); }}>{r.eq}</button>)}
      </div>
      {test && !pick ? (
        <>
          <p className="ax-card-t" style={{ fontSize: 15 }}>Which element is oxidised in {rx.eq}?</p>
          <div className="ax-choices ax-choices--sm">{rx.rows.map((r) => <button key={r.el} type="button" className="ax-choice" onClick={() => setPick(r.el)}>{r.el}</button>)}</div>
        </>
      ) : (
        <>
          {test && pick && <p className="ax-note" style={{ margin: 0 }}><b>{pick === ox ? "Right." : `Not ${pick}.`}</b> Its oxidation number goes up.</p>}
          <table className="ax-table ax-notes-table">
            <thead><tr><th>Element</th><th>Before</th><th>After</th><th>So it is</th></tr></thead>
            <tbody>{rx.rows.map((r) => <tr key={r.el} data-hl={verdict(r) !== "no change" || undefined}><td><b>{r.el}</b></td><td>{s(r.from)}</td><td>{Array.isArray(r.to) ? `${s(r.to[0])} and ${s(r.to[1])}` : s(r.to)}</td><td>{verdict(r)}</td></tr>)}</tbody>
          </table>
        </>
      )}
      <div className="ax-lab-row">
        <button type="button" className="ax-quiet" aria-pressed={test} onClick={() => { setTest(!test); setPick(null); }}>{test ? "Show the answers" : "Test me first"}</button>
        {test && pick && <button type="button" className="ax-btn ax-btn--ink" onClick={() => { setI((i + 1) % RX.length); setPick(null); }}>Next reaction</button>}
      </div>
    </div>
  );
}
