/**
 * getVisibleChips: the one gate deciding which grammar chips a learner sees on
 * a word (spec §13). A chip shows when its rule stage is done, or as a preview
 * while the current lesson teaches it, or (marked) when the learner has turned
 * on advanced analysis. Previews and advanced views never count as learning.
 */
import { CATEGORY_ORDER, CHIP } from "./chips";
import type { ChipDef } from "./types";

export interface ChipProgress {
  /** "r<n>@<k>" for every rule stage the learner has completed */
  stagesDone: Set<string>;
}

export interface ChipContext {
  /** rule stages taught in the lesson being read right now: shown as previews */
  teaching?: string[];
  /** "Show advanced analysis" */
  advanced?: boolean;
}

export interface VisibleChip { def: ChipDef; mode: "known" | "preview" | "advanced" }

export function stageKey(rule: number, stage = 1) { return `r${rule}@${stage}`; }

/** Contradictory pairs: never show both. */
const EXCLUSIVE: [string, string][] = [["masc", "fem"], ["sing", "pl"], ["sing", "dual"], ["dual", "pl"], ["marifa", "nakira"], ["marfu", "mansub"], ["marfu", "majrur"], ["mansub", "majrur"]];

export function getVisibleChips(ids: string[] | undefined, progress: ChipProgress, ctx: ChipContext = {}): VisibleChip[] {
  if (!ids?.length) return [];
  const teaching = new Set(ctx.teaching ?? []);
  const seen = new Set<string>();
  const out: VisibleChip[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const def = CHIP.get(id);
    if (!def) continue; // unknown ids are dropped, never shown as invented labels
    if (EXCLUSIVE.some(([a, b]) => (id === a && seen.has(b)) || (id === b && seen.has(a)))) continue; // the builder reports these
    const key = stageKey(def.rule, def.stage ?? 1);
    const mode: VisibleChip["mode"] | null =
      def.rule === 0 || progress.stagesDone.has(key) ? "known"
      : teaching.has(key) ? "preview"
      : ctx.advanced ? "advanced"
      : null;
    if (mode) out.push({ def, mode });
  }
  return out.sort((x, y) => CATEGORY_ORDER.indexOf(x.def.category) - CATEGORY_ORDER.indexOf(y.def.category));
}

/** Chips a rule unlocks at a given stage: what a lesson's results can announce. */
export function chipsUnlockedBy(rule: number, stage = 1): ChipDef[] {
  return [...CHIP.values()].filter((d) => d.rule === rule && (d.stage ?? 1) === stage);
}

/** Contradictory or unknown chip ids on one token: the content builder fails on any. */
export function chipProblems(ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) if (!CHIP.has(id)) out.push(`unknown chip ${id}`);
  for (const [a, b] of EXCLUSIVE) if (ids.includes(a) && ids.includes(b)) out.push(`contradictory chips ${a}/${b}`);
  return out;
}
