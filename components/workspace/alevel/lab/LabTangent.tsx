"use client";

/**
 * Gradient and tangent. A curve, a point you drag along it, the tangent there
 * and its gradient; a chord from x to x + h whose gradient closes in on the
 * tangent's as h shrinks (differentiation from first principles); the
 * gradient function drawn underneath on request. Then a test: the gradient
 * at a point, checked exactly.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { derivative, parse } from "mathjs";
import { check } from "@/lib/alevel/check";

const PRESETS = [
  { f: "x^2", label: "x²" },
  { f: "x^3 - 3x", label: "x³ − 3x" },
  { f: "x^3 - 6x^2 + 9x", label: "x³ − 6x² + 9x" },
  { f: "4/x", label: "4/x" },
  { f: "sqrt(x)", label: "√x" },
];

function fns(src: string) {
  try {
    const node = parse(src.replace(/(\d)\s*x/g, "$1*x"));
    const f = node.compile(), d = derivative(node, "x").compile(), d2 = derivative(derivative(node, "x"), "x").compile();
    return { f: (x: number) => f.evaluate({ x }) as number, d: (x: number) => d.evaluate({ x }) as number, d2: (x: number) => d2.evaluate({ x }) as number, tex: derivative(node, "x").toString() };
  } catch { return null; }
}
const fmt = (n: number) => (Number.isFinite(n) ? (Math.abs(n) < 1e-9 ? "0" : Number(n.toFixed(3)).toString()) : "undefined");

export default function LabTangent({ onResult }: { onResult: (r: { objective: string; correct: boolean }[]) => void }) {
  const [src, setSrc] = useState(PRESETS[1].f);
  const [typed, setTyped] = useState(PRESETS[1].f);
  const [x0, setX0] = useState(1.5);
  const [h, setH] = useState(1);
  const [showD, setShowD] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const F = useMemo(() => fns(src), [src]);
  const view = { x0: -4, x1: 5, y0: -6, y1: 8 };

  useEffect(() => {
    const c = canvas.current;
    if (!c || !F) return;
    const dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (x: number) => ((x - view.x0) / (view.x1 - view.x0)) * W, Y = (y: number) => H - ((y - view.y0) / (view.y1 - view.y0)) * H;
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    g.clearRect(0, 0, W, H);
    g.strokeStyle = dark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)"; g.lineWidth = 1;
    for (let x = Math.ceil(view.x0); x <= view.x1; x++) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), H); g.stroke(); }
    for (let y = Math.ceil(view.y0); y <= view.y1; y++) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(W, Y(y)); g.stroke(); }
    g.strokeStyle = dark ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.35)";
    g.beginPath(); g.moveTo(X(0), 0); g.lineTo(X(0), H); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.stroke();
    const curve = (fn: (x: number) => number, color: string, width: number, dash: number[] = []) => {
      g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
      let pen = false;
      for (let i = 0; i <= W; i++) {
        const x = view.x0 + (i / W) * (view.x1 - view.x0), y = fn(x);
        if (!Number.isFinite(y) || Math.abs(y) > 1e3) { pen = false; continue; }
        if (!pen) { g.moveTo(i, Y(y)); pen = true; } else g.lineTo(i, Y(y));
      }
      g.stroke(); g.setLineDash([]);
    };
    if (showD) curve(F.d, "#d9a441", 2, [6, 5]);
    curve(F.f, "#3a6db5", 2.6);
    const y0 = F.f(x0), m = F.d(x0);
    if (Number.isFinite(y0) && Number.isFinite(m)) {
      curve((x) => m * (x - x0) + y0, "#c4553a", 1.8);
      const y1 = F.f(x0 + h);
      if (Number.isFinite(y1)) {
        g.strokeStyle = "#3e8e68"; g.lineWidth = 1.6; g.setLineDash([4, 4]); g.beginPath();
        const k = (y1 - y0) / h;
        g.moveTo(X(view.x0), Y(y0 + k * (view.x0 - x0))); g.lineTo(X(view.x1), Y(y0 + k * (view.x1 - x0))); g.stroke(); g.setLineDash([]);
        g.fillStyle = "#3e8e68"; g.beginPath(); g.arc(X(x0 + h), Y(y1), 4.5, 0, 7); g.fill();
      }
      g.fillStyle = "#c4553a"; g.beginPath(); g.arc(X(x0), Y(y0), 6, 0, 7); g.fill();
    }
  }, [F, x0, h, showD]); // eslint-disable-line react-hooks/exhaustive-deps

  function drag(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.buttons !== 1 && e.type !== "pointerdown") return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = view.x0 + ((e.clientX - r.left) / r.width) * (view.x1 - view.x0);
    setX0(Math.round(x * 20) / 20);
  }

  const y0 = F ? F.f(x0) : NaN, m = F ? F.d(x0) : NaN, chord = F ? (F.f(x0 + h) - y0) / h : NaN;
  return (
    <div className="ax-lab">
      <div className="ax-lab-row">
        {PRESETS.map((p) => <button key={p.f} type="button" className="ax-chip" data-s={src === p.f ? "taught" : undefined} onClick={() => { setSrc(p.f); setTyped(p.f); }}>{p.label}</button>)}
        <input className="ax-input" style={{ maxWidth: 200, height: 32 }} value={typed} onChange={(e) => { setTyped(e.target.value); if (fns(e.target.value)) setSrc(e.target.value); }} aria-label="Your own curve, y =" placeholder="y = your own" />
      </div>
      <canvas ref={canvas} className="ax-lab-canvas" onPointerDown={drag} onPointerMove={drag} aria-label="Graph: drag to move the point" />
      <div className="ax-lab-read">
        <span>Point <b>({fmt(x0)}, {fmt(y0)})</b></span>
        <span style={{ color: "#c4553a" }}>Tangent gradient <b>{fmt(m)}</b>{F ? <> (dy/dx = {F.tex})</> : null}</span>
        <span style={{ color: "#3e8e68" }}>Chord gradient with h = {fmt(h)}: <b>{fmt(chord)}</b></span>
        {Number.isFinite(m) && <span>Tangent: <b>y = {fmt(m)}x {m * -x0 + y0 >= 0 ? "+" : "−"} {fmt(Math.abs(m * -x0 + y0))}</b></span>}
        {F && Math.abs(m) < 0.03 && <span><b>Stationary point</b> here: {F.d2(x0) > 0 ? "a minimum" : F.d2(x0) < 0 ? "a maximum" : "check either side"} (second derivative {fmt(F.d2(x0))}).</span>}
      </div>
      <label className="ax-field">h, for the chord: {fmt(h)}
        <input type="range" min={0.01} max={2} step={0.01} value={h} onChange={(e) => setH(Number(e.target.value))} />
      </label>
      <label className="ax-check"><input type="checkbox" checked={showD} onChange={(e) => setShowD(e.target.checked)} /> Show the gradient function (dashed)</label>
      <p className="ax-note">As h shrinks, the chord&apos;s gradient (f(x + h) − f(x)) / h closes in on the tangent&apos;s: that limit is the derivative.</p>
      <TangentTest onResult={onResult} />
    </div>
  );
}

/** A polynomial written the way it's printed: "2x³ − x² + 3x", no "+ 0x" or "1x". */
function poly(terms: [number, number][]): string {
  const sup: Record<number, string> = { 0: "", 1: "", 2: "²", 3: "³" };
  let out = "";
  for (const [k, p] of terms) {
    if (!k) continue;
    const sign = k < 0 ? " − " : out ? " + " : "";
    const a = Math.abs(k);
    out += `${out || k > 0 ? sign : "−"}${a === 1 && p > 0 ? "" : a}${p > 0 ? "x" : ""}${sup[p]}`;
  }
  return out || "0";
}

