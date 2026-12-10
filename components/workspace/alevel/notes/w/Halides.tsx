"use client";

/** Halogen displacement (with a cyclohexane layer), and the silver nitrate test with ammonia. */

import { useState } from "react";

const H = ["Cl", "Br", "I"] as const;
type X = (typeof H)[number];
const AQ: Record<X, string> = { Cl: "#e6f2c9", Br: "#e8a65a", I: "#9a5a2a" };
const ORG: Record<X, string> = { Cl: "#dff0b0", Br: "#e88a3a", I: "#8a4fb0" };
const NAME: Record<X, string> = { Cl: "chlorine", Br: "bromine", I: "iodine" };
const PPT: Record<X, { c: string; n: string; dil: boolean; conc: boolean }> = {
  Cl: { c: "#ffffff", n: "white", dil: true, conc: true },
  Br: { c: "#f3e6c4", n: "cream", dil: false, conc: true },
  I: { c: "#f2dc5a", n: "yellow", dil: false, conc: false },
};

function Tube({ top, bottom, ppt, label }: { top?: string; bottom: string; ppt?: string; label: string }) {
  return (
    <div className="ax-tt">
      <div className="ax-tt-glass">
        {top && <i style={{ background: top, height: "34%" }} />}
        <i style={{ background: bottom, flex: 1 }} />
        {ppt && <b style={{ background: ppt }} />}
      </div>
      <small>{label}</small>
    </div>
  );
}

export default function Halides({ props }: { props: Record<string, unknown> }) {
  const [halogen, setHalogen] = useState<X>("Cl");
  const [org, setOrg] = useState(false);
  const [nh3, setNh3] = useState<"none" | "dil" | "conc">("none");
  if (props.mode === "silver") {
    return (
      <div className="ax-lab">
        <div className="ax-tts">
          {H.map((x) => {
            const p = PPT[x], gone = (nh3 === "dil" && p.dil) || (nh3 === "conc" && p.conc);
            return <Tube key={x} bottom="#eef3f6" ppt={gone ? undefined : p.c} label={`${x}⁻: ${gone ? "dissolved" : `${p.n} precipitate`}`} />;
          })}
        </div>
        <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Ammonia">
          {([["none", "Silver nitrate only"], ["dil", "+ dilute ammonia"], ["conc", "+ concentrated ammonia"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={nh3 === k} className="ax-choice" onClick={() => setNh3(k)}>{l}</button>)}
        </div>
        <div className="ax-lab-read"><span data-now>{nh3 === "none" ? "AgCl white, AgBr cream, AgI yellow. The colours are close, so ammonia confirms which." : nh3 === "dil" ? "Only AgCl dissolves in dilute ammonia." : "AgCl and AgBr dissolve in concentrated ammonia; AgI never does."}</span></div>
      </div>
    );
  }
  const rank = { Cl: 0, Br: 1, I: 2 };
  return (
    <div className="ax-lab">
      <div className="ax-choices ax-choices--sm" role="radiogroup" aria-label="Halogen added">
        {H.map((x) => <button key={x} type="button" role="radio" aria-checked={halogen === x} className="ax-choice" onClick={() => setHalogen(x)}>Add {NAME[x]}</button>)}
      </div>
      <div className="ax-tts">
        {H.map((x) => {
          const reacts = rank[halogen] < rank[x], made: X = reacts ? x : halogen;
          return <Tube key={x} top={org ? ORG[made] : undefined} bottom={org ? "#f4f6f8" : AQ[made]} label={`${x}⁻: ${x === halogen ? "same halogen" : reacts ? `${NAME[x]} forms` : "no reaction"}`} />;
        })}
      </div>
      <div className="ax-lab-row"><button type="button" className="ax-quiet" aria-pressed={org} onClick={() => setOrg(!org)}>{org ? "Without cyclohexane" : "Shake with cyclohexane"}</button></div>
      <div className="ax-lab-read"><span data-now>{halogen === "I" ? "Iodine is the least reactive: it displaces nothing." : `${NAME[halogen][0].toUpperCase() + NAME[halogen].slice(1)} displaces the halides below it: ${halogen === "Cl" ? "Cl₂ + 2Br⁻ → 2Cl⁻ + Br₂, and Cl₂ + 2I⁻ → 2Cl⁻ + I₂" : "Br₂ + 2I⁻ → 2Br⁻ + I₂"}.`}{org ? " In cyclohexane: bromine orange, iodine violet." : ""}</span></div>
    </div>
  );
}
