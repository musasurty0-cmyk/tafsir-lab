/**
 * Deterministic grading for lesson quizzes and rule exercises (spec §9).
 * The server always regrades; a score sent by the browser is never trusted.
 *
 * Answers always refer to the question's canonical order (option index,
 * pair index), never to the shuffled order on screen, so a reshuffle cannot
 * change a grade.
 */
import { answerKey } from "./arabic";
import type { Question } from "./types";

export type Answer = number | string | string[] | number[] | null | undefined;

export interface QuestionResult {
  id: string;
  earned: number;      // 0..weight
  possible: number;    // weight
  correct: boolean;
  /** what the learner gave, readable */
  given: string;
  /** the expected answer, readable */
  expected: string;
  explain: string;
  /** per-part correctness for blanks, build and match */
  parts?: boolean[];
}

export interface GradeResult { results: QuestionResult[]; earned: number; possible: number; score: number }

export const PASS_MARK = 70;

const plain = (s: string) => s.replace(/\[([^\]|]+)(\|[^\]]*)?\]/g, "$1").replace(/\*\*?/g, "");

export function gradeQuestion(q: Question, a: Answer): QuestionResult {
  const w = q.weight ?? 1;
  const base = { id: q.id, possible: w, explain: "explain" in q && q.explain ? q.explain : "" };
  switch (q.type) {
    case "choice": {
      const ok = typeof a === "number" && a === q.answer;
      return { ...base, earned: ok ? w : 0, correct: ok, given: typeof a === "number" && q.options[a] !== undefined ? plain(q.options[a]) : "", expected: plain(q.options[q.answer]) };
    }
    case "blanks": {
      const given = Array.isArray(a) ? (a as unknown[]).map((x) => (typeof x === "string" ? x : "")) : [];
      const parts = q.blanks.map((acc, i) => !!given[i] && acc.some((x) => answerKey(x, true) === answerKey(given[i], true)));
      const n = parts.filter(Boolean).length;
      return { ...base, earned: (w * n) / q.blanks.length, correct: n === q.blanks.length, parts, given: given.join(" · "), expected: q.blanks.map((b) => b[0]).join(" · ") };
    }
    case "build": {
      const given = Array.isArray(a) ? (a as unknown[]).filter((x): x is string => typeof x === "string") : [];
      const accepted = [q.words, ...(q.accept ?? [])];
      const g = answerKey(given.join(" "), true);
      const ok = accepted.some((ws) => answerKey(ws.join(" "), true) === g);
      // partial credit: words in the right place against the main order
      const parts = q.words.map((wd, i) => given[i] !== undefined && answerKey(given[i], true) === answerKey(wd, true));
      const earned = ok ? w : (w * parts.filter(Boolean).length) / q.words.length / 2;
      return { ...base, earned, correct: ok, parts, given: given.join(" "), expected: q.words.join(" ") };
    }
    case "match": {
      // a[i] = index of the English matched to Arabic i (canonical), or -1
      const given = Array.isArray(a) ? (a as unknown[]).map((x) => (typeof x === "number" ? x : -1)) : [];
      const parts = q.pairs.map((_, i) => given[i] === i);
      const n = parts.filter(Boolean).length;
      return {
        ...base, earned: (w * n) / q.pairs.length, correct: n === q.pairs.length, parts,
        given: q.pairs.map((p, i) => `${p[0]} = ${given[i] >= 0 && q.pairs[given[i]] ? q.pairs[given[i]][1] : "?"}`).join(", "),
        expected: q.pairs.map((p) => `${p[0]} = ${p[1]}`).join(", "),
      };
    }
    case "type": {
      const g = typeof a === "string" ? a : "";
      const ok = !!g.trim() && q.accept.some((x) => answerKey(x, !!q.marks) === answerKey(g, !!q.marks));
      return { ...base, earned: ok ? w : 0, correct: ok, given: g, expected: q.accept[0] };
    }
    case "tokens": {
      const given = Array.isArray(a) ? [...new Set((a as unknown[]).filter((x): x is number => typeof x === "number"))].sort((x, y) => x - y) : [];
      const want = [...q.answer].sort((x, y) => x - y);
      const ok = given.length === want.length && given.every((x, i) => x === want[i]);
      return { ...base, earned: ok ? w : 0, correct: ok, given: given.join(","), expected: want.join(",") };
    }
  }
}

export function grade(questions: Question[], answers: Record<string, Answer>): GradeResult {
  const results = questions.map((q) => gradeQuestion(q, answers[q.id]));
  const earned = results.reduce((s, r) => s + r.earned, 0);
  const possible = results.reduce((s, r) => s + r.possible, 0);
  const score = possible > 0 ? Math.max(0, Math.min(100, Math.round((1000 * earned) / possible) / 10)) : 0;
  return { results, earned, possible, score };
}

/** Which questions have no answer yet (Submit explains and focuses the first). */
export function unanswered(questions: Question[], answers: Record<string, Answer>): string[] {
  return questions.filter((q) => {
    const a = answers[q.id];
    if (a === null || a === undefined || a === "") return true;
    if (q.type === "blanks") return !Array.isArray(a) || (a as unknown[]).length < q.blanks.length || (a as unknown[]).some((x) => !x);
    if (q.type === "build") return !Array.isArray(a) || (a as unknown[]).length === 0;
    if (q.type === "match") return !Array.isArray(a) || (a as number[]).length < q.pairs.length || (a as number[]).some((x) => x < 0);
    if (q.type === "tokens") return !Array.isArray(a) || (a as unknown[]).length === 0;
    if (q.type === "type") return typeof a !== "string" || !a.trim();
    return false;
  }).map((q) => q.id);
}

// ── Stable shuffles ────────────────────────────────────────────────────────

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** A permutation of 0..n-1 fixed by the seed (attempt id + question id). */
export function stableOrder(n: number, seed: string): number[] {
  let x = hash(seed) || 1;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}
