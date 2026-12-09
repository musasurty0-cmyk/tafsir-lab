"use client";

/**
 * Dynamic equilibrium: A + B ⇌ C, exothermic forwards, run by its rate laws
 * (lib/alevel/lab.ts). Both reactions keep going; at equilibrium their rates
 * are equal and the concentrations stop changing. Change something and the
 * system finds a new equilibrium by itself: nothing here is scripted.
 */

import { useEffect, useRef, useState } from "react";
import { rateConstants, stepEq, type EqState } from "@/lib/alevel/lab";

const START: EqState = { A: 1, B: 1, C: 0, T: 400, catalyst: false };
type Change = { id: string; label: string; apply: (s: EqState) => EqState; shift: "right" | "left" | "none"; kc: "up" | "down" | "same" };
const CHANGES: Change[] = [
  { id: "addA", label: "Add more A", apply: (s) => ({ ...s, A: s.A + 0.5 }), shift: "right", kc: "same" },
  { id: "removeC", label: "Remove some C", apply: (s) => ({ ...s, C: s.C * 0.5 }), shift: "right", kc: "same" },
  { id: "addC", label: "Add more C", apply: (s) => ({ ...s, C: s.C + 0.5 }), shift: "left", kc: "same" },
  { id: "squeeze", label: "Double the pressure (halve the volume)", apply: (s) => ({ ...s, A: s.A * 2, B: s.B * 2, C: s.C * 2 }), shift: "right", kc: "same" },
  { id: "expand", label: "Halve the pressure", apply: (s) => ({ ...s, A: s.A / 2, B: s.B / 2, C: s.C / 2 }), shift: "left", kc: "same" },
  { id: "heat", label: "Raise the temperature by 50 K", apply: (s) => ({ ...s, T: Math.min(450, s.T + 50) }), shift: "left", kc: "down" },
  { id: "cool", label: "Lower the temperature by 50 K", apply: (s) => ({ ...s, T: Math.max(350, s.T - 50) }), shift: "right", kc: "up" },
  { id: "catalyst", label: "Add a catalyst", apply: (s) => ({ ...s, catalyst: true }), shift: "none", kc: "same" },
];
const COLORS = { A: "#3a6db5", B: "#5aa9c9", C: "#c4553a" };

