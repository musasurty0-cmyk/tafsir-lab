import { describe, expect, it } from "vitest";
import { index, type Curriculum, type Objective } from "./curriculum";
import { mastery, masteryMap, type Evidence } from "./mastery";
import { EMPTY_SCHOOL, asSchool, nextUnits, objectiveStatus, unitStatus, type School, type Teacher } from "./school";
import { candidates, keepsTopic, plan, DEFAULT_PREFS, type Prefs } from "./scheduler";
import type { Resource } from "./resources";

const DAY = 86_400_000;
const NOW = new Date("2026-12-09T17:00:00Z");
const ago = (d: number) => new Date(NOW.getTime() - d * DAY);

const obj = (id: string, unit: string, minutes = 20): Objective => ({ id, unit, code: id, text: `Objective ${id}`, points: [], year: 1, minutes, kind: "knowledge" });

/* Chemistry: three units in one stream. Maths: two units in pure. */
const C: Curriculum = {
  v: 1, built: "test", examYear: 2028, tests: {},
  subjects: [
    {
      id: "chemistry", name: "Chemistry", qual: "H432", board: "OCR", title: "", version: "", sourceUrl: null, retrieved: "",
      streams: [{ id: "chemistry", name: "Chemistry", units: ["c1", "c2", "c3"] }],
      units: [
        { id: "c1", code: "2.1.1", title: "Atoms", year: 1, stream: "chemistry" },
        { id: "c2", code: "2.1.3", title: "Amount of substance", year: 1, stream: "chemistry" },
        { id: "c3", code: "2.2.2", title: "Bonding", year: 1, stream: "chemistry" },
      ],
      objectives: [obj("c1a", "c1"), obj("c1b", "c1"), obj("c2a", "c2"), obj("c2b", "c2"), obj("c3a", "c3")],
      practicals: [],
    },
    {
      id: "maths", name: "Maths", qual: "9MA0", board: "Pearson", title: "", version: "", sourceUrl: null, retrieved: "",
      streams: [{ id: "pure", name: "Pure", units: ["m1", "m2"] }],
      units: [
        { id: "m1", code: "Pure 1", title: "Indices", year: 1, stream: "pure" },
        { id: "m2", code: "Pure 12", title: "Differentiation", year: 1, stream: "pure" },
      ],
      objectives: [obj("m1a", "m1", 40), obj("m2a", "m2", 40), obj("m2b", "m2", 40)],
      practicals: [],
    },
  ],
  edges: [
    { from: "c2a", to: "c2b", kind: "essential" },
    { from: "m1a", to: "m2a", kind: "essential" },
  ],
};
const ix = index(C);

const ev = (objectiveId: string, score: number | null, daysAgo: number, more: Partial<Evidence> = {}): Evidence => ({
  objectiveId, dimension: score == null ? "exposure" : "standard", source: "check", score,
  independent: true, selfMarked: false, unseen: true, at: ago(daysAgo), ...more,
});

const school = (s: Partial<School>): School => ({ ...EMPTY_SCHOOL, teachers: {}, units: {}, assessments: [], ...s });
const T = (unit: string, id = "a"): Teacher => ({ id, name: "", unit, next: null });

const paper = (id: string, objectives: string[], minutes = 60): Resource => ({
  id, kind: "paper", title: id, subject: "chemistry", objectives, units: [], marks: 50, minutes, pages: null, questions: null,
  files: [], provenance: "", answers: true, paperQuestions: null,
});
const byObj = (list: Resource[]) => {
  const m = new Map<string, Resource[]>();
  for (const r of list) for (const id of r.objectives) (m.get(id) ?? m.set(id, []).get(id)!).push(r);
  return m;
};

const run = (s: School, evidence: Evidence[], prefs: Partial<Prefs> = {}, res: Resource[] = []) =>
  ({ ix, school: s, mastery: masteryMap(evidence, NOW), resources: byObj(res), prefs: { ...DEFAULT_PREFS, ...prefs }, now: NOW });

