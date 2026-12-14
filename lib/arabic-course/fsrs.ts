/**
 * Review scheduling for the Arabic course (decision D5) and the word status
 * policy (D6).
 *
 * The schedule is FSRS as implemented by ts-fsrs (pinned in package-lock). We
 * only map our three buttons onto its ratings and store its card fields; no
 * interval is computed here. Fuzz is off so the same history always gives the
 * same due date, which keeps the tests deterministic.
 */
import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card as FsrsCard, type Grade } from "ts-fsrs";

export const RETENTION = 0.9;
export const ALGORITHM = "ts-fsrs@5.4.2 r0.90";

/** Our grades: the three buttons (and keys 1/2/3, swipe left/right). */
export type Grade3 = 1 | 2 | 3; // again | hard | good
export const GRADE_NAME: Record<Grade3, string> = { 1: "Again", 2: "Hard", 3: "Good" };
const TO_RATING: Record<Grade3, Grade> = { 1: Rating.Again, 2: Rating.Hard, 3: Rating.Good };

export interface CardState {
  due: Date;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: number; // 0 new, 1 learning, 2 review, 3 relearning
  lastReview: Date | null;
  lastRating: number | null;
  goodDates: string[];
}

const scheduler = (retention = RETENTION) => fsrs(generatorParameters({ request_retention: retention, enable_fuzz: false }));

export function newCard(now: Date): CardState {
  return fromFsrs(createEmptyCard(now), null, []);
}

function toFsrs(c: CardState): FsrsCard {
  return {
    due: c.due, stability: c.stability, difficulty: c.difficulty, elapsed_days: c.elapsedDays,
    scheduled_days: c.scheduledDays, learning_steps: c.learningSteps, reps: c.reps, lapses: c.lapses,
    state: c.state as State, last_review: c.lastReview ?? undefined,
  };
}

function fromFsrs(f: FsrsCard, lastRating: number | null, goodDates: string[]): CardState {
  return {
    due: f.due, stability: f.stability, difficulty: f.difficulty, elapsedDays: f.elapsed_days,
    scheduledDays: f.scheduled_days, learningSteps: f.learning_steps, reps: f.reps, lapses: f.lapses,
    state: f.state, lastReview: f.last_review ?? null, lastRating, goodDates,
  };
}

/**
 * Apply one scheduled review. `localDate` is the learner's date at the moment
 * of review; a passing grade adds it to goodDates (once), which the mastered
 * rule reads.
 */
export function review(c: CardState, grade: Grade3, now: Date, localDate: string, retention = RETENTION): CardState {
  const next = scheduler(retention).next(toFsrs(c), now, TO_RATING[grade]).card;
  const goodDates = grade >= 2 && !c.goodDates.includes(localDate) ? [...c.goodDates, localDate] : c.goodDates;
  return fromFsrs(next, grade, goodDates);
}

/** What each button would do, for the "next review" hint on the grade buttons. */
export function preview(c: CardState, now: Date, retention = RETENTION): Record<Grade3, Date> {
  const s = scheduler(retention);
  return {
    1: s.next(toFsrs(c), now, Rating.Again).card.due,
    2: s.next(toFsrs(c), now, Rating.Hard).card.due,
    3: s.next(toFsrs(c), now, Rating.Good).card.due,
  };
}

export const isDue = (c: { due: Date }, now: Date) => c.due.getTime() <= now.getTime();

// ── Status (D6) ────────────────────────────────────────────────────────────

export type WordStatus = "new" | "needs_practice" | "learning" | "mastered";
export const MASTER_STABILITY = 21;

/**
 * A word's status is its latest grade, as in the reference app (owner's recording, 14 Dec 2026:
 * ten Good answers gave "10 Mastered" in one session). Good = mastered, Hard = learning,
 * Again = needs practice, never graded = new. When a word comes back is still FSRS's schedule;
 * only the label follows the last answer.
 */
export function statusOf(c: Pick<CardState, "reps" | "state" | "lastRating" | "stability" | "goodDates"> | null): WordStatus {
  if (!c || c.reps === 0) return "new";
  if (c.lastRating === 1) return "needs_practice";
  if (c.lastRating === 2) return "learning";
  return "mastered";
}

/**
 * The 0–100 bar on word rows: 0 when new, 100 once the last answer was Good (the reference's
 * rows read 0% then 100%), and in between it follows FSRS stability toward three weeks.
 */
export function learningScore(c: Parameters<typeof statusOf>[0]): number {
  const st = statusOf(c);
  if (st === "new" || !c) return 0;
  if (st === "mastered") return 100;
  return Math.max(1, Math.min(95, Math.round((100 * c.stability) / MASTER_STABILITY)));
}

export const STATUS_LABEL: Record<WordStatus, string> = {
  new: "New", needs_practice: "Needs practice", learning: "Learning", mastered: "Mastered",
};
