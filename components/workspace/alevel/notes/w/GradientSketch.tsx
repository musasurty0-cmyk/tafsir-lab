"use client";

/**
 * Sketching gradient functions. A curve on top; three sketches below, one of
 * which is its gradient function (the others are tempting mistakes: the
 * curve's negative gradient, or the curve shifted). Pick one, then the
 * stationary points are lined up with the roots of f′.
 */

import { useMemo, useState } from "react";
import { compile, derivative, parse } from "mathjs";

const CURVES = [
  { fn: "x^3 - 3*x", x: [-2.4, 2.4] },
  { fn: "x^2 - 2*x", x: [-1.5, 3.5] },
  { fn: "-x^3 + 3*x^2", x: [-1.2, 3.4] },
  { fn: "x^4 - 2*x^2", x: [-1.8, 1.8] },
  { fn: "(x - 1)^3", x: [-0.8, 2.8] },
] as const;

function shuffle<T>(a: T[], seed: number) { const b = [...a]; let r = seed; for (let i = b.length - 1; i > 0; i--) { r = (r * 16807) % 2147483647; const j = r % (i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function Mini({ g, x, w, h, hl, marks }: { g: (x: number) => number; x: readonly [number, number]; w: number; h: number; hl?: boolean; marks?: number[] }) {
  const ys = Array.from({ length: 121 }, (_, i) => g(x[0] + ((x[1] - x[0]) * i) / 120)).filter(Number.isFinite);
  const lo = Math.min(...ys, 0), hi = Math.max(...ys, 0), pad = (hi - lo) * 0.1 || 1;
  const X = (v: number) => ((v - x[0]) / (x[1] - x[0])) * w, Y = (v: number) => h - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * h;
  const d = Array.from({ length: 121 }, (_, i) => { const v = x[0] + ((x[1] - x[0]) * i) / 120; return `${i ? "L" : "M"}${X(v).toFixed(1)} ${Y(g(v)).toFixed(1)}`; }).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="ax-svg" aria-hidden>
      <line x1={0} y1={Y(0)} x2={w} y2={Y(0)} className="ax-svg-axis" />
      {x[0] < 0 && x[1] > 0 && <line x1={X(0)} y1={0} x2={X(0)} y2={h} className="ax-svg-axis" />}
      {marks?.map((m) => <line key={m} x1={X(m)} y1={0} x2={X(m)} y2={h} className="ax-svg-dash ax-svg-dash--c" />)}
      <path d={d} className="ax-svg-curve" style={hl ? { stroke: "var(--biology)" } : undefined} />
    </svg>
  );
}

export default function GradientSketch() {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const c = CURVES[i % CURVES.length];
  const { f, roots, options } = useMemo(() => {
    const n = parse(c.fn), d = derivative(n, "x");
    const cf = compile(n.toString()), cd = compile(d.toString());
    const f = (x: number) => Number(cf.evaluate({ x })), df = (x: number) => Number(cd.evaluate({ x }));
    const rs: number[] = [];
    for (let k = 0; k < 400; k++) { const a = c.x[0] + ((c.x[1] - c.x[0]) * k) / 400, b = a + (c.x[1] - c.x[0]) / 400; if (df(a) * df(b) < 0 || df(a) === 0) rs.push(a); }
    const opts = [
      { g: df, right: true, why: "" },
      { g: (x: number) => -df(x), right: false, why: "This is upside down: it's positive where the curve goes down." },
      { g: (x: number) => f(x) - f(c.x[0]), right: false, why: "This is just the curve itself moved: its roots aren't at the turning points." },
    ];
    return { f, df, roots: rs, options: shuffle(opts, i + 7) };
  }, [c, i]);
  return (
    <div className="ax-lab">
      <p className="ax-card-t" style={{ fontSize: 15 }}>y = {c.fn.replace(/\*/g, "").replace(/\^2/g, "²").replace(/\^3/g, "³").replace(/\^4/g, "⁴").replace(/ - /g, " − ")}</p>
      <div className="ax-gs-top"><Mini g={f} x={c.x} w={520} h={150} marks={pick != null ? roots : undefined} /></div>
      <p className="ax-note" style={{ margin: 0 }}>Which is the gradient function, dy/dx?</p>
      <div className="ax-gs-opts">
        {options.map((o, k) => (
          <button key={k} type="button" className="ax-gs-opt" disabled={pick != null} data-state={pick == null ? undefined : o.right ? "right" : pick === k ? "wrong" : undefined} onClick={() => setPick(k)}>
            <Mini g={o.g} x={c.x} w={170} h={110} marks={pick != null && o.right ? roots : undefined} hl={pick != null && o.right} />
          </button>
        ))}
      </div>
      {pick != null && (
        <div className="ax-lab-read">
          <span data-now><b>{options[pick].right ? "Right." : "Not that one."}</b> {options[pick].right ? "" : options[pick].why} The dashed lines mark the turning points of the curve: the gradient function crosses zero exactly there, and is positive where the curve rises.</span>
        </div>
      )}
      <div className="ax-lab-row">{pick != null && <button type="button" className="ax-btn ax-btn--ink" onClick={() => { setI(i + 1); setPick(null); }}>Another curve</button>}</div>
    </div>
  );
}
