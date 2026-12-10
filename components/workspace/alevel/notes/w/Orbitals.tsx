"use client";

/**
 * Electron configurations up to krypton, in boxes: filled in energy order
 * (4s before 3d), each set of equal-energy orbitals singly before pairing,
 * with chromium and copper's exceptions. Ions for the s- and p-blocks.
 */

import { useState } from "react";

const SUB = [["1s", 1], ["2s", 1], ["2p", 3], ["3s", 1], ["3p", 3], ["4s", 1], ["3d", 5], ["4p", 3]] as const;
const SYM = ["", "H", "He", "Li", "Be", "B", "C", "N", "O", "F", "Ne", "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar", "K", "Ca", "Sc", "Ti", "V", "Cr", "Mn", "Fe", "Co", "Ni", "Cu", "Zn", "Ga", "Ge", "As", "Se", "Br", "Kr"];
const SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => String(n).split("").map((d) => SUPS[Number(d)]).join("");

/** Electrons in each sub-shell, in filling order. */
export function configuration(electrons: number, z: number): number[] {
  const fill = SUB.map(() => 0);
  let left = electrons;
  for (let i = 0; i < SUB.length && left > 0; i++) { const cap = SUB[i][1] * 2; fill[i] = Math.min(cap, left); left -= fill[i]; }
  /* Chromium and copper atoms: a 4s electron moves to 3d. */
  if (electrons === z && (z === 24 || z === 29)) { fill[5] -= 1; fill[6] += 1; }
  return fill;
}

export default function Orbitals() {
  const [z, setZ] = useState(8);
  const [q, setQ] = useState(0);
  const dBlock = z >= 21 && z <= 30;
  const charge = dBlock ? 0 : q;
  const e = Math.max(0, z - charge);
  /* A positive ion loses its outermost electrons first: 4p, then 4s, then 3d… (so Ga³⁺ is [Ar] 3d¹⁰). */
  const fill = charge > 0 ? (() => { const f = configuration(z, z); let k = charge; for (const i of [7, 5, 6, 4, 3, 2, 1, 0]) { const t = Math.min(f[i], k); f[i] -= t; k -= t; } return f; })() : configuration(e, z);
  const order = [0, 1, 2, 3, 4, 6, 5, 7]; // written in shell order: 3d before 4s
  const text = order.filter((i) => fill[i]).map((i) => `${SUB[i][0]}${sup(fill[i])}`).join(" ");
  return (
    <div className="ax-lab">
      <div className="ax-orbs">
        {SUB.map(([name, n], i) => {
          const k = fill[i];
          return (
            <div key={name} className="ax-orb-g" data-empty={!k || undefined}>
              <div className="ax-orb-boxes">
                {Array.from({ length: n }, (_, j) => {
                  const up = k > j ? 1 : 0, down = k > n + j ? 1 : 0;
                  return <span key={j} className="ax-orb-box">{up ? "↑" : ""}{down ? "↓" : ""}</span>;
                })}
              </div>
              <small>{name}</small>
            </div>
          );
        })}
      </div>
      <div className="ax-lab-read">
        <span><b>{SYM[z]}{charge ? sup(Math.abs(charge)) + (charge > 0 ? "⁺" : "⁻") : ""}</b> (Z = {z}, {e} electrons): <b>{text || "no electrons"}</b></span>
        {(z === 24 || z === 29) && <span data-now>An exception: one 4s electron goes into 3d, giving a {z === 24 ? "half-full" : "full"} 3d sub-shell, which is more stable.</span>}
        {dBlock && q !== 0 && <span className="ax-note" style={{ margin: 0 }}>d-block ions aren&apos;t needed here, so the charge is ignored.</span>}
      </div>
      <div className="ax-sliders">
        <label className="ax-field">Atomic number: {z} ({SYM[z]})<input type="range" min={1} max={36} value={z} onChange={(ev) => setZ(Number(ev.target.value))} /></label>
        <label className="ax-field">Charge: {q > 0 ? `+${q}` : q < 0 ? `−${-q}` : "0 (atom)"}<input type="range" min={-3} max={3} value={q} onChange={(ev) => setQ(Number(ev.target.value))} /></label>
      </div>
    </div>
  );
}