function TangentTest({ onResult }: { onResult: (r: { objective: string; correct: boolean }[]) => void }) {
  const make = () => {
    const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
    const a = pick([1, 2, -1, 3]), b = pick([-3, -2, -1, 0, 1, 2, 3]), c = pick([-4, -2, 0, 1, 3, 5]), at = pick([-2, -1, 1, 2, 3]);
    return { f: poly([[a, 3], [b, 2], [c, 1]]), d: poly([[3 * a, 2], [2 * b, 1], [c, 0]]), at, m: 3 * a * at * at + 2 * b * at + c };
  };
  const [q, setQ] = useState<ReturnType<typeof make> | null>(null);
  useEffect(() => { setQ(make()); }, []); // random, so made in the browser only
  const [ans, setAns] = useState("");
  const [res, setRes] = useState<string | null>(null);
  function mark() {
    if (!q) return;
    const v = check(ans, { kind: "number", value: q.m });
    if (v.result === "unreadable") { setRes(v.note ?? "Type a number."); return; }
    const ok = v.result === "correct";
    setRes(ok ? "Right." : `Not quite. dy/dx = ${q.d}, so at x = ${q.at} the gradient is ${q.m}.`);
    onResult([{ objective: "9MA0/diff-powers", correct: ok }, { objective: "9MA0/diff-tangents", correct: ok }]);
  }
  const done = !!res && !res.startsWith("Type") && !res.startsWith("That");
  if (!q) return null;
  return (
    <section className="ax-card" style={{ marginTop: 18 }}>
      <p className="ax-card-t">Test yourself</p>
      <p className="ax-card-m">Find the gradient of y = {q.f} at the point where x = {q.at}.</p>
      <div className="ax-row">
        <input className="ax-input" style={{ maxWidth: 140, background: "var(--ax-bg)" }} value={ans} onChange={(e) => setAns(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !done && mark()} aria-label="Gradient" />
        {!done ? <button type="button" className="ax-btn ax-btn--ink" onClick={mark}>Check</button>
          : <button type="button" className="ax-quiet" onClick={() => { setQ(make()); setAns(""); setRes(null); }}>Another</button>}
      </div>
      {res && <p className="ax-note">{res}</p>}
    </section>
  );
}
