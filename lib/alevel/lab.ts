/**
 * The laboratory: interactive models and practicals, each tied to the
 * objectives it helps with. Every model obeys the stated mathematics or
 * chemistry; anything drawn for illustration says so on screen.
 */

export interface LabModule {
  id: string;
  title: string;
  subject: "maths" | "chemistry" | "biology";
  kind: "model" | "practical";
  blurb: string;
  objectives: string[];
}

export const LAB: LabModule[] = [
  {
    id: "tangent", title: "Gradient and tangent", subject: "maths", kind: "model",
    blurb: "Move a point along a curve and watch the tangent, its gradient, and the chord that closes in on it as h shrinks.",
    objectives: ["9MA0/diff-gradient", "9MA0/diff-first-principles", "9MA0/diff-tangents", "9MA0/diff-stationary", "9MA0/diff-second"],
  },
  {
    id: "shapes", title: "Shapes of molecules and polarity", subject: "chemistry", kind: "model",
    blurb: "Turn molecules in 3D, see bond angles and lone pairs, and find out why some molecules with polar bonds are not polar.",
    objectives: ["H432/2.2.2g", "H432/2.2.2h", "H432/2.2.2i", "H432/2.2.2j", "H432/2.2.2k"],
  },
  {
    id: "titration", title: "Acid–base titration", subject: "chemistry", kind: "practical",
    blurb: "Fill the burette, read the meniscus, find the end point, repeat until concordant, then work out the concentration.",
    objectives: ["H432/2.1.4d", "H432/2.1.4e", "H432/2.1.3e", "H432/2.1.3g"],
  },
];

export const labFor = (objectiveIds: string[]) => LAB.filter((m) => m.objectives.some((o) => objectiveIds.includes(o)));

/* ── Chemistry data the models use ── */

/** Pauling electronegativities. */
export const EN: Record<string, number> = { H: 2.20, B: 2.04, C: 2.55, N: 3.04, O: 3.44, F: 3.98, P: 2.19, S: 2.58, Cl: 3.16, Br: 2.96, I: 2.66, Be: 1.57, Xe: 2.6, Si: 1.90 };

export type Shape = "linear" | "bent" | "trigonal planar" | "pyramidal" | "tetrahedral" | "trigonal bipyramidal" | "octahedral" | "square planar";

export interface Molecule {
  id: string; formula: string; centre: string; ligands: string[]; lonePairs: number; shape: Shape; angle: string;
  /** Directions of bonds then lone pairs, unit vectors. */
  dirs: [number, number, number][];
}

const T = 1 / Math.sqrt(3);
const tet: [number, number, number][] = [[T, T, T], [-T, -T, T], [-T, T, -T], [T, -T, -T]];
const tri: [number, number, number][] = [[1, 0, 0], [-0.5, Math.sqrt(3) / 2, 0], [-0.5, -Math.sqrt(3) / 2, 0]];
const oct: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const tbp: [number, number, number][] = [[0, 0, 1], [0, 0, -1], ...tri];

