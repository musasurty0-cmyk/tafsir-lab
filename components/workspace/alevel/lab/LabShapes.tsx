"use client";

/**
 * Shapes of molecules and polarity. Each molecule is placed by VSEPR (bonds
 * and lone pairs as far apart as possible) and can be turned by dragging.
 * Partial charges and bond dipoles come from Pauling electronegativities;
 * the molecule's dipole is their sum. Lone pairs are drawn as lobes for
 * illustration, not as calculated electron density.
 */

import { useEffect, useRef, useState } from "react";
import { MOLECULES, dipole, EN, type Molecule } from "@/lib/alevel/lab";

const COLOR: Record<string, string> = { H: "#e8e8e8", C: "#4a4a4a", N: "#3b5fd9", O: "#e0412f", F: "#7ccf5a", Cl: "#2fb35a", B: "#f0a07a", Be: "#b9d36b", P: "#f08a2b", S: "#e8c93a", Xe: "#59b7c7" };
const SHAPES = ["linear", "bent", "trigonal planar", "pyramidal", "tetrahedral", "trigonal bipyramidal", "octahedral", "square planar"] as const;

type V3 = [number, number, number];
const rot = (v: V3, yaw: number, pitch: number): V3 => {
  const [x, y, z] = v;
  const x1 = x * Math.cos(yaw) + z * Math.sin(yaw), z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
  const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch), z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
  return [x1, y2, z2];
};

