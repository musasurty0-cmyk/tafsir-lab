"use client";

/** A eukaryotic (animal) cell or a bacterium, drawn simply: tap a structure to name it and see what it does. */

import { useState } from "react";

const EUK = {
  nucleus: ["Nucleus", "Double membrane with pores; holds the DNA as chromatin and controls the cell."],
  nucleolus: ["Nucleolus", "Makes ribosomal RNA and assembles ribosomes."],
  rer: ["Rough ER", "Membrane sacs covered in ribosomes: proteins are made, folded and transported here."],
  ser: ["Smooth ER", "Membrane sacs without ribosomes: makes lipids and steroids."],
  mito: ["Mitochondrion", "Double membrane, inner one folded into cristae: aerobic respiration makes ATP."],
  golgi: ["Golgi apparatus", "Stack of flattened sacs: modifies proteins and packages them into vesicles."],
  lyso: ["Lysosome", "A sac of digestive enzymes: breaks down old organelles and engulfed pathogens."],
  centriole: ["Centrioles", "Two bundles of microtubules at right angles: form the spindle in cell division."],
  ribo: ["Ribosomes", "Tiny (80S): where proteins are made, free in the cytoplasm or on the rER."],
  membrane: ["Cell surface membrane", "Phospholipid bilayer controlling what enters and leaves."],
} as const;
const PRO = {
  wall: ["Cell wall", "Peptidoglycan: strength, stops the cell bursting."],
  capsule: ["Capsule", "Slime layer: protection, and sticking to surfaces."],
  dna: ["Circular DNA", "The main genetic material, loose in the cytoplasm: no nucleus."],
  plasmid: ["Plasmids", "Small extra loops of DNA, e.g. antibiotic resistance genes."],
  ribo: ["Ribosomes (70S)", "Smaller than eukaryotic ones: protein synthesis."],
  flagellum: ["Flagellum", "Rotates to move the cell."],
  pili: ["Pili", "Hair-like: attachment, and transferring plasmids."],
  mesosome: ["Mesosome", "An infolding of the membrane, once thought to be a site of respiration."],
} as const;

const PLANT = {
  wall: ["Cell wall", "Cellulose microfibrils: strength and support; stops the cell bursting when turgid."],
  lamella: ["Middle lamella", "Calcium pectate layer cementing neighbouring cells together."],
  plasmo: ["Plasmodesmata", "Channels through the walls linking the cytoplasm of neighbouring cells."],
  pits: ["Pits", "Thin areas of the cell wall where substances pass between cells."],
  vacuole: ["Vacuole", "Large and permanent, full of cell sap: keeps the cell turgid."],
  tonoplast: ["Tonoplast", "The membrane around the vacuole."],
  chloro: ["Chloroplast", "Photosynthesis: double membrane, stacks of thylakoids (grana) in the stroma."],
  amylo: ["Amyloplast", "Stores starch grains."],
  nucleus: ["Nucleus", "Holds the DNA; often pushed to the side by the vacuole."],
} as const;

