/**
 * Where a piece of knowledge stands as a source, shown on everything in the
 * literacy workspace so the reader's own understanding never reads with the
 * authority of a text (owner's review, 6 Dec 2026).
 */

export type SourceStatus =
  | "primary"     // a hadith matn or an āyah, from a named collection or the Mushaf
  | "commentary"  // a tafsīr or a scholar's explanation, attributed
  | "notes"       // study notes from a lecture or book, attributed to the resource
  | "personal"    // the reader's own understanding
  | "pending"     // captured, not yet checked against its source
  | "equivalent"; // another wording of a narration held elsewhere, linked, not merged

export const STATUS_LABEL: Record<SourceStatus, string> = {
  primary:    "Primary text",
  commentary: "Commentary",
  notes:      "Study notes",
  personal:   "Your note",
  pending:    "Not yet checked",
  equivalent: "Another wording",
};

/** What can be captured in a line. */
export const CAPTURE_KINDS = ["hadith", "ayah", "dua", "person", "event", "concept", "question"] as const;
export type CaptureKind = (typeof CAPTURE_KINDS)[number];

export const CAPTURE_LABEL: Record<CaptureKind, string> = {
  hadith: "Hadith", ayah: "Āyah", dua: "Duʿāʾ", person: "Person", event: "Event", concept: "Concept", question: "Question",
};

/** A text heard in a lecture is not a text checked against its source: a
 *  captured hadith, duʿāʾ or āyah waits as pending, and makes no review cards,
 *  until it is matched to a collection entry or the Mushaf. */
export function captureStatus(kind: CaptureKind | null, fromResource: boolean): SourceStatus {
  if (kind === "hadith" || kind === "dua" || kind === "ayah") return "pending";
  return fromResource ? "notes" : "personal";
}
