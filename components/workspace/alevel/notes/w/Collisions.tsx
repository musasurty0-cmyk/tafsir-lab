"use client";

/**
 * Particles in a box. Each has its own energy (spread out the way the
 * Boltzmann distribution says); a collision only reacts if the pair has at
 * least the activation energy between them. Change how many there are and
 * how hot they are, and count collisions and successful collisions.
 */

import { useEffect, useRef, useState } from "react";

type P = { x: number; y: number; vx: number; vy: number };
const R = 7, EA = 6; // energies in units of kT at the starting temperature
const normal = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
function spawn(n: number, T: number, W: number, H: number): P[] {
  return Array.from({ length: n }, () => {
    const E = (T / 300) * (normal() ** 2 + normal() ** 2 + normal() ** 2) / 2, a = Math.random() * Math.PI * 2, v = 90 * Math.sqrt(E);
    return { x: R + Math.random() * (W - 2 * R), y: R + Math.random() * (H - 2 * R), vx: v * Math.cos(a), vy: v * Math.sin(a) };
  });
}
const energy = (p: P) => (p.vx * p.vx + p.vy * p.vy) / 8100;

export default function Collisions() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [n, setN] = useState(35);
  const [T, setT] = useState(300);
  const [stats, setStats] = useState({ hits: 0, good: 0 });
  const state = useRef<{ ps: P[]; flashes: { x: number; y: number; t: number }[]; log: { t: number; good: boolean }[]; T: number }>({ ps: [], flashes: [], log: [], T: 300 });

  useEffect(() => {
    const c = canvas.current!;
    const W = c.clientWidth, H = c.clientHeight;
    const s = state.current;
    s.ps = spawn(n, s.T, W, H); s.log = [];
  }, [n]);
  useEffect(() => {
    const s = state.current, f = Math.sqrt(T / s.T);
    for (const p of s.ps) { p.vx *= f; p.vy *= f; }
    s.T = T; s.log = [];
  }, [T]);

  useEffect(() => {
    const c = canvas.current!;
    const dpr = window.devicePixelRatio || 1;
    let raf = 0, last = performance.now(), lastStat = 0;
    const tick = (now: number) => {
      const W = c.clientWidth, H = c.clientHeight;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const s = state.current, ps = s.ps;
      for (const p of ps) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < R) { p.x = R; p.vx = Math.abs(p.vx); } if (p.x > W - R) { p.x = W - R; p.vx = -Math.abs(p.vx); }
        if (p.y < R) { p.y = R; p.vy = Math.abs(p.vy); } if (p.y > H - R) { p.y = H - R; p.vy = -Math.abs(p.vy); }
      }
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 > 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue; // moving apart
        const good = energy(a) + energy(b) >= EA;
        a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny;
        s.log.push({ t: now, good });
        if (good) s.flashes.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: now });
      }
      s.log = s.log.filter((e) => now - e.t < 5000);
      s.flashes = s.flashes.filter((f) => now - f.t < 500);
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const style = getComputedStyle(c);
      g.fillStyle = style.getPropertyValue("--c").trim() || "#7558b8";
      for (const p of ps) { const hot = energy(p) >= EA / 2; g.globalAlpha = hot ? 1 : 0.45; g.beginPath(); g.arc(p.x, p.y, R, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (const f of s.flashes) { const k = (now - f.t) / 500; g.strokeStyle = `rgba(233,162,59,${1 - k})`; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, 6 + 18 * k, 0, 7); g.stroke(); }
      if (now - lastStat > 400) {
        lastStat = now;
        const span = Math.min(5, (now - (s.log[0]?.t ?? now)) / 1000) || 1;
        setStats({ hits: s.log.length / span, good: s.log.filter((e) => e.good).length / span });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="ax-lab">
      <canvas ref={canvas} className="ax-lab-canvas" style={{ height: 260 }} aria-label="Particles colliding in a box" />
      <div className="ax-lab-read">
        <span>Collisions: <b>{stats.hits.toFixed(0)}</b> a second · with enough energy to react: <b>{stats.good.toFixed(1)}</b> a second ({stats.hits ? Math.round((stats.good / stats.hits) * 100) : 0}% of them).</span>
        <span>Darker particles have more energy. An orange ring is a successful collision.</span>
      </div>
      <div className="ax-sliders">
        <label className="ax-field">Particles (concentration): {n}<input type="range" min={10} max={60} step={5} value={n} onChange={(e) => setN(Number(e.target.value))} /></label>
        <label className="ax-field">Temperature: {T} K<input type="range" min={250} max={500} step={25} value={T} onChange={(e) => setT(Number(e.target.value))} /></label>
      </div>
      <p className="ax-note" style={{ margin: 0 }}>More particles: more collisions, the same percentage successful. Hotter: a bit more collisions, and a much bigger percentage successful.</p>
    </div>
  );
}
