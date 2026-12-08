/**
 * Server-side helpers for the literacy pages: one read of everything the
 * shell needs, turned into plain values a client component can take.
 */

import * as Lit from "@/lib/services/literacy.service";
import * as Review from "@/lib/services/literacy-review.service";
import * as Quran from "@/lib/services/literacy-quran.service";
import * as Books from "@/lib/services/literacy-books.service";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/services/workspaces.service";
import { greeting, adhkarTime } from "@/lib/literacy/time";
import type { LitResource } from "./useUnit";

export function resourceView(r: Lit.ResourceRow): LitResource {
  return {
    id: r.id, kind: r.kind, title: r.title, url: r.url, subject: r.subject, unitLabel: r.unitLabel,
    units: r.units, done: r.done, finishedAt: r.finishedAt?.toISOString() ?? null, lastAt: r.lastAt?.toISOString() ?? null,
  };
}

export async function shellData(workspaceId: string, userId: string) {
  const now = new Date();
  /* The book last read in, to offer its next hadith on Today. */
  const lastRead = await db.litEvent.findFirst({
    where: { userId, workspaceId, type: "READ" }, orderBy: { at: "desc" }, select: { data: true },
  }).catch(() => null);
  const lastBook = (lastRead?.data as { book?: string } | null)?.book;
  const [t, review, adhkarDay, quran, reading] = await Promise.all([
    Lit.today(workspaceId, userId, now),
    Review.reviewSummary(workspaceId, userId),
    Review.adhkarToday(workspaceId, userId),
    Quran.surahList(workspaceId, userId).catch(() => null),
    lastBook ? Books.bookIndex(workspaceId, userId, lastBook).catch(() => null) : Promise.resolve(null),
  ]);
  const resources = t.resources.map(resourceView);
  return {
    ...t,
    now,
    canEdit: isAdmin(t.role),
    resources,
    current: t.current ? resourceView(t.current) : null,
    /** A minute counts toward whatever is being worked through now. */
    subject: t.current?.subject ?? "other",
    captureResources: resources.filter((r) => !r.finishedAt).map((r) => ({ id: r.id, title: r.title, unitLabel: r.unitLabel, done: r.done })),
    greeting: greeting(now, t.plan.timezone),
    adhkar: adhkarTime(now, t.plan.timezone),
    reviewDue: review.due,
    nextSurah: quran?.next ? { n: quran.next.n, name: quran.next.name, started: quran.next.started } : null,
    surahsDone: quran?.done ?? 0,
    reading: reading && reading.resume != null ? { book: reading.id, title: reading.title, next: reading.resume, weekRead: reading.weekRead } : null,
    adhkarDay,
  };
}