export default function Cell({ props }: { props: Record<string, unknown> }) {
  const pro = props.type === "prokaryotic", plant = props.type === "plant";
  const [k, setK] = useState<string>(pro ? "plasmid" : plant ? "chloro" : "nucleus");
  const table: Record<string, readonly [string, string]> = pro ? PRO : plant ? PLANT : EUK;
  const info = table[k];
  const g = (id: string, el: React.ReactNode) => <g className="ax-part" data-on={k === id || undefined} onClick={() => setK(id)}>{el}</g>;
  return (
    <div className="ax-lab">
      <svg viewBox="0 0 560 300" className="ax-svg" role="img" aria-label={pro ? "A bacterial cell" : "An animal cell"}>
        {plant ? (
          <>
            {g("lamella", <path d="M60 30 L60 270 M500 30 L500 270" className="ax-org-line" style={{ strokeWidth: 3, stroke: "#b5793b" }} />)}
            {g("wall", <rect x="66" y="30" width="428" height="240" rx="10" className="ax-org ax-org--wall" style={{ strokeWidth: 10 }} />)}
            {g("plasmo", <path d="M58 110 l14 0 M58 190 l14 0 M488 140 l14 0" className="ax-org-line" style={{ strokeWidth: 4, stroke: "var(--ax-bg)" }} />)}
            {g("pits", <path d="M200 25 l40 0 M330 275 l40 0" className="ax-org-line" style={{ strokeWidth: 4, stroke: "var(--ax-bg)" }} />)}
            <rect x="78" y="42" width="404" height="216" rx="6" className="ax-org ax-org--cyto" style={{ strokeWidth: 1 }} />
            {g("tonoplast", <rect x="170" y="78" width="240" height="144" rx="40" fill="none" className="ax-org" style={{ strokeWidth: 2.5 }} />)}
            {g("vacuole", <rect x="174" y="82" width="232" height="136" rx="36" fill="color-mix(in srgb, #5aa9c9 16%, var(--ax-bg))" stroke="none" />)}
            {g("nucleus", <circle cx="120" cy="150" r="30" className="ax-org ax-org--nuc" />)}
            {g("chloro", <>{[[120, 70], [450, 80], [440, 220], [120, 235], [300, 245]].map(([x, y], i) => <g key={i}><ellipse cx={x} cy={y} rx="26" ry="12" fill="color-mix(in srgb, #3e8e68 40%, var(--ax-bg))" stroke="#3e8e68" /><path d={`M${x - 14} ${y} l6 0 m4 0 l6 0 m4 0 l6 0`} stroke="#2a6b4b" strokeWidth="5" /></g>)}</>)}
            {g("amylo", <><ellipse cx="450" cy="150" rx="18" ry="22" fill="var(--ax-bg)" stroke="var(--ax-text-3)" /><ellipse cx="450" cy="150" rx="10" ry="13" fill="var(--ax-surface-2)" /></>)}
          </>
        ) : pro ? (
          <>
            {g("capsule", <rect x="70" y="70" width="380" height="160" rx="80" className="ax-org ax-org--capsule" />)}
            {g("wall", <rect x="84" y="84" width="352" height="132" rx="66" className="ax-org ax-org--wall" />)}
            {g("flagellum", <path d="M450 150 q30 -30 50 0 t50 0" className="ax-org-line" />)}
            {g("pili", <path d="M140 84 l-10 -26 M200 82 l0 -28 M300 82 l4 -28 M380 86 l12 -24 M160 216 l-8 26 M330 218 l6 26" className="ax-org-line ax-org-line--thin" />)}
            {g("dna", <path d="M200 150 q40 -50 80 0 t80 0 q-40 50 -80 0 t-80 0" className="ax-org-line ax-org-line--dna" />)}
            {g("plasmid", <><circle cx="150" cy="130" r="14" className="ax-org-ring" /><circle cx="380" cy="175" r="11" className="ax-org-ring" /></>)}
            {g("ribo", <>{[[130, 180], [170, 195], [250, 115], [330, 120], [360, 195], [240, 190], [400, 140]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" className="ax-org-dot" />)}</>)}
            {g("mesosome", <path d="M96 150 q40 -10 40 10 q-40 10 -40 0" className="ax-org-line" />)}
          </>
        ) : (
          <>
            {g("membrane", <ellipse cx="280" cy="150" rx="250" ry="135" className="ax-org ax-org--cyto" />)}
            {g("nucleus", <circle cx="270" cy="140" r="56" className="ax-org ax-org--nuc" />)}
            {g("nucleolus", <circle cx="283" cy="132" r="16" className="ax-org ax-org--nucl" />)}
            {g("rer", <path d="M330 90 q30 10 50 -5 M335 105 q35 12 55 -3 M338 120 q38 12 60 -2" className="ax-org-line ax-org-line--rer" />)}
            {g("ser", <path d="M150 220 q20 -15 40 0 t40 0 M155 235 q20 -12 40 0 t40 0" className="ax-org-line" />)}
            {g("mito", <><ellipse cx="410" cy="190" rx="36" ry="16" className="ax-org ax-org--mito" /><path d="M385 190 l10 -8 l8 14 l8 -14 l8 14 l8 -14 l8 14" className="ax-org-line ax-org-line--thin" /><ellipse cx="140" cy="110" rx="30" ry="14" className="ax-org ax-org--mito" /></>)}
            {g("golgi", <path d="M175 160 q-25 -25 0 -50 M165 165 q-30 -30 0 -60 M155 170 q-35 -35 0 -70" className="ax-org-line ax-org-line--golgi" />)}
            {g("lyso", <><circle cx="370" cy="235" r="11" className="ax-org ax-org--lyso" /><circle cx="230" cy="60" r="9" className="ax-org ax-org--lyso" /></>)}
            {g("centriole", <><rect x="330" y="160" width="8" height="24" rx="2" className="ax-org-dot" /><rect x="342" y="168" width="24" height="8" rx="2" className="ax-org-dot" /></>)}
            {g("ribo", <>{[[440, 120], [455, 135], [430, 145], [200, 250], [120, 170], [470, 160]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" className="ax-org-dot" />)}</>)}
          </>
        )}
      </svg>
      <div className="ax-choices ax-choices--sm" role="radiogroup">
        {Object.entries(table).map(([id, [n]]) => <button key={id} type="button" role="radio" aria-checked={k === id} className="ax-choice" onClick={() => setK(id)}>{n}</button>)}
      </div>
      {info && <div className="ax-lab-read"><span data-now><b>{info[0]}.</b> {info[1]}</span></div>}
    </div>
  );
}
