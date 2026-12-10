/** The interactives notes can embed (components/workspace/alevel/notes/widgets.tsx), and the objectives a widget's own test may record to. */
export const WIDGETS = [
  "energy-profile", "boltzmann", "calorimeter", "bond-enthalpy", "hess-cycle", "collisions", "rate-tangent",
  "pi-bond", "ez-isomer", "mechanism", "polymer",
  "sa-volume", "heart-cycle", "correlation", "condensation", "bmi", "membrane", "transcribe", "replication", "punnett",
  "plot", "pascal", "moles", "mass-spectrum", "orbitals", "dot-cross", "alkane-bp", "suvat", "stats", "redox", "ionisation", "melting-points", "halides",
  "cell", "mitosis", "lac-operon", "polygenic", "unit-circle", "vectors", "binomial", "ir", "synthesis-map", "diversity", "hardy-weinberg", "selection", "gradient-sketch", "optimise",
  "lab-tangent", "lab-shapes", "lab-titration", "lab-equilibrium", "lab-enzymes",
] as const;
export type WidgetName = (typeof WIDGETS)[number];