export default function LabEquilibrium({ onResult }: { onResult: (r: { objective: string; correct: boolean }[]) => void }) {
  const [s, setS] = useState<EqState>(START);
  const [rates, setRates] = useState({ rf: 0, rr: 0 });
  const hist = useRef<{ A: number; B: number; C: number }[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(s);
  live.current = s;

  /* Run the reaction: a few small steps per frame, the time step set by how fast it is going. */
  useEffect(() => {
    const id = window.setInterval(() => {
      let cur = live.current;
      const { kf, kr } = rateConstants(cur.T, cur.catalyst);
      const dt = 0.02 / (kf * (cur.A + cur.B + 0.1) + kr + 1e-12);
      let r = { rf: 0, rr: 0 };
      for (let i = 0; i < 6; i++) { const n = stepEq(cur, dt); r = { rf: n.rf, rr: n.rr }; cur = { A: n.A, B: n.B, C: n.C, T: n.T, catalyst: n.catalyst }; }
      hist.current.push({ A: cur.A, B: cur.B, C: cur.C });
      if (hist.current.length > 300) hist.current.shift();
      setRates(r); setS(cur);
    }, 50);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const h = hist.current, top = Math.max(2, ...h.flatMap((p) => [p.A, p.B, p.C])) * 1.1;
    g.strokeStyle = "rgba(128,128,128,0.25)"; g.lineWidth = 1;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(0, (H * k) / 4); g.lineTo(W, (H * k) / 4); g.stroke(); }
    (["A", "B", "C"] as const).forEach((key) => {
      g.strokeStyle = COLORS[key]; g.lineWidth = 2.4; g.beginPath();
      h.forEach((p, i) => { const x = (i / 299) * W, y = H - (p[key] / top) * H; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    });
  }, [s]);

  const { Kc } = rateConstants(s.T, s.catalyst);
  const Qc = s.C / Math.max(1e-9, s.A * s.B);
  const atEq = Math.abs(rates.rf - rates.rr) <= 0.02 * Math.max(rates.rf, rates.rr, 1e-9);
  const max = Math.max(rates.rf, rates.rr, 1e-9);
  return (
    <div className="ax-lab">
      <p className="ax-card-m" style={{ marginTop: 0 }}>A(g) + B(g) ⇌ C(g), ΔH = −40 kJ mol⁻¹ for the forward reaction. Concentrations in mol dm⁻³.</p>
      <canvas ref={canvas} className="ax-lab-canvas" style={{ height: 260 }} aria-label="Concentrations of A, B and C against time" />
      <div className="ax-lab-read">
        <span><b style={{ color: COLORS.A }}>[A] {s.A.toFixed(3)}</b> · <b style={{ color: COLORS.B }}>[B] {s.B.toFixed(3)}</b> · <b style={{ color: COLORS.C }}>[C] {s.C.toFixed(3)}</b> · T = {s.T} K{s.catalyst ? " · catalyst" : ""}</span>
        <span>Kc = [C] / ([A][B]) at equilibrium: <b>{Kc.toFixed(2)}</b> at this temperature · now [C]/([A][B]) = <b>{Qc.toFixed(2)}</b></span>
        <span><b>{atEq ? "At equilibrium" : Qc < Kc ? "Moving right" : "Moving left"}</b>: {atEq ? "both reactions still happen, at the same rate, so nothing changes overall." : "the faster reaction wins until the rates are equal again."}</span>
      </div>
      <div className="ax-rates" aria-label="Rates of the forward and reverse reactions">
        <span>Forward</span><i style={{ width: `${(rates.rf / max) * 100}%`, background: COLORS.C }} />
        <span>Reverse</span><i style={{ width: `${(rates.rr / max) * 100}%`, background: COLORS.A }} />
      </div>
      <div className="ax-lab-row">
        {CHANGES.filter((c) => c.id !== "catalyst" || !s.catalyst).map((c) => <button key={c.id} type="button" className="ax-quiet" onClick={() => setS(c.apply(s))}>{c.label}</button>)}
        <button type="button" className="ax-quiet" onClick={() => { hist.current = []; setS(START); }}>Start again</button>
      </div>
      <p className="ax-note">A catalyst speeds both reactions equally: equilibrium comes sooner, in the same place. Only a change of temperature changes Kc.</p>
      <EqTest onResult={onResult} />
    </div>
  );
}

function EqTest({ onResult }: { onResult: (r: { objective: string; correct: boolean }[]) => void }) {
  const [q, setQ] = useState<Change | null>(null);
  const [shift, setShift] = useState<string | null>(null);
  const [kc, setKc] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const next = () => { setQ(CHANGES[Math.floor(Math.random() * CHANGES.length)]); setShift(null); setKc(null); setDone(false); };
  function mark() {
    if (!q || !shift || !kc) return;
    setDone(true);
    const r = [{ objective: "H432/3.2.3b", correct: shift === q.shift }, { objective: "H432/3.2.3f", correct: kc === q.kc }];
    if (q.id === "catalyst") r.push({ objective: "H432/3.2.3c", correct: shift === "none" });
    onResult(r);
  }
  if (!q) return <section className="ax-card" style={{ marginTop: 6 }}><p className="ax-card-t">Test yourself</p><p className="ax-card-m">A change to this equilibrium: which way does it shift, and what happens to Kc?</p><div className="ax-row"><button type="button" className="ax-btn ax-btn--ink" onClick={next}>Start</button></div></section>;
  return (
    <section className="ax-card" style={{ marginTop: 6 }}>
      <p className="ax-card-t">{q.label}. Which way does the position of equilibrium move?</p>
      <div className="ax-choices ax-choices--sm" role="radiogroup" style={{ marginTop: 10 }}>
        {[["right", "To the right"], ["left", "To the left"], ["none", "It doesn't move"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={shift === v} className="ax-choice" disabled={done} data-right={done && q.shift === v || undefined} onClick={() => setShift(v)}>{l}</button>)}
      </div>
      <p className="ax-card-t" style={{ marginTop: 14 }}>And Kc?</p>
      <div className="ax-choices ax-choices--sm" role="radiogroup" style={{ marginTop: 10 }}>
        {[["up", "Increases"], ["down", "Decreases"], ["same", "Stays the same"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={kc === v} className="ax-choice" disabled={done} data-right={done && q.kc === v || undefined} onClick={() => setKc(v)}>{l}</button>)}
      </div>
      <div className="ax-row">
        {!done ? <button type="button" className="ax-btn ax-btn--ink" disabled={!shift || !kc} onClick={mark}>Check</button>
          : <><span className="ax-note" style={{ margin: 0 }}>{shift === q.shift && kc === q.kc ? "Both right." : "The right answers are marked in green. Try it on the model above."}</span><button type="button" className="ax-quiet" onClick={next}>Another</button></>}
      </div>
    </section>
  );
}
