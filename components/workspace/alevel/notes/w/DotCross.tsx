"use client";

/**
 * Dot-and-cross diagrams: outer-shell electrons only, one atom's as dots and
 * the other's as crosses. Ionic compounds in brackets with charges; covalent
 * molecules with bonded pairs between atoms and lone pairs around them,
 * including the dative bond in the ammonium ion.
 */

import { useState } from "react";

type Pair = { x: number; y: number; o: "v" | "h"; s: string; dative?: boolean };
type Sp = { label: string; atoms: { el: string; x: number; y: number }[]; pairs: Pair[]; brackets?: { x0: number; x1: number; q: string }[]; note: string };
const C = 280, Y = 105;
const H = (x: number, y: number) => ({ el: "H", x, y });

const COVALENT: Sp[] = [
  { label: "H₂O", atoms: [{ el: "O", x: C, y: Y }, H(C - 70, Y), H(C + 70, Y)],
    pairs: [{ x: C - 35, y: Y, o: "v", s: "•×" }, { x: C + 35, y: Y, o: "v", s: "×•" }, { x: C, y: Y - 26, o: "h", s: "××" }, { x: C, y: Y + 26, o: "h", s: "××" }],
    note: "Two single bonds and two lone pairs on the oxygen (crosses are oxygen's electrons, dots hydrogen's)." },
  { label: "NH₃", atoms: [{ el: "N", x: C, y: Y }, H(C - 70, Y), H(C + 70, Y), H(C, Y + 70)],
    pairs: [{ x: C - 35, y: Y, o: "v", s: "•×" }, { x: C + 35, y: Y, o: "v", s: "×•" }, { x: C, y: Y + 35, o: "h", s: "×•" }, { x: C, y: Y - 26, o: "h", s: "××" }],
    note: "Three single bonds and one lone pair on nitrogen." },
  { label: "CH₄", atoms: [{ el: "C", x: C, y: Y }, H(C - 70, Y), H(C + 70, Y), H(C, Y - 70), H(C, Y + 70)],
    pairs: [{ x: C - 35, y: Y, o: "v", s: "•×" }, { x: C + 35, y: Y, o: "v", s: "×•" }, { x: C, y: Y - 35, o: "h", s: "×•" }, { x: C, y: Y + 35, o: "h", s: "×•" }],
    note: "Four single bonds, no lone pairs." },
  { label: "CO₂", atoms: [{ el: "C", x: C, y: Y }, { el: "O", x: C - 90, y: Y }, { el: "O", x: C + 90, y: Y }],
    pairs: [{ x: C - 51, y: Y, o: "v", s: "••" }, { x: C - 39, y: Y, o: "v", s: "××" }, { x: C + 39, y: Y, o: "v", s: "××" }, { x: C + 51, y: Y, o: "v", s: "••" },
      { x: C - 90, y: Y - 26, o: "h", s: "••" }, { x: C - 90, y: Y + 26, o: "h", s: "••" }, { x: C + 90, y: Y - 26, o: "h", s: "••" }, { x: C + 90, y: Y + 26, o: "h", s: "••" }],
    note: "Two double bonds (two shared pairs each); each oxygen has two lone pairs. Carbon's electrons are crosses." },
  { label: "N₂", atoms: [{ el: "N", x: C - 40, y: Y }, { el: "N", x: C + 40, y: Y }],
    pairs: [{ x: C - 12, y: Y, o: "v", s: "•×" }, { x: C, y: Y, o: "v", s: "•×" }, { x: C + 12, y: Y, o: "v", s: "•×" }, { x: C - 66, y: Y, o: "v", s: "••" }, { x: C + 66, y: Y, o: "v", s: "××" }],
    note: "A triple bond (three shared pairs) and a lone pair on each nitrogen." },
  { label: "NH₄⁺", atoms: [{ el: "N", x: C, y: Y }, H(C - 70, Y), H(C + 70, Y), H(C, Y - 70), H(C, Y + 70)],
    pairs: [{ x: C - 35, y: Y, o: "v", s: "•×" }, { x: C + 35, y: Y, o: "v", s: "×•" }, { x: C, y: Y + 35, o: "h", s: "×•" }, { x: C, y: Y - 35, o: "h", s: "××", dative: true }],
    brackets: [{ x0: C - 100, x1: C + 100, q: "+" }],
    note: "Ammonia's lone pair forms a dative bond to an H⁺ (highlighted): both electrons came from nitrogen. Once made, all four bonds are identical." },
];

