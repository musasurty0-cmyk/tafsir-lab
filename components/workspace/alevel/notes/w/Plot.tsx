"use client";

/**
 * A graph for calculus. The function comes from the note (mathjs syntax);
 * its derivative is worked out symbolically. Options: a tangent (and normal)
 * at a point you move, the gradient function drawn over it, stationary
 * points marked, and the area under the curve between limits you drag,
 * with the definite integral.
 */

import { useId, useMemo, useState } from "react";
import { compile, derivative, parse, rationalize, simplify, type MathNode } from "mathjs";

type Props = {
  fn?: string; x?: [number, number]; y?: [number, number]; tangent?: boolean; normal?: boolean; derivative?: boolean; stationary?: boolean; area?: [number, number]; at?: number;
  /** Sliders: name → [min, max, step, start]. */ params?: Record<string, [number, number, number, number]>;
  /** A faint curve to compare with (transformations). */ base?: string;
  /** More curves to draw (a line to intersect, the other half of a circle). */ fns?: string[];
  /** Equal scales on both axes (circles). */ equal?: boolean;
  /** What to call it, with {param} replaced by its value: "(x − {a})² + (y − {b})² = {r}²". */ label?: string;
};
/** "3 * x ^ 2 - 6 * x - 9" → "3x² − 6x − 9" */
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
export const pretty = (s: string) => s.replace(/\s+/g, "").replace(/\^(?:\((-?\d+)\)|(-?\d+))/g, (_, d1: string | undefined, d2: string | undefined) => [...(d1 ?? d2 ?? "")].map((c) => SUP[c]).join("")).replace(/(\d)\*(?=[a-z(])/g, "$1").replace(/\*/g, "·").replace(/(?<=[\w)²³⁴⁵⁶⁷⁸⁹¹⁰])([+-])/g, " $1 ").replace(/-/g, "−");
const fmt = (v: number, dp = 2) => { const s = Math.abs(v) < 1e-9 ? "0" : Number(v.toFixed(dp)).toString(); return s.replace("-", "−"); };