export default function LabShapes({ onResult }: { onResult: (r: { objective: string; correct: boolean }[]) => void }) {
  const [m, setM] = useState<Molecule>(MOLECULES.find((x) => x.id === "NH3")!);
  const [angle, setAngle] = useState({ yaw: 0.6, pitch: -0.35 });
  const [show, setShow] = useState({ lone: true, charges: true, dipoles: false, net: false });
  const [test, setTest] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const d = dipole(m);
  const hide = test; // in the test, nothing that gives the answer away

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    const R = Math.min(W, H) * 0.36, cx = W / 2, cy = H / 2;
    const P = (v: V3) => { const r = rot(v, angle.yaw, angle.pitch); const s = 1 + r[2] * 0.12; return { x: cx + r[0] * R * s, y: cy - r[1] * R * s, z: r[2], s }; };
    const centre = P([0, 0, 0]);
    type Item = { z: number; draw: () => void };
    const items: Item[] = [];
    m.ligands.forEach((el, i) => {
      const p = P(m.dirs[i]);
      items.push({ z: p.z / 2, draw: () => { g.strokeStyle = dark ? "#bbb" : "#555"; g.lineWidth = 5; g.beginPath(); g.moveTo(centre.x, centre.y); g.lineTo(p.x, p.y); g.stroke(); } });
      items.push({ z: p.z, draw: () => {
        const r = (el === "H" ? 13 : 19) * p.s;
        g.fillStyle = COLOR[el] ?? "#999"; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill();
        g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 1; g.stroke();
        g.fillStyle = el === "H" || el === "S" || el === "F" ? "#222" : "#fff"; g.font = `600 ${12 * p.s}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(el, p.x, p.y);
        if (show.charges && !hide) {
          const diff = (EN[el] ?? 2.5) - (EN[m.centre] ?? 2.5);
          if (Math.abs(diff) > 0.2) { g.fillStyle = dark ? "#ddd" : "#333"; g.font = `500 13px Inter, sans-serif`; g.fillText(diff > 0 ? "δ−" : "δ+", p.x + r + 10, p.y - r * 0.6); }
        }
      } });
      if (show.dipoles && !hide && Math.abs(d.bonds[i].size) > 0.2) {
        items.push({ z: p.z + 0.5, draw: () => arrow(g, d.bonds[i].size > 0 ? centre : p, d.bonds[i].size > 0 ? p : centre, "#d9a441", 0.55) });
      }
    });
    if (show.lone && !hide) {
      for (let k = 0; k < m.lonePairs; k++) {
        const dir = m.dirs[m.ligands.length + k];
        const p = P([dir[0] * 0.62, dir[1] * 0.62, dir[2] * 0.62]);
        items.push({ z: p.z, draw: () => {
          g.fillStyle = "rgba(117,88,184,0.28)"; g.beginPath(); g.ellipse(p.x, p.y, 16 * p.s, 11 * p.s, Math.atan2(p.y - centre.y, p.x - centre.x), 0, 7); g.fill();
          g.fillStyle = "#7558b8"; g.beginPath(); g.arc(p.x - 4, p.y, 2.4, 0, 7); g.arc(p.x + 4, p.y, 2.4, 0, 7); g.fill();
        } });
      }
    }
    items.push({ z: 0, draw: () => {
      g.fillStyle = COLOR[m.centre] ?? "#999"; g.beginPath(); g.arc(centre.x, centre.y, 24, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.font = "700 14px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(m.centre, centre.x, centre.y);
    } });
    if (show.net && !hide && d.polar) {
      const n = Math.hypot(...d.net), u: V3 = [d.net[0] / n, d.net[1] / n, d.net[2] / n];
      items.push({ z: 2, draw: () => arrow(g, P([-u[0] * 0.25, -u[1] * 0.25, -u[2] * 0.25]), P([u[0] * 1.35, u[1] * 1.35, u[2] * 1.35]), "#c4553a", 1) });
    }
    items.sort((a, b) => a.z - b.z).forEach((it) => it.draw());
  }, [m, angle, show, d, hide]);

  return (
    <div className="ax-lab">
      <div className="ax-lab-row">
        {MOLECULES.map((x) => <button key={x.id} type="button" className="ax-chip" data-s={x.id === m.id ? "taught" : undefined} onClick={() => setM(x)} disabled={test}>{x.formula}</button>)}
      </div>
      <canvas ref={canvas} className="ax-lab-canvas" style={{ cursor: "grab", touchAction: "none" }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (!drag.current) return; const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y; drag.current = { x: e.clientX, y: e.clientY }; setAngle((a) => ({ yaw: a.yaw + dx * 0.01, pitch: Math.max(-1.5, Math.min(1.5, a.pitch + dy * 0.01)) })); }}
        onPointerUp={() => { drag.current = null; }} aria-label={`${m.formula}: drag to turn it`} />
      {!test && (
        <>
          <div className="ax-lab-read">
            <span><b>{m.formula}</b>: {m.shape}, bond angle {m.angle}</span>
            <span>{m.ligands.length} bonding {m.ligands.length === 1 ? "pair" : "pairs"}, {m.lonePairs} lone {m.lonePairs === 1 ? "pair" : "pairs"} on {m.centre}</span>
            <span><b>{d.polar ? "Polar" : "Not polar"}</b>: {d.polar ? "the bond dipoles don't cancel, so the molecule has a dipole." : d.bonds.some((b) => Math.abs(b.size) > 0.3) ? "the bonds are polar, but the shape is symmetrical, so their dipoles cancel." : "the bonds are barely polar, and they cancel."}</span>
          </div>
          <div className="ax-lab-row">
            {([["lone", "Lone pairs"], ["charges", "δ+ and δ−"], ["dipoles", "Bond dipoles"], ["net", "Overall dipole"]] as const).map(([k, l]) => (
              <label key={k} className="ax-check"><input type="checkbox" checked={show[k]} onChange={(e) => setShow({ ...show, [k]: e.target.checked })} /> {l}</label>
            ))}
          </div>
          <p className="ax-note">Electronegativities are Pauling values. Lone pairs are drawn as lobes to show where they are, not as measured electron density.</p>
        </>
      )}
      <ShapesTest active={test} setActive={setTest} setM={setM} onResult={onResult} />
    </div>
  );
}

function arrow(g: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, color: string, scale: number) {
  const x2 = a.x + (b.x - a.x) * scale, y2 = a.y + (b.y - a.y) * scale;
  const ang = Math.atan2(y2 - a.y, x2 - a.x);
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 3;
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(x2, y2); g.stroke();
  g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 11 * Math.cos(ang - 0.4), y2 - 11 * Math.sin(ang - 0.4)); g.lineTo(x2 - 11 * Math.cos(ang + 0.4), y2 - 11 * Math.sin(ang + 0.4)); g.fill();
  /* The cross-bar at the positive end, as the dipole arrow is drawn in chemistry. */
  const px = -Math.sin(ang) * 6, py = Math.cos(ang) * 6, bx = a.x + Math.cos(ang) * 6, by = a.y + Math.sin(ang) * 6;
  g.beginPath(); g.moveTo(bx - px, by - py); g.lineTo(bx + px, by + py); g.stroke();
}

function ShapesTest({ active, setActive, setM, onResult }: { active: boolean; setActive: (b: boolean) => void; setM: (m: Molecule) => void; onResult: (r: { objective: string; correct: boolean }[]) => void }) {
  const [q, setQ] = useState<Molecule | null>(null);
  const [shape, setShape] = useState<string | null>(null);
  const [polar, setPolar] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);
  function next() {
    const pick = MOLECULES[Math.floor(Math.random() * MOLECULES.length)];
    setQ(pick); setM(pick); setShape(null); setPolar(null); setDone(false); setActive(true);
  }
  function mark() {
    if (!q || shape == null || polar == null) return;
    const okShape = shape === q.shape, okPolar = polar === dipole(q).polar;
    setDone(true);
    onResult([{ objective: "H432/2.2.2h", correct: okShape }, { objective: "H432/2.2.2j", correct: okPolar }]);
  }
  if (!active) return <section className="ax-card" style={{ marginTop: 18 }}><p className="ax-card-t">Test yourself</p><p className="ax-card-m">A molecule with its labels hidden: name its shape and say whether it&apos;s polar.</p><div className="ax-row"><button type="button" className="ax-btn ax-btn--ink" onClick={next}>Start</button></div></section>;
  return (
    <section className="ax-card" style={{ marginTop: 18 }}>
      <p className="ax-card-t">{q?.formula}: its shape?</p>
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Shape" style={{ marginTop: 10 }}>
        {SHAPES.map((s) => <button key={s} type="button" role="radio" aria-checked={shape === s} className="ax-choice" disabled={done} data-right={done && q?.shape === s || undefined} onClick={() => setShape(s)}>{s}</button>)}
      </div>
      <p className="ax-card-t" style={{ marginTop: 14 }}>Polar?</p>
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Polar" style={{ marginTop: 10 }}>
        {[true, false].map((p) => <button key={String(p)} type="button" role="radio" aria-checked={polar === p} className="ax-choice" disabled={done} onClick={() => setPolar(p)}>{p ? "Polar" : "Not polar"}</button>)}
      </div>
      <div className="ax-row">
        {!done ? <button type="button" className="ax-btn ax-btn--ink" disabled={shape == null || polar == null} onClick={mark}>Check</button>
          : <><span className="ax-note" style={{ margin: 0 }}>{shape === q!.shape ? "Shape right" : `It's ${q!.shape}`}. {polar === dipole(q!).polar ? "Polarity right." : `It's ${dipole(q!).polar ? "polar" : "not polar"}.`}</span>
            <button type="button" className="ax-quiet" onClick={next}>Another</button><button type="button" className="ax-quiet" onClick={() => setActive(false)}>Back to exploring</button></>}
      </div>
    </section>
  );
}
