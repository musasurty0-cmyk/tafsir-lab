"use client";

/**
 * The C=C bond: a σ-bond along the axis and a π-bond from two p-orbitals
 * side by side. Twist one end and the p-orbitals stop lining up, so the
 * π-bond would have to break: that's why rotation is restricted.
 */

import { useState } from "react";

export default function PiBond() {
  const [twist, setTwist] = useState(0);
  const overlap = Math.cos((twist * Math.PI) / 180) ** 2;
  /* The right-hand p-orbital, seen end on as it rotates about the C–C axis: its height shrinks with cos. */
  const h = 62 * Math.abs(Math.cos((twist * Math.PI) / 180)), w = 18 + 40 * Math.abs(Math.sin((twist * Math.PI) / 180));
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 260" className="ax-svg" role="img" aria-label="A carbon–carbon double bond: sigma bond and pi bond">
        {/* π lobes: overlap region between the two p-orbitals */}
        <ellipse cx="230" cy="70" rx="22" ry="62" className="ax-orb" />
        <ellipse cx="230" cy="190" rx="22" ry="62" className="ax-orb" />
        <ellipse cx="330" cy={130 - h * 0.97} rx={w} ry={h} className="ax-orb" style={{ opacity: 0.35 + 0.3 * overlap }} />
        <ellipse cx="330" cy={130 + h * 0.97} rx={w} ry={h} className="ax-orb" style={{ opacity: 0.35 + 0.3 * overlap }} />
        {overlap > 0.05 && <>
          <path d={`M230 ${70 - 40} Q280 ${70 - 48 * overlap} 330 ${130 - h * 0.97 - h * 0.6}`} className="ax-pi" style={{ opacity: overlap }} />
          <path d={`M230 ${190 + 40} Q280 ${190 + 48 * overlap} 330 ${130 + h * 0.97 + h * 0.6}`} className="ax-pi" style={{ opacity: overlap }} />
        </>}
        <line x1="230" y1="130" x2="330" y2="130" className="ax-sigma" />
        <circle cx="230" cy="130" r="17" className="ax-atom" /><text x="230" y="135" textAnchor="middle" className="ax-atom-t">C</text>
        <circle cx="330" cy="130" r="17" className="ax-atom" /><text x="330" y="135" textAnchor="middle" className="ax-atom-t">C</text>
        <line x1="216" y1="122" x2="170" y2="95" className="ax-sigma ax-sigma--thin" /><line x1="216" y1="138" x2="170" y2="165" className="ax-sigma ax-sigma--thin" />
        <text x="160" y="92" className="ax-svg-text" textAnchor="end">H</text><text x="160" y="176" className="ax-svg-text" textAnchor="end">H</text>
        <text x="280" y="150" className="ax-svg-text ax-svg-text--sm" textAnchor="middle">σ</text>
        <text x="280" y="22" className="ax-svg-text ax-svg-text--c" textAnchor="middle">{overlap > 0.5 ? "π (above)" : overlap > 0.05 ? "π weakening" : "no π-bond"}</text>
      </svg>
      <div className="ax-lab-read">
        <span>p-orbital overlap: <b>{Math.round(overlap * 100)}%</b>. {twist === 0 ? "Side by side, the p-orbitals overlap above and below the carbons: that's the π-bond." : overlap < 0.05 ? "At 90° there's no sideways overlap at all: the π-bond would be broken. That costs energy, so it doesn't happen at room temperature." : "Twisting pulls the p-orbitals out of line, weakening the π-bond."}</span>
        <span>The σ-bond (along the line between the nuclei) doesn&apos;t mind twisting. The π-bond does. So there&apos;s no free rotation about C=C.</span>
      </div>
      <label className="ax-field">Twist the right-hand carbon: {twist}°<input type="range" min={0} max={90} step={5} value={twist} onChange={(e) => setTwist(Number(e.target.value))} /></label>
    </div>
  );
}
