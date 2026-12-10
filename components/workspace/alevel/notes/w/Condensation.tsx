"use client";

/**
 * Condensation and hydrolysis, for the three bonds in Biology: glycosidic
 * (two α-glucose → maltose), ester (glycerol + three fatty acids →
 * triglyceride) and peptide (two amino acids → dipeptide). The atoms that
 * leave as water are marked before they go.
 */

import { useState } from "react";

/* An α-glucose ring: C1 on the right, C4 on the left, the ring oxygen top right; OH groups drawn down from C1 and C4. */
function Glucose({ x, y, c1, c4 }: { x: number; y: number; c1: "OH" | "bond"; c4: "HO" | "bond" }) {
  const r = 40, v = Array.from({ length: 6 }, (_, i) => [x + r * Math.cos((Math.PI / 3) * i), y + r * Math.sin((Math.PI / 3) * i)]);
  const [C1, , , C4, , O] = v;
  return (
    <g>
      <path d={`M${v.map((p) => p.join(" ")).join(" L")} Z`} className="ax-ring" />
      <circle cx={O[0]} cy={O[1]} r={9} fill="var(--ax-bg)" /><text x={O[0]} y={O[1] + 5} textAnchor="middle" className="ax-atom-t" style={{ fontSize: 14 }}>O</text>
      <text x={x} y={y + 5} textAnchor="middle" className="ax-svg-label">glucose</text>
      <text x={C1[0] + 6} y={C1[1] - 6} className="ax-svg-label">1</text>
      <text x={C4[0] - 6} y={C4[1] - 6} className="ax-svg-label" textAnchor="end">4</text>
      {c1 === "OH" && <><line x1={C1[0]} y1={C1[1]} x2={C1[0]} y2={C1[1] + 30} className="ax-bond" /><text x={C1[0]} y={C1[1] + 48} textAnchor="middle" className="ax-atom-t ax-leave">OH</text></>}
      {c4 === "HO" && <><line x1={C4[0]} y1={C4[1]} x2={C4[0]} y2={C4[1] + 30} className="ax-bond" /><text x={C4[0]} y={C4[1] + 48} textAnchor="middle" className="ax-atom-t"><tspan className="ax-leave">H</tspan>O</text></>}
    </g>
  );
}

const TEXT: Record<string, { before: string[]; after: string[]; bond: string; water: number; say: [string, string] }> = {
  ester: {
    before: ["glycerol: three –OH groups", "+ 3 fatty acids, each R–COOH"],
    after: ["triglyceride: glycerol joined to 3 fatty acids", "by 3 ester bonds, –O–CO–"],
    bond: "ester bond", water: 3,
    say: ["Each –OH on the glycerol reacts with the –COOH of a fatty acid. The OH from the acid and the H from the glycerol leave as water.", "Three condensation reactions: three ester bonds, three molecules of water released."],
  },
  peptide: {
    before: ["H₂N–CH(R₁)–CO[OH]", "+ [H]HN–CH(R₂)–COOH"],
    after: ["H₂N–CH(R₁)–CO–NH–CH(R₂)–COOH", "(the –CO–NH– is the peptide bond)"],
    bond: "peptide bond", water: 1,
    say: ["The carboxyl group of one amino acid reacts with the amine group of the next. The OH (from –COOH) and H (from –NH₂) leave as water.", "A dipeptide. The R groups are untouched: they're what make each amino acid different."],
  },
};

export default function Condensation({ props }: { props: Record<string, unknown> }) {
  const type = String(props.type ?? "glycosidic");
  const [joined, setJoined] = useState(false);
  if (type === "glycosidic") {
    return (
      <div className="ax-lab">
        <svg viewBox="0 0 560 220" className="ax-svg" role="img" aria-label={joined ? "Maltose and water" : "Two alpha-glucose molecules"}>
          {joined ? (
            <>
              <Glucose x={160} y={90} c1="bond" c4="bond" />
              <Glucose x={330} y={90} c1="bond" c4="bond" />
              <path d="M200 90 L245 130 L290 90" className="ax-bond" fill="none" />
              <circle cx="245" cy="130" r="10" fill="var(--ax-bg)" /><text x="245" y="136" textAnchor="middle" className="ax-atom-t">O</text>
              <text x="245" y="170" textAnchor="middle" className="ax-svg-text ax-svg-text--c">1,4-glycosidic bond</text>
              <text x="430" y="98" className="ax-atom-t ax-leave">+ H₂O</text>
            </>
          ) : (
            <>
              <Glucose x={140} y={80} c1="OH" c4="HO" />
              <Glucose x={400} y={80} c1="OH" c4="HO" />
              <text x="270" y="200" textAnchor="middle" className="ax-svg-label">C1 of the left glucose reacts with C4 of the right: OH + H leave as water</text>
            </>
          )}
        </svg>
        <div className="ax-lab-read"><span data-now>{joined ? "Maltose: two glucose joined by a 1,4-glycosidic bond (carbon 1 of one to carbon 4 of the next, through an oxygen). One water released." : "Two α-glucose molecules. The highlighted groups react: one OH and one H will leave as water."}</span></div>
        <div className="ax-lab-row"><button type="button" className="ax-btn ax-btn--ink" onClick={() => setJoined(!joined)}>{joined ? "Hydrolysis: add water and split it" : "Condensation: join them"}</button></div>
      </div>
    );
  }
  const t = TEXT[type] ?? TEXT.peptide;
  const lines = joined ? t.after : t.before;
  return (
    <div className="ax-lab">
      <div className="ax-cond">
        {lines.map((l, i) => <p key={i} className="ax-cond-l" dangerouslySetInnerHTML={{ __html: l.replace(/\[(\w+)\]/g, '<span class="ax-leave-h">$1</span>') }} />)}
        {joined && <p className="ax-cond-w">+ {t.water > 1 ? `${t.water} ` : ""}H₂O</p>}
      </div>
      <div className="ax-lab-read"><span data-now>{joined ? t.say[1] : t.say[0]}</span></div>
      <div className="ax-lab-row"><button type="button" className="ax-btn ax-btn--ink" onClick={() => setJoined(!joined)}>{joined ? "Hydrolysis: add water and split it" : `Condensation: make the ${t.bond}${t.water > 1 ? "s" : ""}`}</button></div>
    </div>
  );
}
