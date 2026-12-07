/**
 * Rapid placement: say, item by item, how well you already know a
 * collection, and the review queue starts from there instead of from zero.
 *
 * What is said here only sets where each card STARTS in the schedule. It is
 * never counted as evidence: a placed card has no successes until it is
 * answered, so "memorised now" still has to be shown in review before the
 * hadith counts as memorised.
 */

import { WAIT, TOP } from "@/lib/arabic/srs";
import type { CardKind } from "./levels";

export const PLACEMENTS = ["never", "recognise", "meaning", "memorised_before", "memorised_now"] as const;
export type Placement = (typeof PLACEMENTS)[number];

export const PLACEMENT_LABEL: Record<Placement, string> = {
  never:            "Never come across it",
  recognise:        "I recognise it and know its meaning",
  meaning:          "I can recall what it says",
  memorised_before: "Memorised once, needs revising",
  memorised_now:    "I know it by heart",
};

const RECOGNITION: ReadonlySet<CardKind> = new Set(["recognise", "meaning"]);

/** The box each card starts in. 0 is new: it waits its turn among the day's new cards. */
export function startBox(p: Placement, kind: CardKind): number {
  switch (p) {
    case "never":            return 0;
    case "recognise":        return RECOGNITION.has(kind) ? 3 : 0;
    case "meaning":          return RECOGNITION.has(kind) ? 3 : kind === "topic" ? 2 : 0;
    case "memorised_before": return 2;
    case "memorised_now":    return 3;
  }
}

/** When a placed card is first due: a new card now; a placed one after its box's wait,
 *  spread over a few days so 42 placements do not all fall due at once. */
export function startDue(box: number, now: number, spreadIndex: number): number {
  if (box === 0) return now;
  const wait = WAIT[Math.min(TOP, box)];
  return now + Math.round(wait * (0.5 + ((spreadIndex * 7919) % 100) / 100));
}

/** What a placement suggests aiming for, when the reader has not chosen. */
export function suggestedIntent(p: Placement): "familiar" | "recall" | "memorised" {
  return p === "memorised_before" || p === "memorised_now" ? "memorised" : "familiar";
}
