"use client";

/**
 * The interactives notes can embed, loaded only when a page uses them. The
 * laboratory's modules come in whole; their tests record evidence just as
 * they do in the laboratory.
 */

import dynamic from "next/dynamic";
import { useCallback } from "react";
import type { WidgetName } from "@/lib/alevel/notes/widget-names";
import { key } from "../words";

type P = { props: Record<string, unknown>; onResult: (r: { objective: string; correct: boolean }[]) => void };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const load = (f: () => Promise<{ default: React.ComponentType<any> }>) => dynamic(f, { ssr: false, loading: () => <div className="ax-widget-loading" /> }) as React.ComponentType<P>;

const W: Record<WidgetName, { lab?: string; C: React.ComponentType<P> }> = {
  "energy-profile": { C: load(() => import("./w/EnergyProfile")) },
  "boltzmann": { C: load(() => import("./w/Boltzmann")) },
  "calorimeter": { C: load(() => import("./w/Calorimeter")) },
  "bond-enthalpy": { C: load(() => import("./w/BondEnthalpy")) },
  "hess-cycle": { C: load(() => import("./w/HessCycle")) },
  "collisions": { C: load(() => import("./w/Collisions")) },
  "rate-tangent": { C: load(() => import("./w/RateTangent")) },
  "pi-bond": { C: load(() => import("./w/PiBond")) },
  "ez-isomer": { C: load(() => import("./w/EZIsomer")) },
  "mechanism": { C: load(() => import("./w/Mechanism")) },
  "polymer": { C: load(() => import("./w/Polymer")) },
  "sa-volume": { C: load(() => import("./w/SAVolume")) },
  "heart-cycle": { C: load(() => import("./w/HeartCycle")) },
  "correlation": { C: load(() => import("./w/Correlation")) },
  "condensation": { C: load(() => import("./w/Condensation")) },
  "bmi": { C: load(() => import("./w/BMI")) },
  "membrane": { C: load(() => import("./w/Membrane")) },
  "transcribe": { C: load(() => import("./w/Transcribe")) },
  "replication": { C: load(() => import("./w/Replication")) },
  "punnett": { C: load(() => import("./w/Punnett")) },
  "plot": { C: load(() => import("./w/Plot")) },
  "pascal": { C: load(() => import("./w/Pascal")) },
  "moles": { C: load(() => import("./w/Moles")) },
  "mass-spectrum": { C: load(() => import("./w/MassSpectrum")) },
  "orbitals": { C: load(() => import("./w/Orbitals")) },
  "dot-cross": { C: load(() => import("./w/DotCross")) },
  "alkane-bp": { C: load(() => import("./w/AlkaneBP")) },
  "suvat": { C: load(() => import("./w/Suvat")) },
  "stats": { C: load(() => import("./w/Stats")) },
  "redox": { C: load(() => import("./w/Redox")) },
  "ionisation": { C: load(() => import("./w/Ionisation")) },
  "melting-points": { C: load(() => import("./w/MeltingPoints")) },
  "halides": { C: load(() => import("./w/Halides")) },
  "cell": { C: load(() => import("./w/Cell")) },
  "mitosis": { C: load(() => import("./w/Mitosis")) },
  "lac-operon": { C: load(() => import("./w/LacOperon")) },
  "polygenic": { C: load(() => import("./w/Polygenic")) },
  "unit-circle": { C: load(() => import("./w/UnitCircle")) },
  "vectors": { C: load(() => import("./w/Vectors")) },
  "binomial": { C: load(() => import("./w/Binomial")) },
  "ir": { C: load(() => import("./w/IR")) },
  "synthesis-map": { C: load(() => import("./w/SynthesisMap")) },
  "diversity": { C: load(() => import("./w/Diversity")) },
  "hardy-weinberg": { C: load(() => import("./w/HardyWeinberg")) },
  "selection": { C: load(() => import("./w/Selection")) },
  "gradient-sketch": { C: load(() => import("./w/GradientSketch")) },
  "optimise": { C: load(() => import("./w/Optimise")) },
  "lab-tangent": { lab: "tangent", C: load(() => import("../lab/LabTangent")) },
  "lab-shapes": { lab: "shapes", C: load(() => import("../lab/LabShapes")) },
  "lab-titration": { lab: "titration", C: load(() => import("../lab/LabTitration")) },
  "lab-equilibrium": { lab: "equilibrium", C: load(() => import("../lab/LabEquilibrium")) },
  "lab-enzymes": { lab: "enzymes", C: load(() => import("../lab/LabEnzymes")) },
};

export default function Widget({ name, props, workspaceId }: { name: string; props: Record<string, unknown>; workspaceId: string }) {
  const w = W[name as WidgetName];
  const onResult = useCallback(async (results: { objective: string; correct: boolean }[]) => {
    if (!w?.lab) return;
    await fetch(`/api/workspaces/${workspaceId}/alevel/lab`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module: w.lab, results, idem: key() }),
    }).catch(() => {});
  }, [w, workspaceId]);
  if (!w) return null;
  return <w.C props={props} onResult={onResult} />;
}
