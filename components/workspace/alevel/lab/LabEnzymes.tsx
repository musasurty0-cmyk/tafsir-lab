"use client";

/**
 * Enzymes and temperature. Set the water bath, measure the initial rate
 * (each measurement has a little experimental scatter), build up the curve,
 * find the optimum, and work out Q10 from your own results:
 * Q10 = rate at (T + 10) °C ÷ rate at T °C.
 */

import { useEffect, useRef, useState } from "react";
import { enzymeRate } from "@/lib/alevel/lab";
import { check } from "@/lib/alevel/check";

type Point = { t: number; rate: number };

export default function LabEnzymes({ onResult }: { onResult: (r: { objective: string; correct: boolean }[]) => void }) {
  const [t, setT] = useState(25);
  const [pts, setPts] = useState<Point[]>([]);
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  function measure() {
    const noise = 1 + (Math.random() - 0.5) * 0.06;
    const rate = Math.round(enzymeRate(t) * noise * 100) / 100;
    setPts([...pts.filter((p) => p.t !== t), { t, rate }].sort((a, b) => a.t - b.t));
  }

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const X = (x: number) => 36 + (x / 80) * (W - 50), Y = (y: number) => H - 42 - (y / 45) * (H - 58);
    g.strokeStyle = "rgba(128,128,128,0.35)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(80), Y(0)); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(45)); g.stroke();
    g.fillStyle = "rgba(128,128,128,0.9)"; g.font = "11px Inter, sans-serif"; g.textAlign = "center";
    for (let x = 0; x <= 80; x += 10) g.fillText(String(x), X(x), H - 26);
    g.save(); g.translate(12, H / 2); g.rotate(-Math.PI / 2); g.fillText("Initial rate", 0, 0); g.restore();
    g.fillText("Temperature / °C", W / 2, H - 6);
    if (pts.length > 1) {
      g.strokeStyle = "#3e8e68"; g.lineWidth = 2; g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(X(p.t), Y(p.rate)) : g.moveTo(X(p.t), Y(p.rate))));
      g.stroke();
    }
    g.fillStyle = "#3e8e68";
    for (const p of pts) { g.beginPath(); g.arc(X(p.t), Y(p.rate), 4.5, 0, 7); g.fill(); }
  }, [pts]);

  const at20 = pts.find((p) => p.t === 20), at30 = pts.find((p) => p.t === 30);
  function markQ10() {
    if (!at20 || !at30) return;
    const q10 = at30.rate / at20.rate;
    const v = check(answer, { kind: "number", value: q10, sf: 2 });
    if (v.result === "unreadable") { setVerdict(v.note ?? "Type a number."); return; }
    const ok = v.result === "correct";
    setVerdict(ok ? `Right: Q10 = ${at30.rate} ÷ ${at20.rate} = ${q10.toFixed(2)}. Close to 2: the rate roughly doubles for each 10 °C rise.` : `Not quite: Q10 = rate at 30 °C ÷ rate at 20 °C = ${at30.rate} ÷ ${at20.rate} = ${q10.toFixed(2)}.`);
    onResult([{ objective: "9BN0/5.16", correct: ok }]);
  }
  const best = pts.length >= 4 ? pts.reduce((a, b) => (b.rate > a.rate ? b : a)) : null;

  return (
    <div className="ax-lab">
      <p className="ax-card-m" style={{ marginTop: 0 }}>An enzyme and its substrate, at the same concentrations each time, in a water bath. The initial rate is measured at each temperature.</p>
      <div className="ax-row">
        <label className="ax-field" style={{ flex: 1, minWidth: 220 }}>Water bath: {t} °C
          <input type="range" min={0} max={80} step={5} value={t} onChange={(e) => setT(Number(e.target.value))} />
        </label>
        <button type="button" className="ax-btn ax-btn--ink" onClick={measure}>Measure the initial rate</button>
      </div>
      <canvas ref={canvas} className="ax-lab-canvas" style={{ height: 280 }} aria-label="Initial rate against temperature" />
      {pts.length > 0 && (
        <table className="ax-table">
          <thead><tr><th>Temperature / °C</th>{pts.map((p) => <th key={p.t}>{p.t}</th>)}</tr></thead>
          <tbody><tr><td>Initial rate</td>{pts.map((p) => <td key={p.t}>{p.rate.toFixed(2)}</td>)}</tr></tbody>
        </table>
      )}
      {best && <p className="ax-note">Highest rate measured so far: {best.t} °C. Below it, more kinetic energy means more successful collisions and more enzyme–substrate complexes; above it, the active site changes shape as bonds holding the tertiary structure break, so fewer substrates fit.</p>}
      <section className="ax-card">
        <p className="ax-card-t">Work out Q10</p>
        {at20 && at30 ? (
          <>
            <p className="ax-card-m">From your results, calculate Q10 between 20 °C and 30 °C, to 2 significant figures.</p>
            <div className="ax-row">
              <input className="ax-input" style={{ maxWidth: 140, background: "var(--ax-bg)" }} value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Q10" />
              <button type="button" className="ax-btn ax-btn--ink" onClick={markQ10}>Check</button>
            </div>
            {verdict && <p className="ax-note">{verdict}</p>}
          </>
        ) : <p className="ax-card-m">Measure the rate at 20 °C and at 30 °C first.</p>}
      </section>
      <p className="ax-note">A model of the curve for understanding the practical, not real data. It doesn&apos;t count towards the practical endorsement.</p>
    </div>
  );
}
