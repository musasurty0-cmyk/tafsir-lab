/**
 * Grades from the boards' published grade boundaries, and only from them.
 *
 * A grade is given for an official past paper marked out of its real total,
 * against the boundaries of the series that paper was sat in: each paper's
 * own (Pearson's notional component boundaries, OCR's component
 * boundaries), and the qualification's overall boundaries when all its
 * papers from one series have been done. Topic tests, booklets, flashcards
 * and time spent never produce a grade.
 *
 * The estimate is cautious by design: it says how many papers it rests on,
 * how recent they are, whether any were seen before or done with help, and
 * gives "not enough evidence" below two independent papers.
 */

export const GRADES = ["A*", "A", "B", "C", "D", "E"] as const;
export type Grade = (typeof GRADES)[number] | "U";
export interface Row { max: number; "A*": number; A: number; B: number; C: number; D: number; E: number; name?: string }
export interface Series { overall?: Row; papers?: Record<string, Row> }
export type Boundaries = Record<string, Record<string, Series>>; // qual → series ("2024-06") → rows

export const QUAL: Record<string, string> = { biology: "9BN0", chemistry: "H432", maths: "9MA0" };

export function seriesLabel(s: string): string {
  const [y, m] = s.split("-");
  return `${m === "11" ? "November" : "June"} ${y}`;
}

/** The grade a mark earns on a row, and how far it is from the next grade up. */
export function gradeFor(row: Row, mark: number): { grade: Grade; toNext: number | null; next: Grade | null } {
  for (let i = 0; i < GRADES.length; i++) {
    const g = GRADES[i];
    if (mark >= row[g]) return { grade: g, next: i > 0 ? GRADES[i - 1] : null, toNext: i > 0 ? row[GRADES[i - 1]] - mark : null };
  }
  return { grade: "U", next: "E", toNext: row.E - mark };
}

/** A grade as a number, for averaging: A* = 6 … E = 1, U = 0. */
export const gradeScore = (g: Grade) => (g === "U" ? 0 : 6 - GRADES.indexOf(g));
export const scoreGrade = (n: number): Grade => (n < 0.5 ? "U" : GRADES[Math.max(0, Math.min(5, 6 - Math.round(n)))]);

export interface OfficialAttempt {
  id: string; subject: string; series: string; paper: string; marks: number; maxMarks: number;
  at: Date; unseen: boolean; assisted: boolean;
}

export interface PaperResult extends OfficialAttempt { grade: Grade; toNext: number | null; next: Grade | null; aStarGap: number; boundary: Row | null }

/** Grade each official paper against its own series' boundaries; null where they aren't published. */
export function gradePapers(list: OfficialAttempt[], b: Boundaries): PaperResult[] {
  const out: PaperResult[] = [];
  for (const a of list) {
    const row = b[QUAL[a.subject]]?.[a.series]?.papers?.[a.paper] ?? null;
    if (!row || row.max !== a.maxMarks) continue;
    const g = gradeFor(row, a.marks);
    out.push({ ...a, ...g, aStarGap: row["A*"] - a.marks, boundary: row });
  }
  return out;
}

/** All of a qualification's papers from one series: the real overall grade. */
export function fullSets(results: PaperResult[], b: Boundaries): { series: string; total: number; max: number; grade: Grade; toNext: number | null; next: Grade | null }[] {
  const bySeries = new Map<string, PaperResult[]>();
  for (const r of results) bySeries.set(r.series, [...(bySeries.get(r.series) ?? []), r]);
  const out = [];
  for (const [series, rs] of bySeries) {
    const s = b[QUAL[rs[0].subject]]?.[series];
    const papers = Object.keys(s?.papers ?? {});
    if (!s?.overall || !papers.length || !papers.every((p) => rs.some((r) => r.paper === p))) continue;
    /* The latest attempt at each paper. */
    const latest = papers.map((p) => rs.filter((r) => r.paper === p).sort((x, y) => y.at.getTime() - x.at.getTime())[0]);
    const total = latest.reduce((n, r) => n + r.marks, 0), max = latest.reduce((n, r) => n + r.maxMarks, 0);
    if (max !== s.overall.max) continue;
    out.push({ series, total, max, ...gradeFor(s.overall, total) });
  }
  return out;
}

export interface Estimate {
  status: "none" | "thin" | "provisional";
  grade: Grade | null;
  basedOn: number;
  independent: number;
  sinceDays: number | null;
  note: string;
  weakest: { paper: string; series: string; aStarGap: number } | null;
}

/**
 * A provisional estimate from the most recent independent, unseen papers
 * (up to six from the last 120 days), by the average of their grades. Fewer
 * than two such papers: not enough evidence, and it says so.
 */
export function estimate(results: PaperResult[], now = new Date()): Estimate {
  const recent = results
    .filter((r) => now.getTime() - r.at.getTime() <= 120 * 86_400_000)
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  const usable = recent.filter((r) => r.unseen && !r.assisted).slice(0, 6);
  const sinceDays = recent[0] ? Math.round((now.getTime() - recent[0].at.getTime()) / 86_400_000) : null;
  const weakest = usable.length ? [...usable].sort((a, b) => b.aStarGap - a.aStarGap)[0] : null;
  const w = weakest ? { paper: weakest.paper, series: weakest.series, aStarGap: weakest.aStarGap } : null;
  if (!results.length) return { status: "none", grade: null, basedOn: 0, independent: 0, sinceDays, weakest: null, note: "Log an official past paper, marked out of its real total, to see a grade." };
  if (usable.length < 2) {
    return { status: "thin", grade: null, basedOn: recent.length, independent: usable.length, sinceDays, weakest: w,
      note: `Not enough evidence yet: an estimate needs at least two recent official papers done unseen and without help (${usable.length} so far).` };
  }
  const avg = usable.reduce((n, r) => n + gradeScore(r.grade), 0) / usable.length;
  return { status: "provisional", grade: scoreGrade(avg), basedOn: recent.length, independent: usable.length, sinceDays, weakest: w,
    note: `Provisional, from ${usable.length} official ${usable.length === 1 ? "paper" : "papers"} done unseen in the last four months. Boundaries change every series; this isn't a prediction of the real grade.` };
}