describe("mastery", () => {
  it("watching a video is exposure, never mastery", () => {
    expect(mastery([ev("x", null, 1)], NOW).state).toBe("learning");
  });
  it("an answer reached with help is not a success", () => {
    const m = mastery([ev("x", 1, 3, { independent: false }), ev("x", 1, 1, { independent: false })], NOW);
    expect(m.successes).toBe(0);
    expect(m.state).toBe("learning");
  });
  it("one success is developing; two on different days, one applied, is secure", () => {
    expect(mastery([ev("x", 0.9, 1)], NOW).state).toBe("developing");
    expect(mastery([ev("x", 0.9, 3), ev("x", 0.8, 1)], NOW).state).toBe("secure");
    expect(mastery([ev("x", 0.9, 1), ev("x", 0.8, 1)], NOW).state).toBe("developing");
    expect(mastery([ev("x", 0.9, 3, { dimension: "recall" }), ev("x", 0.8, 1, { dimension: "recall" })], NOW).state).toBe("developing");
  });
  it("an unseen exam question at 0.8+ makes it mastered; a seen one does not", () => {
    expect(mastery([ev("x", 0.9, 3), ev("x", 0.85, 1, { dimension: "exam" })], NOW).state).toBe("mastered");
    expect(mastery([ev("x", 0.9, 3), ev("x", 0.85, 1, { dimension: "exam", unseen: false })], NOW).state).toBe("secure");
  });
  it("a success three weeks after the first is retained", () => {
    expect(mastery([ev("x", 0.9, 30), ev("x", 0.8, 28), ev("x", 0.8, 2)], NOW).state).toBe("retained");
  });
  it("a whole paper's single mark needs 0.8 to count", () => {
    const p = (score: number) => mastery([ev("x", score, 1, { source: "paper", dimension: "exam", ref: "paper:t" })], NOW).successes;
    expect(p(0.75)).toBe(0);
    expect(p(0.82)).toBe(1);
  });
  it("review comes due on the ladder, and two fails make it due at once without losing the level", () => {
    const secure = [ev("x", 0.9, 10), ev("x", 0.8, 9)];
    const m = mastery(secure, NOW);
    expect(m.state).toBe("secure");
    expect(m.review).toBe(true); // second spaced success → 5 days, long past
    const failed = mastery([...secure, ev("x", 0.1, 2), ev("x", 0.2, 1)], NOW);
    expect(failed.state).toBe("secure");
    expect(failed.failStreak).toBe(2);
    expect(failed.review).toBe(true);
  });
  it("self-reported placement is never evidence", () => {
    expect(mastery([ev("x", 1, 1, { dimension: "self" })], NOW).state).toBe("unassessed");
  });
});

describe("school", () => {
  it("each teacher's topic is current, in any order; nothing else is assumed", () => {
    const s = school({ teachers: { chemistry: [T("c3"), T("c1")] } });
    expect(unitStatus(ix, s, "c3")).toBe("current");
    expect(unitStatus(ix, s, "c1")).toBe("current");
    expect(unitStatus(ix, s, "c2")).toBe("unsure");
  });
  it("marking a unit wins, and evidence is untouched by it", () => {
    const s = school({ teachers: { chemistry: [T("c2")] }, units: { c1: "missed", c3: "taught" } });
    expect(unitStatus(ix, s, "c1")).toBe("missed");
    expect(objectiveStatus(ix, s, "c3a")).toBe("taught");
  });
  it("gets ahead on what the teacher does next, or the next uncovered topic", () => {
    expect(nextUnits(ix, C.subjects[0], school({ teachers: { chemistry: [{ ...T("c1"), next: "c3" }] } }), 1)).toEqual(["c3"]);
    expect(nextUnits(ix, C.subjects[0], school({ teachers: { chemistry: [T("c1")] }, units: { c2: "taught" } }), 1)).toEqual(["c3"]);
  });
  it("reads the first version's one-class-per-stream positions", () => {
    const s = asSchool({ v: 1, streams: { chemistry: { unit: "c2", confirmed: true }, pure: { unit: "m1" } }, units: { c1: "missed" }, assessments: [] });
    expect(s.teachers.chemistry[0].unit).toBe("c2");
    expect(s.teachers.maths[0].unit).toBe("m1");
    expect(s.units.c1).toBe("missed");
  });
});

