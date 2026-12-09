/**
 * Mastery, derived from evidence on every read and never stored.
 *
 * Evidence is graded into one outcome each:
 *   success  an independent attempt that was right (score ≥ 0.7; a whole
 *            paper's single mark is coarser, so it needs ≥ 0.8)
 *   partial  half right, or right with help (help never earns a success)
 *   fail     mostly wrong (< 0.4; a whole paper < 0.5)
 *   exposure watched, read, studied: learning has started, nothing shown yet
 * Self-reported placement is kept apart and is never evidence.
 *
 * States, from the evidence:
 *   unassessed  nothing yet
 *   learning    exposure or attempts, but no success
 *   developing  a success, not yet the profile below
 *   secure      successes on two different days, at least one of them
 *               applying it (a question, not just recall)
 *   mastered    secure, and a success on an exam or unfamiliar question
 *               (0.8 or more) that had not been seen before
 *   retained    secure or mastered, and a success at least 21 days after
 *               the first: it survived a delay
 * A historical state is never taken away. Separately, `due` says when it
 * should next be reviewed (a ladder that lengthens with each spaced success),
 * and `review` is true once that day has come or after two fails in a row.
 *
 * These thresholds are this app's defaults, written down, not a validated model.
 */

export type Dimension = "exposure" | "recall" | "understanding" | "standard" | "unfamiliar" | "exam" | "self";
export type Outcome = "success" | "partial" | "fail" | "exposure" | "none";
export type State = "unassessed" | "learning" | "developing" | "secure" | "mastered" | "retained";

export interface Evidence {
  objectiveId: string;
  dimension: Dimension;
  source: string;
  ref?: string | null;
  score: number | null;
  independent: boolean;
  selfMarked: boolean;
  unseen: boolean;
  at: Date;
}

export interface Mastery {
  state: State;
  /** Due for review now (date reached, or two fails in a row after being secure). */
  review: boolean;
  due: Date | null;
  successes: number;
  /** Distinct days with a success. */
  successDays: number;
  /** Fails since the last success, newest first. */
  failStreak: number;
  lastAt: Date | null;
  lastSuccess: Date | null;
  firstSuccess: Date | null;
  exposed: boolean;
  /** Has an exam-style (exam or unfamiliar) success. */
  examSuccess: boolean;
  /** How much of the evidence is the student's own marking. */
  selfMarkedShare: number;
  attempts: number;
}

const APPLIED: ReadonlySet<Dimension> = new Set(["standard", "unfamiliar", "exam"]);
const DAY = 86_400_000;
/** Days until the next review after the nth spaced success. */
export const LADDER = [2, 5, 12, 25, 50, 100];
export const RETAIN_DAYS = 21;

/** A paper marked as one total: the mark is shared by every objective it tests. */
export const isAggregate = (e: Evidence) => e.source === "paper" && !(e.ref ?? "").includes("#q");

export function outcome(e: Evidence): Outcome {
  if (e.dimension === "self") return "none";
  if (e.dimension === "exposure" || e.score == null) return "exposure";
  const [ok, bad] = isAggregate(e) ? [0.8, 0.5] : [0.7, 0.4];
  if (!e.independent) return e.score >= ok ? "partial" : "fail";
  if (e.score >= ok) return "success";
  if (e.score < bad) return "fail";
  return "partial";
}

const dayKey = (d: Date) => Math.floor(d.getTime() / DAY);

export function mastery(list: Evidence[], now = new Date()): Mastery {
  const ev = [...list].filter((e) => e.dimension !== "self").sort((a, b) => a.at.getTime() - b.at.getTime());
  const graded = ev.map((e) => ({ e, o: outcome(e) }));
  const wins = graded.filter((g) => g.o === "success");
  const attempts = graded.filter((g) => g.o === "success" || g.o === "partial" || g.o === "fail");
  const exposed = graded.some((g) => g.o === "exposure");

  const days = new Set(wins.map((g) => dayKey(g.e.at)));
  const applied = wins.some((g) => APPLIED.has(g.e.dimension));
  const examSuccess = wins.some((g) => (g.e.dimension === "exam" || g.e.dimension === "unfamiliar") && g.e.unseen && (g.e.score ?? 0) >= 0.8);
  const firstSuccess = wins[0]?.e.at ?? null;
  const lastSuccess = wins.at(-1)?.e.at ?? null;

  let failStreak = 0;
  for (let i = attempts.length - 1; i >= 0; i--) {
    if (attempts[i].o === "fail") failStreak++;
    else if (attempts[i].o === "success") break;
  }

  /* Historical state: the best ever reached, from the whole record. */
  const secure = days.size >= 2 && applied;
  const retained = secure && !!firstSuccess && wins.some((g) => g.e.at.getTime() - firstSuccess.getTime() >= RETAIN_DAYS * DAY);
  const state: State =
    retained ? "retained"
    : secure && examSuccess ? "mastered"
    : secure ? "secure"
    : wins.length ? "developing"
    : attempts.length || exposed ? "learning"
    : "unassessed";

  /* Review: spaced successes (at least a day apart) climb the ladder. */
  let due: Date | null = null;
  if (lastSuccess) {
    let spaced = 0, prev = -Infinity;
    for (const g of wins) {
      const d = dayKey(g.e.at);
      if (d - prev >= 1) { spaced++; prev = d; }
    }
    const lastAttempt = attempts.at(-1);
    if (lastAttempt && lastAttempt.o === "fail" && lastAttempt.e.at > lastSuccess) {
      due = new Date(lastAttempt.e.at.getTime() + DAY);
    } else {
      due = new Date(lastSuccess.getTime() + LADDER[Math.min(spaced, LADDER.length) - 1] * DAY);
    }
  }
  const atLeastSecure = state === "secure" || state === "mastered" || state === "retained";
  const review = atLeastSecure && ((!!due && due.getTime() <= now.getTime()) || failStreak >= 2);

  const selfMarked = attempts.filter((g) => g.e.selfMarked).length;
  return {
    state, review, due, successes: wins.length, successDays: days.size, failStreak,
    lastAt: ev.at(-1)?.at ?? null, lastSuccess, firstSuccess, exposed, examSuccess,
    selfMarkedShare: attempts.length ? selfMarked / attempts.length : 0, attempts: attempts.length,
  };
}

export const STATE_LABEL: Record<State, string> = {
  unassessed: "Not yet assessed",
  learning: "Learning",
  developing: "Developing",
  secure: "Secure",
  mastered: "Mastered",
  retained: "Retained",
};

export const isSecure = (s: State) => s === "secure" || s === "mastered" || s === "retained";

/** Group evidence by objective and derive each one's mastery. */
export function masteryMap(all: Evidence[], now = new Date()): Map<string, Mastery> {
  const by = new Map<string, Evidence[]>();
  for (const e of all) (by.get(e.objectiveId) ?? by.set(e.objectiveId, []).get(e.objectiveId)!).push(e);
  const out = new Map<string, Mastery>();
  for (const [id, list] of by) out.set(id, mastery(list, now));
  return out;
}

export const EMPTY: Mastery = {
  state: "unassessed", review: false, due: null, successes: 0, successDays: 0, failStreak: 0,
  lastAt: null, lastSuccess: null, firstSuccess: null, exposed: false, examSuccess: false, selfMarkedShare: 0, attempts: 0,
};