const ION = (el: string, x: number, around: string[] | null): Pair[] => around ? [
  { x, y: Y - 26, o: "h", s: around[0] }, { x: x + 26, y: Y, o: "v", s: around[1] }, { x, y: Y + 26, o: "h", s: around[2] }, { x: x - 26, y: Y, o: "v", s: around[3] },
] : [];
const IONIC: Sp[] = [
  { label: "NaCl", atoms: [{ el: "Na", x: 190, y: Y }, { el: "Cl", x: 370, y: Y }], pairs: ION("Cl", 370, ["••", "••", "••", "×•"]),
    brackets: [{ x0: 160, x1: 220, q: "+" }, { x0: 330, x1: 410, q: "−" }], note: "Sodium loses its one outer electron (the cross) to chlorine. Both ions now have full outer shells." },
  { label: "MgO", atoms: [{ el: "Mg", x: 190, y: Y }, { el: "O", x: 370, y: Y }], pairs: ION("O", 370, ["••", "••", "••", "××"]),
    brackets: [{ x0: 155, x1: 225, q: "2+" }, { x0: 330, x1: 410, q: "2−" }], note: "Magnesium gives its two outer electrons to oxygen: Mg²⁺ and O²⁻." },
  { label: "CaCl₂", atoms: [{ el: "Cl", x: 120, y: Y }, { el: "Ca", x: 280, y: Y }, { el: "Cl", x: 440, y: Y }], pairs: [...ION("Cl", 120, ["••", "×•", "••", "••"]), ...ION("Cl", 440, ["••", "••", "••", "×•"])],
    brackets: [{ x0: 80, x1: 160, q: "−" }, { x0: 245, x1: 315, q: "2+" }, { x0: 400, x1: 480, q: "−" }], note: "Calcium gives one electron to each of two chlorine atoms: one Ca²⁺ and two Cl⁻." },
];

function Sym({ x, y, s }: { x: number; y: number; s: string }) {
  return s === "•" ? <circle cx={x} cy={y} r={3.4} className="ax-dot-e" /> : <path d={`M${x - 3.5} ${y - 3.5} L${x + 3.5} ${y + 3.5} M${x + 3.5} ${y - 3.5} L${x - 3.5} ${y + 3.5}`} className="ax-cross-e" />;
}

export default function DotCross({ props }: { props: Record<string, unknown> }) {
  const list = props.set === "ionic" ? IONIC : COVALENT;
  const [i, setI] = useState(0);
  const sp = list[Math.min(i, list.length - 1)];
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Substance">
        {list.map((x, k) => <button key={x.label} type="button" role="radio" aria-checked={i === k} className="ax-choice" onClick={() => setI(k)}>{x.label}</button>)}
      </div>
      <svg viewBox="0 0 560 210" className="ax-svg" role="img" aria-label={`Dot-and-cross diagram of ${sp.label}`}>
        {sp.brackets?.map((b, k) => (
          <g key={k}>
            <path d={`M${b.x0 + 8} ${Y - 52} L${b.x0} ${Y - 52} L${b.x0} ${Y + 52} L${b.x0 + 8} ${Y + 52} M${b.x1 - 8} ${Y - 52} L${b.x1} ${Y - 52} L${b.x1} ${Y + 52} L${b.x1 - 8} ${Y + 52}`} className="ax-bond" fill="none" />
            <text x={b.x1 + 4} y={Y - 50} className="ax-atom-q" style={{ fontSize: 16 }}>{b.q}</text>
          </g>
        ))}
        {sp.pairs.map((p, k) => {
          const [a, b] = [...p.s];
          const d = 6.5;
          return (
            <g key={k}>
              {p.dative && <rect x={p.x - 14} y={p.y - 14} width={28} height={28} rx={8} className="ax-hi" />}
              <Sym x={p.o === "h" ? p.x - d : p.x} y={p.o === "v" ? p.y - d : p.y} s={a} />
              <Sym x={p.o === "h" ? p.x + d : p.x} y={p.o === "v" ? p.y + d : p.y} s={b} />
            </g>
          );
        })}
        {sp.atoms.map((a, k) => <text key={k} x={a.x} y={a.y + 7} textAnchor="middle" className="ax-atom-t ax-atom-t--big">{a.el}</text>)}
      </svg>
      <div className="ax-lab-read"><span data-now>{sp.note}</span></div>
    </div>
  );
}