export default function Plot({ props }: { props: Record<string, unknown> }) {
  const p = props as Props;
  /* A clip id that's a valid URL fragment (the formula itself has *, ^, spaces). */
  const clip = `pc-${useId().replace(/[^\w-]/g, "")}`;
  const [x0, x1] = p.x ?? [-4, 4];
  /* Equal scales: fit the y-range to the drawing's shape, centred on the one asked for. */
  const [y0, y1] = (() => { const [a0, a1] = p.y ?? [-5, 5]; if (!p.equal) return [a0, a1]; const h = ((x1 - x0) * (340 - 45)) / (560 - 60), m = (a0 + a1) / 2; return [m - h / 2, m + h / 2]; })();
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(Object.entries(p.params ?? {}).map(([k, v]) => [k, v[3]])));
  const { f, df, ddf, label, extra, base, shown } = useMemo(() => {
    const scope = (x: number) => ({ x, ...vals });
    const num = (c: { evaluate: (s: object) => unknown }) => (x: number) => { try { const v = c.evaluate(scope(x)); return typeof v === "number" ? v : NaN; } catch { return NaN; } };
    const node = parse(p.fn ?? "x^2"), d = derivative(node, "x"), dd = derivative(d, "x");
    /* With parameters, show the function with their current values put in. */
    const sub = (n: MathNode) => n.transform((t: MathNode) => (t.type === "SymbolNode" && (t as unknown as { name: string }).name in vals ? parse(String(vals[(t as unknown as { name: string }).name])) : t));
    const tidy = (n: MathNode) => { try { return rationalize(sub(n)).toString(); } catch { try { return simplify(sub(n)).toString(); } catch { return sub(n).toString(); } } };
    return {
      f: num(compile(node.toString())), df: num(compile(d.toString())), ddf: num(compile(dd.toString())),
      label: pretty(tidy(d)), shown: pretty(p.params ? tidy(node) : node.toString()),
      extra: (p.fns ?? []).map((s) => num(compile(s))),
      base: p.base ? num(compile(p.base)) : null,
    };
  }, [p.fn, p.fns, p.base, p.params, vals]);
  const [a, setA] = useState(p.at ?? (x0 + x1) / 2 + 0.5);
  const [showD, setShowD] = useState(false);
  const [lim, setLim] = useState<[number, number]>(p.area ?? [0, 1]);

  const W = 560, H = 340, pad = 30;
  const X = (x: number) => pad + ((x - x0) / (x1 - x0)) * (W - 2 * pad), Y = (y: number) => H - pad - ((y - y0) / (y1 - y0)) * (H - 2 * pad);
  const path = (g: (x: number) => number) => {
    let d = "", pen = false;
    for (let i = 0; i <= 400; i++) {
      const x = x0 + ((x1 - x0) * i) / 400, y = g(x);
      if (!Number.isFinite(y) || y < y0 - (y1 - y0) || y > y1 + (y1 - y0)) { pen = false; continue; }
      d += `${pen ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)} `; pen = true;
    }
    return d;
  };
  const stationary = useMemo(() => {
    if (!p.stationary) return [];
    const out: number[] = [];
    for (let i = 0; i < 800; i++) {
      const u = x0 + ((x1 - x0) * i) / 800, v = u + (x1 - x0) / 800;
      if (df(u) === 0) out.push(u); else if (df(u) * df(v) < 0) { let lo = u, hi = v; for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (df(lo) * df(m) <= 0) hi = m; else lo = m; } out.push((lo + hi) / 2); }
    }
    return out;
  }, [p.stationary, df, x0, x1]);
  const integral = useMemo(() => {
    if (!p.area) return 0;
    const [l, r] = lim, n = 400, h = (r - l) / n;
    let s = f(l) + f(r);
    for (let i = 1; i < n; i++) s += f(l + i * h) * (i % 2 ? 4 : 2);
    return (s * h) / 3;
  }, [p.area, lim, f]);

  const y = f(a), m = df(a);
  const span = (x1 - x0) * 0.35;
  const tan = (x: number) => y + m * (x - a), nor = (x: number) => y - (x - a) / (m || 1e-9);
  const shade = p.area ? (() => {
    const [l, r] = lim[0] <= lim[1] ? lim : [lim[1], lim[0]];
    let d = `M${X(l)} ${Y(0)}`;
    for (let i = 0; i <= 120; i++) { const x = l + ((r - l) * i) / 120; d += ` L${X(x).toFixed(1)} ${Y(Math.max(y0, Math.min(y1, f(x)))).toFixed(1)}`; }
    return d + ` L${X(r)} ${Y(0)} Z`;
  })() : "";
  const ticks = (lo: number, hi: number) => { const step = (hi - lo) > 12 ? 5 : (hi - lo) > 6 ? 2 : 1; const t: number[] = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) if (v !== 0) t.push(v); return t; };

  return (
    <div className="ax-lab">
      <svg viewBox={`0 0 ${W} ${H}`} className="ax-svg" role="img" aria-label={`Graph of y = ${p.fn}`}>
        <defs><clipPath id={clip}><rect x={pad} y={pad / 2} width={W - 2 * pad} height={H - pad * 1.5} /></clipPath></defs>
        {ticks(x0, x1).map((v) => <line key={`gx${v}`} x1={X(v)} y1={pad / 2} x2={X(v)} y2={H - pad} className="ax-grid" />)}
        {ticks(y0, y1).map((v) => <line key={`gy${v}`} x1={pad} y1={Y(v)} x2={W - pad} y2={Y(v)} className="ax-grid" />)}
        <line x1={pad} y1={Y(0)} x2={W - pad} y2={Y(0)} className="ax-svg-axis" />
        <line x1={X(0)} y1={pad / 2} x2={X(0)} y2={H - pad} className="ax-svg-axis" />
        {ticks(x0, x1).map((v) => <text key={`tx${v}`} x={X(v)} y={Math.min(H - 10, Y(0) + 15)} className="ax-svg-label" textAnchor="middle">{fmt(v, 1)}</text>)}
        {ticks(y0, y1).map((v) => <text key={`ty${v}`} x={X(0) - 6} y={Y(v) + 4} className="ax-svg-label" textAnchor="end">{fmt(v, 1)}</text>)}
        <g clipPath={`url(#${clip})`}>
          {p.area && <path d={shade} className="ax-svg-shade" />}
          {base && <path d={path(base)} className="ax-svg-curve ax-svg-curve--ghost" />}
          {extra.map((g, k) => <path key={k} d={path(g)} className={p.fn?.includes("sqrt") ? "ax-svg-curve" : "ax-svg-curve ax-svg-curve--alt"} />)}
          {showD && <path d={path(df)} className="ax-svg-curve ax-svg-curve--2" />}
          <path d={path(f)} className="ax-svg-curve" />
          {p.tangent && Number.isFinite(y) && <line x1={X(a - span)} y1={Y(tan(a - span))} x2={X(a + span)} y2={Y(tan(a + span))} className="ax-svg-arrow ax-svg-arrow--c" />}
          {p.normal && Number.isFinite(y) && <line x1={X(a - span / 2)} y1={Y(nor(a - span / 2))} x2={X(a + span / 2)} y2={Y(nor(a + span / 2))} className="ax-svg-arrow ax-svg-arrow--2" />}
        </g>
        {p.tangent && Number.isFinite(y) && <circle cx={X(a)} cy={Y(y)} r={6} fill="var(--c)" />}
        {stationary.map((s) => <g key={s}><circle cx={X(s)} cy={Y(f(s))} r={5} className="ax-stat" /><text x={X(s)} y={Y(f(s)) + (ddf(s) > 0 ? 22 : -12)} textAnchor="middle" className="ax-svg-text ax-svg-text--sm">({fmt(s)}, {fmt(f(s))}) {ddf(s) > 0 ? "min" : ddf(s) < 0 ? "max" : ""}</text></g>)}
        {p.area && [0, 1].map((k) => <line key={k} x1={X(lim[k])} y1={pad / 2} x2={X(lim[k])} y2={H - pad} className="ax-svg-dash ax-svg-dash--c" />)}
      </svg>
      <div className="ax-lab-read">
        <span>{p.label ? <b>{p.label.replace(/\{(\w+)\}/g, (_, k: string) => fmt(vals[k] ?? 0))}</b> : <>y = <b>{shown}</b></>}{(p.tangent || p.derivative) && <> · dy/dx = <b>{label}</b></>}</span>
        {p.tangent && <span>At x = {fmt(a)}: y = {fmt(y)}, gradient of the tangent = <b>{fmt(m)}</b>{p.normal ? <>, so the normal&apos;s gradient = <b>{m === 0 ? "undefined (vertical)" : fmt(-1 / m)}</b></> : ""}{Math.abs(m) < 0.05 ? ". Stationary here." : m > 0 ? ": increasing." : ": decreasing."}</span>}
        {p.area && <span>∫ from {fmt(lim[0])} to {fmt(lim[1])} = <b>{fmt(integral, 3)}</b>{integral < -1e-6 ? " (negative: the curve is below the axis there)" : ""}</span>}
      </div>
      {p.tangent && <label className="ax-field">Point: x = {fmt(a)}<input type="range" min={x0} max={x1} step={(x1 - x0) / 200} value={a} onChange={(e) => setA(Number(e.target.value))} /></label>}
      {p.area && (
        <div className="ax-sliders">
          <label className="ax-field">Lower limit: {fmt(lim[0])}<input type="range" min={x0} max={x1} step={(x1 - x0) / 100} value={lim[0]} onChange={(e) => setLim([Number(e.target.value), lim[1]])} /></label>
          <label className="ax-field">Upper limit: {fmt(lim[1])}<input type="range" min={x0} max={x1} step={(x1 - x0) / 100} value={lim[1]} onChange={(e) => setLim([lim[0], Number(e.target.value)])} /></label>
        </div>
      )}
      {p.params && (
        <div className="ax-sliders">
          {Object.entries(p.params).map(([k, [lo, hi, st]]) => (
            <label key={k} className="ax-field">{k} = {fmt(vals[k], 2)}<input type="range" min={lo} max={hi} step={st} value={vals[k]} onChange={(e) => setVals({ ...vals, [k]: Number(e.target.value) })} /></label>
          ))}
        </div>
      )}
      {p.derivative && <div className="ax-lab-row"><button type="button" className="ax-quiet" aria-pressed={showD} onClick={() => setShowD(!showD)}>{showD ? "Hide the gradient function" : "Show the gradient function, dy/dx"}</button></div>}
    </div>
  );
}