describe("scheduler", () => {
  it("asks where school is before anything else", () => {
    expect(candidates(run(EMPTY_SCHOOL, []))[0].kind).toBe("setup");
  });
  it("leaves missed work out of the normal plan, so it never pushes in front of what you chose", () => {
    const s = school({ teachers: { chemistry: [T("c2")], maths: [T("m1")] }, units: { c1: "missed" } });
    const t = candidates(run(s, []));
    expect(t.some((x) => x.reason === "missed")).toBe(false);
    expect(t.some((x) => x.reason === "current")).toBe(true);
  });
  it("when you choose to catch up, puts missed content ahead of the current topic, learning first when nothing is known", () => {
    const s = school({ teachers: { chemistry: [T("c2")], maths: [T("m1")] }, units: { c1: "missed" } });
    const t = candidates(run(s, [], { mode: "catch_up" }));
    const missed = t.findIndex((x) => x.reason === "missed"), current = t.findIndex((x) => x.reason === "current");
    expect(missed).toBeGreaterThanOrEqual(0);
    expect(missed).toBeLessThan(current);
    expect(t[missed].kind).toBe("learn");
  });
  it("a session on one topic stays on it, even with missed work elsewhere", () => {
    const s = school({ teachers: { chemistry: [T("c2")], maths: [T("m1")] }, units: { c1: "missed" } });
    const t = candidates(run(s, [], { unit: "c3", mode: "catch_up" }));
    expect(t.length).toBeGreaterThan(0);
    expect(t.every((x) => x.unit === "c3")).toBe(true);
  });
  it("a topic session offers no flashcards or reviews, even with one due in the topic", () => {
    const s = school({ teachers: { chemistry: [T("c3")], maths: [T("m2")] }, units: {} });
    const e = [ev("c1a", 0.9, 30), ev("c1a", 0.9, 29)];             // c1a due a review, c1b not started
    expect(candidates(run(s, e, {})).some((x) => x.kind === "review" && x.unit === "c1")).toBe(true);
    const all = candidates(run(s, e, { unit: "c1" }));
    const kept = all.filter((x) => keepsTopic(x, { unit: "c1" }));
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.every((x) => x.unit === "c1")).toBe(true);
    expect(kept.some((x) => x.kind === "review" || x.kind === "cards")).toBe(false);
    expect(keepsTopic({ kind: "cards" }, { unit: null })).toBe(true); // a plain session still gets them
  });
  it("checks taught-but-unchecked work with a paper, not by reteaching it", () => {
    const s = school({ teachers: { chemistry: [T("c3")], maths: [T("m1")] }, units: { c1: "taught", c2: "taught" } });
    const t = candidates(run(s, [], {}, [paper("paper:t1", ["c1a", "c1b"])]));
    const check = t.find((x) => x.unit === "c1")!;
    expect(check.kind).toBe("check");
    expect(check.resource).toBe("paper:t1");
  });
  it("does not reteach a student who is already secure", () => {
    const s = school({ teachers: { chemistry: [T("c2")], maths: [T("m1")] }, units: { c1: "taught" } });
    const e = ["c1a", "c1b"].flatMap((id) => [ev(id, 0.9, 3), ev(id, 0.95, 1, { dimension: "exam" })]);
    const t = candidates(run(s, e));
    expect(t.some((x) => x.unit === "c1" && (x.kind === "learn" || x.kind === "check"))).toBe(false);
  });
  it("traces a repeated failure back to a weak essential prerequisite", () => {
    const s = school({ teachers: { maths: [T("m2")], chemistry: [T("c1")] } });
    const e = [ev("m2a", 0.1, 2), ev("m2a", 0.2, 1), ev("m1a", 0.3, 5)];
    const t = candidates(run(s, e));
    const pre = t.find((x) => x.reason === "prerequisite");
    expect(pre?.focus).toEqual(["m1a"]);
    expect(t[0].reason).toBe("prerequisite");
    expect(pre?.why).toContain("Objective m2a");
  });
  it("keeps a share of the plan for reviews even with a large backlog", () => {
    const s = school({ teachers: { chemistry: [T("c3")], maths: [T("m2")] }, units: { c1: "missed", c2: "missed", m1: "missed" } });
    const e = [ev("c3a", 0.9, 30), ev("c3a", 0.9, 29)];
    const p = plan(run(s, e, { minutes: 60, mode: "catch_up" }));
    expect(p.tasks[0].reason).toBe("review");
  });
  it("only gets ahead once the backlog is small", () => {
    const behind = school({ teachers: { chemistry: [T("c2")], maths: [T("m1")] }, units: { c1: "missed" } });
    const many = { ...C, subjects: C.subjects };
    void many;
    const caughtUp = school({ teachers: { chemistry: [T("c2")], maths: [T("m1")] }, units: { c1: "taught" } });
    const secure = ["c1a", "c1b", "c2a", "c2b"].flatMap((id) => [ev(id, 0.9, 3), ev(id, 0.95, 1, { dimension: "exam" })]);
    expect(candidates(run(caughtUp, secure)).some((x) => x.reason === "ahead" && x.unit === "c3")).toBe(true);
    expect(candidates(run(behind, [], { mode: "catch_up" })).some((x) => x.reason === "ahead")).toBe(false);
  });
  it("keeps low-energy sessions short", () => {
    const s = school({ teachers: { chemistry: [T("c2")], maths: [T("m2")] }, units: { c1: "missed" } });
    const p = plan(run(s, [], { energy: "low", minutes: null }, [paper("paper:t1", ["c1a", "c1b"], 60)]));
    expect(p.minutes).toBeLessThanOrEqual(45);
    expect(p.tasks.every((t) => t.minutes[1] <= 25)).toBe(true);
  });
  it("respects a subject focus and skipped tasks", () => {
    const s = school({ teachers: { chemistry: [T("c2")], maths: [T("m2")] } });
    const only = candidates(run(s, [], { subject: "maths" }));
    expect(only.every((t) => t.subject === "maths")).toBe(true);
    const first = candidates(run(s, []))[0];
    const again = candidates({ ...run(s, []), skip: new Set([first.key]) });
    expect(again.some((t) => t.key === first.key)).toBe(false);
  });
  it("moves on once evidence comes in", () => {
    const s = school({ teachers: { chemistry: [T("c2")], maths: [T("m2")] } });
    const before = candidates(run(s, []))[0];
    const done = before.focus.flatMap((id) => [ev(id, 0.9, 3), ev(id, 0.9, 1, { dimension: "exam" })]);
    const after = candidates(run(s, done))[0];
    expect(after.key).not.toBe(before.key);
  });
  it("never lets a missed day pile into an overwhelming plan", () => {
    const s = school({ teachers: { chemistry: [T("c3")], maths: [T("m2")] }, units: { c1: "taught", c2: "taught", m1: "taught" } });
    const e = ["c1a", "c1b", "c2a", "c2b", "m1a"].flatMap((id) => [ev(id, 0.9, 40), ev(id, 0.9, 39)]);
    const p = plan(run(s, e, { minutes: 60 }));
    expect(p.minutes).toBeLessThanOrEqual(75);
  });
});
