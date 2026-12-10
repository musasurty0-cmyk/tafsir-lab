"use client";

/** Pascal's triangle and the binomial expansion of (a + bx)ⁿ, term by term. */

import { useState } from "react";

const C = (n: number, r: number) => { let v = 1; for (let i = 1; i <= r; i++) v = (v * (n - r + i)) / i; return Math.round(v); };
const sup = (n: number) => String(n).split("").map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]).join("");
const num = (v: number) => (v < 0 ? "−" : "") + Math.abs(v);

export default function Pascal() {
  const [n, setN] = useState(4), [a, setA] = useState(2), [b, setB] = useState(3);
  const [pick, setPick] = useState<number | null>(null);
  const terms = Array.from({ length: n + 1 }, (_, r) => ({ r, c: C(n, r), coef: C(n, r) * a ** (n - r) * b ** r }));
  const show = (t: (typeof terms)[number], i: number) => `${i === 0 ? num(t.coef) : (t.coef < 0 ? " − " : " + ") + Math.abs(t.coef)}${t.r ? `x${t.r > 1 ? sup(t.r) : ""}` : ""}`;
  return (
    <div className="ax-lab">
      <div className="ax-pascal" aria-label="Pascal's triangle">
        {Array.from({ length: 9 }, (_, row) => (
          <div key={row} className="ax-pascal-row" data-on={row === n || undefined}>
            {Array.from({ length: row + 1 }, (_, r) => <span key={r} data-pick={row === n && pick === r || undefined}>{C(row, r)}</span>)}
          </div>
        ))}
      </div>
      <div className="ax-sliders">
        <label className="ax-field">n = {n}<input type="range" min={1} max={8} value={n} onChange={(e) => { setN(Number(e.target.value)); setPick(null); }} /></label>
        <label className="ax-field">a = {num(a)}<input type="range" min={-3} max={3} value={a} onChange={(e) => setA(Number(e.target.value))} /></label>
        <label className="ax-field">b = {num(b)}<input type="range" min={-3} max={3} value={b} onChange={(e) => setB(Number(e.target.value))} /></label>
      </div>
      <div className="ax-lab-read">
        <span>({num(a)} {b < 0 ? "−" : "+"} {Math.abs(b)}x){sup(n)} = <b>{terms.filter((t) => t.coef !== 0).map(show).join("")}</b></span>
      </div>
      <div className="ax-terms">
        {terms.map((t) => (
          <button key={t.r} type="button" className="ax-term" aria-pressed={pick === t.r} onClick={() => setPick(t.r)}>
            x{t.r > 1 ? sup(t.r) : t.r === 1 ? "" : "⁰"}
          </button>
        ))}
      </div>
      {pick != null && (
        <p className="ax-note" style={{ margin: 0 }}>
          The x{pick > 1 ? sup(pick) : pick === 1 ? "" : "⁰"} term: <sup>{n}</sup>C<sub>{pick}</sub> × ({num(a)}){sup(n - pick)} × ({num(b)}x){sup(pick)} = {C(n, pick)} × {num(a ** (n - pick))} × {num(b ** pick)}x{pick ? sup(pick) : ""} = <b>{num(terms[pick].coef)}x{pick ? sup(pick) : "⁰"}</b>. The powers of a and b add up to {n}.
        </p>
      )}
    </div>
  );
}
