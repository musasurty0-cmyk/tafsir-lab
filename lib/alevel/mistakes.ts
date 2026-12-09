/**
 * Why marks were lost: the categories the student picks from after marking a
 * question. Picked, never guessed: the app does not diagnose an error from
 * an answer it cannot read.
 */

export interface Category { id: string; label: string }

const GENERAL: Category[] = [
  { id: "knowledge", label: "Didn't know it" },
  { id: "concept", label: "Misunderstood the idea" },
  { id: "method", label: "Wrong method" },
  { id: "misread", label: "Misread the question" },
  { id: "terminology", label: "Wrong or missing terms" },
  { id: "incomplete", label: "Incomplete answer" },
  { id: "careless", label: "Careless slip" },
  { id: "units", label: "Units" },
  { id: "calculation", label: "Calculation error" },
  { id: "time", label: "Ran out of time" },
];

const BY_SUBJECT: Record<string, Category[]> = {
  maths: [
    { id: "algebra", label: "Algebra slip" },
    { id: "sign", label: "Sign error" },
    { id: "indices", label: "Index laws" },
    { id: "setup", label: "Set it up wrong" },
    { id: "rounding", label: "Rounding or accuracy" },
    { id: "missing-solution", label: "Missed a solution" },
    { id: "reasoning", label: "Reasoning not shown" },
  ],
  chemistry: [
    { id: "mole-ratio", label: "Mole ratio" },
    { id: "unit-conversion", label: "Unit conversion" },
    { id: "reagent", label: "Reagent or conditions" },
    { id: "observation", label: "Observation" },
    { id: "mechanism", label: "Mechanism" },
    { id: "equation", label: "Equation or charge" },
  ],
  biology: [
    { id: "causal-link", label: "Missing a causal link" },
    { id: "structures", label: "Mixed up structures" },
    { id: "order", label: "Process in the wrong order" },
    { id: "comparison", label: "Comparison not made" },
    { id: "evaluation", label: "Weak evaluation" },
    { id: "data", label: "Misread the data" },
    { id: "context", label: "Not applied to the context" },
  ],
};

export function categories(subject: string): Category[] {
  return [...(BY_SUBJECT[subject] ?? []), ...GENERAL];
}

export function categoryLabel(id: string): string {
  for (const list of [GENERAL, ...Object.values(BY_SUBJECT)]) {
    const c = list.find((x) => x.id === id);
    if (c) return c.label;
  }
  return id;
}

export const isCategory = (subject: string, id: unknown) => typeof id === "string" && categories(subject).some((c) => c.id === id);