/** Electron pairs around the centre: VSEPR places bonds and lone pairs as far apart as possible. */
export const MOLECULES: Molecule[] = [
  { id: "BeCl2", formula: "BeCl₂", centre: "Be", ligands: ["Cl", "Cl"], lonePairs: 0, shape: "linear", angle: "180°", dirs: [[1, 0, 0], [-1, 0, 0]] },
  { id: "CO2", formula: "CO₂", centre: "C", ligands: ["O", "O"], lonePairs: 0, shape: "linear", angle: "180°", dirs: [[1, 0, 0], [-1, 0, 0]] },
  { id: "BF3", formula: "BF₃", centre: "B", ligands: ["F", "F", "F"], lonePairs: 0, shape: "trigonal planar", angle: "120°", dirs: tri },
  { id: "CH4", formula: "CH₄", centre: "C", ligands: ["H", "H", "H", "H"], lonePairs: 0, shape: "tetrahedral", angle: "109.5°", dirs: tet },
  { id: "CCl4", formula: "CCl₄", centre: "C", ligands: ["Cl", "Cl", "Cl", "Cl"], lonePairs: 0, shape: "tetrahedral", angle: "109.5°", dirs: tet },
  { id: "CHCl3", formula: "CHCl₃", centre: "C", ligands: ["H", "Cl", "Cl", "Cl"], lonePairs: 0, shape: "tetrahedral", angle: "about 109.5°", dirs: tet },
  { id: "NH3", formula: "NH₃", centre: "N", ligands: ["H", "H", "H"], lonePairs: 1, shape: "pyramidal", angle: "107°", dirs: tet },
  { id: "H2O", formula: "H₂O", centre: "O", ligands: ["H", "H"], lonePairs: 2, shape: "bent", angle: "104.5°", dirs: tet },
  { id: "PCl5", formula: "PCl₅", centre: "P", ligands: ["Cl", "Cl", "Cl", "Cl", "Cl"], lonePairs: 0, shape: "trigonal bipyramidal", angle: "90° and 120°", dirs: tbp },
  { id: "SF6", formula: "SF₆", centre: "S", ligands: ["F", "F", "F", "F", "F", "F"], lonePairs: 0, shape: "octahedral", angle: "90°", dirs: oct },
  { id: "XeF4", formula: "XeF₄", centre: "Xe", ligands: ["F", "F", "F", "F"], lonePairs: 2, shape: "square planar", angle: "90°", dirs: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] },
];

/**
 * Bond dipoles point from the less to the more electronegative atom, sized by
 * the difference; the molecule's dipole is their vector sum. Lone pairs are
 * left out of the sum (they make NH₃ and H₂O more polar, not less). Polar
 * when the sum isn't zero.
 */
export function dipole(m: Molecule): { bonds: { dir: [number, number, number]; size: number }[]; net: [number, number, number]; polar: boolean } {
  const bonds = m.ligands.map((l, i) => {
    const d = (EN[l] ?? 2.5) - (EN[m.centre] ?? 2.5);
    return { dir: m.dirs[i], size: d };
  });
  const net: [number, number, number] = [0, 0, 0];
  for (const b of bonds) for (let k = 0; k < 3; k++) net[k] += b.dir[k] * b.size;
  const mag = Math.hypot(...net);
  return { bonds, net, polar: mag > 0.05 };
}

/* ── Titration ── */

export interface TitrationSetup { acid: "HCl" | "H2SO4"; base: "NaOH"; ratio: number; baseConc: number; acidConc: number; aliquot: number }

/** A fresh unknown: an acid of a concentration that gives a titre between 18 and 26 cm³. */
export function newTitration(rand = Math.random): TitrationSetup {
  const acid = rand() < 0.5 ? "HCl" : "H2SO4";
  const ratio = acid === "HCl" ? 1 : 2; // mol NaOH per mol acid
  const baseConc = 0.1;
  const aliquot = 25.0;
  const titre = 18 + rand() * 8;
  const acidConc = Math.round(((baseConc * titre / 1000) / ratio / (aliquot / 1000)) * 10000) / 10000;
  return { acid, base: "NaOH", ratio, baseConc, acidConc, aliquot };
}

/** The exact end-point volume of NaOH, cm³. */
export const endPoint = (s: TitrationSetup) => (s.acidConc * s.aliquot / 1000) * s.ratio / s.baseConc * 1000;

/** Titres within 0.10 cm³ of each other are concordant. */
export function concordant(titres: number[]): number[] {
  const t = [...titres].sort((a, b) => a - b);
  let best: number[] = [];
  for (let i = 0; i < t.length; i++) {
    const group = t.filter((x) => Math.abs(x - t[i]) <= 0.1 + 1e-9);
    if (group.length > best.length) best = group;
  }
  return best.length >= 2 ? best : [];
}
