/**
 * Recall from a topic or a situation, where more than one answer is right.
 *
 * The reader recalls first, aloud or on paper, then sees everything they
 * hold on the topic (every hadith, āyah, duʿāʾ, Seerah event or sūrah linked
 * to it) and ticks what they had. Nothing is marked wrong for being a
 * different valid answer from the one the app might have expected: anything
 * linked counts. The grade comes from the ticks, by the prompt's own rule.
 *
 *   open           recall one thing about it                 any 1
 *   multiple       recall n things                           n (never more than they hold)
 *   cross          an āyah and a hadith (one of each kind)    one per kind asked
 *   contextual     a situation: what applies?                any 1
 *   comprehensive  everything in a set (a chapter, a theme)  share of the set
 */

import type { Rating } from "@/lib/arabic/srs";

export type PromptType = "open" | "multiple" | "cross" | "contextual" | "comprehensive";
export type HeldKind = "ayah" | "hadith" | "dua" | "event" | "surah" | "person";

export interface Held { ref: string; kind: HeldKind }

export interface PromptRule {
  type: PromptType;
  /** For "multiple": how many. */
  n?: number;
  /** For "cross": the kinds that must each be recalled once. */
  kinds?: HeldKind[];
}

/** The grade for what was ticked, out of what is held. */
export function gradeTicks(rule: PromptRule, held: Held[], ticked: string[]): Rating {
  const got = held.filter((h) => ticked.includes(h.ref));
  switch (rule.type) {
    case "open":
    case "contextual":
      return got.length >= 2 ? "easy" : got.length === 1 ? "good" : "again";
    case "multiple": {
      const n = Math.max(1, Math.min(rule.n ?? 3, held.length));
      if (got.length >= n) return got.length > n ? "easy" : "good";
      return got.length > 0 && got.length >= Math.ceil(n / 2) ? "hard" : "again";
    }
    case "cross": {
      const kinds = rule.kinds ?? ["ayah", "hadith"];
      const hit = kinds.filter((k) => got.some((g) => g.kind === k)).length;
      return hit === kinds.length ? "good" : hit > 0 ? "hard" : "again";
    }
    case "comprehensive": {
      if (!held.length) return "again";
      const share = got.length / held.length;
      // Checked from the top, so 100% is Easy before 80% is Good.
      if (share >= 1) return "easy";
      if (share >= 0.8) return "good";
      if (share >= 0.5) return "hard";
      return "again";
    }
  }
}

/** Whether a prompt can be asked at all: a cross prompt needs each kind held, a multiple one at least two. */
export function askable(rule: PromptRule, held: Held[]): boolean {
  if (!held.length) return false;
  if (rule.type === "cross") return (rule.kinds ?? ["ayah", "hadith"]).every((k) => held.some((h) => h.kind === k));
  if (rule.type === "multiple") return held.length >= 2;
  return true;
}

/** The wording of a prompt, from the topic's name. */
export function promptText(rule: PromptRule, name: string, held: Held[]): string {
  switch (rule.type) {
    case "open": return `What do you know about ${name}? A hadith, an āyah, a duʿāʾ, an event: anything.`;
    case "multiple": return `Recall ${Math.min(rule.n ?? 3, held.length)} things about ${name}.`;
    case "cross": return `An āyah and a hadith about ${name}.`;
    case "contextual": return `${name}: what applies?`;
    case "comprehensive": return `Everything you hold on ${name}: ${held.length} in all.`;
  }
}

/** Arabic search without ḥarakāt or letter variants, and Latin without diacritics or case. */
export function foldSearch(s: string): string {
  return s
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[ʿʾ'’`]/g, "")
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

/** Whether a topic matches a search, by any of its names. */
export function topicMatches(names: string[], q: string): boolean {
  const f = foldSearch(q);
  if (!f) return true;
  return names.some((n) => foldSearch(n).includes(f));
}
