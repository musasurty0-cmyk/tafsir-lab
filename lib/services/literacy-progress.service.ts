/**
 * Progress in a literacy workspace: coverage beside retention, per subject.
 *
 * Coverage is what has been met (read, written, overviewed). Retention is
 * what review has shown is known, at each level, worked out from LitReview
 * exactly as the rest of the workspace does. What the reader said they knew
 * in placement is shown on its own line and never counted as either.
 */

import { db } from "@/lib/db";
import { gate } from "@/lib/services/literacy.service";
import { SUBJECT_OF } from "@/lib/services/literacy-review.service";
import { parsePlan } from "@/lib/literacy/plan";
import { dayKey, addDays, weekRange } from "@/lib/literacy/time";
import { LEVELS, demonstratedLevel, levelEstablished, type CardKind, type CardState, type LitSubject } from "@/lib/literacy/levels";

const DAY = 86_400_000;

type ReviewRow = { cardId: string; box: number; reps: number; lapses: number; consecutiveLapses: number; successes: number; firstSuccessAt: Date | null; lastSuccessAt: Date | null };
const toState = (r?: ReviewRow): CardState => r
  ? { box: r.box, reps: r.reps, lapses: r.lapses, consecutiveLapses: r.consecutiveLapses, successes: r.successes, firstSuccessAt: r.firstSuccessAt?.getTime() ?? null, lastSuccessAt: r.lastSuccessAt?.getTime() ?? null }
  : { box: 0, reps: 0, lapses: 0, consecutiveLapses: 0, successes: 0, firstSuccessAt: null, lastSuccessAt: null };

export interface SubjectProgress {
  subject: LitSubject;
  /** Items met in this subject. */
  met: number;
  /** For each level above the first: how many have reached it or beyond, and how many of those hold (established). */
  levels: { level: string; reached: number; established: number }[];
  /** Said in placement, not shown: kept apart. */
  placedKnown: number;
}

export async function progress(workspaceId: string, userId: string) {
  await gate(workspaceId, userId);
  const now = Date.now();
  const planRow = await db.litPlan.findUnique({ where: { workspaceId }, select: { plan: true } });
  const plan = parsePlan(planRow?.plan ?? null);

  const items = await db.litItem.findMany({ where: { workspaceId }, select: { id: true, type: true, fields: true } });
  const mine = await db.litUserItem.findMany({ where: { userId, itemId: { in: items.map((i) => i.id) } }, select: { itemId: true, placement: true } });
  const cards = await db.litCard.findMany({ where: { itemId: { in: items.map((i) => i.id) } }, select: { id: true, itemId: true, kind: true } });
  const reviews = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } } });
  const rev = new Map(reviews.map((r) => [r.cardId, r]));
  const byItem = new Map<string, { kind: CardKind; state: CardState }[]>();
  for (const c of cards) byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), { kind: c.kind as CardKind, state: toState(rev.get(c.id)) }]);
  const metIds = new Set(mine.map((m) => m.itemId));

  const subjects: LitSubject[] = ["hadith", "dua", "surah", "seerah", "person", "topic", "narrative"];
  const out: SubjectProgress[] = subjects.map((subject) => {
    const ofSubject = items.filter((i) => SUBJECT_OF[i.type] === subject && (metIds.has(i.id) || subject === "seerah" || subject === "surah"));
    const ladder = LEVELS[subject];
    const levels = ladder.slice(1).map((level) => ({ level, reached: 0, established: 0 }));
    let met = 0;
    for (const it of ofSubject) {
      const cs = byItem.get(it.id) ?? [];
      const f = (it.fields ?? {}) as Record<string, unknown>;
      // A Seerah event counts as met once something is written in it; a sūrah once it has an objective.
      const started = subject === "seerah" ? ["what", "why", "followed", "significance"].some((k) => typeof f[k] === "string" && (f[k] as string).trim())
        : subject === "surah" ? typeof f.objective === "string" && !!(f.objective as string).trim()
        : true;
      if (!started) continue;
      met++;
      const lv = demonstratedLevel(subject, cs, { encountered: true });
      const at = lv ? ladder.indexOf(lv) : 0;
      levels.forEach((l, i) => {
        if (at >= i + 1) { l.reached++; if (levelEstablished(subject, l.level, cs)) l.established++; }
      });
    }
    const placedKnown = mine.filter((m) => {
      const it = items.find((i) => i.id === m.itemId);
      return it && SUBJECT_OF[it.type] === subject && (m.placement === "memorised_now" || m.placement === "memorised_before");
    }).length;
    return { subject, met, levels, placedKnown };
  });

  // Review over the last 30 days: answers, and the share not "again".
  const events = await db.litEvent.findMany({
    where: { userId, workspaceId, type: { in: ["REVIEWED", "DRILLED"] }, at: { gte: new Date(now - 30 * DAY) } }, select: { data: true },
  });
  const answered = events.length;
  const right = events.filter((e) => (e.data as { rating?: string })?.rating !== "again").length;

  // This week, by the plan's own week and zone.
  const today = dayKey(new Date(now), plan.timezone);
  const [first, last] = weekRange(plan.startDate, today);
  const recent = await db.litEvent.findMany({ where: { userId, workspaceId, type: "READ", at: { gte: new Date(now - 8 * DAY) } }, select: { at: true } });
  const readWeek = recent.filter((e) => { const k = dayKey(e.at, plan.timezone); return k >= first && k <= last; }).length;
  const active = await db.litActive.findMany({ where: { userId, workspaceId, minute: { gte: new Date(now - 8 * DAY) } }, select: { minute: true } });
  const minutesWeek = active.filter((a) => { const k = dayKey(a.minute, plan.timezone); return k >= first && k <= last; }).length;

  // The adhkār over the last 30 days.
  const since = addDays(today, -29);
  const days = await db.litAdhkarDay.findMany({ where: { userId, day: { gte: new Date(`${since}T00:00:00Z`) } }, select: { morning: true, evening: true } });

  // The last blank-timeline exercise.
  const blank = await db.litEvent.findFirst({
    where: { userId, workspaceId, type: "DRILL", data: { path: ["kind"], equals: "blank" } }, orderBy: { at: "desc" }, select: { at: true, data: true },
  });
  const b = blank?.data as { right?: number; total?: number; label?: string } | undefined;

  return {
    subjects: out,
    review: { answered, right, rate: answered ? Math.round((right / answered) * 100) : null },
    week: { read: readWeek, minutes: minutesWeek, budget: plan.weeklyMinutes },
    adhkar: { morning: days.filter((d) => d.morning).length, evening: days.filter((d) => d.evening).length, either: days.filter((d) => d.morning || d.evening).length },
    lastBlank: b && typeof b.total === "number" ? { right: b.right ?? 0, total: b.total, label: b.label ?? "", at: blank!.at.toISOString() } : null,
    goals: plan.goals,
  };
}
