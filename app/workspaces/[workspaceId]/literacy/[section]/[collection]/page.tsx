/**
 * /workspaces/[workspaceId]/literacy/study/{nawawi|adhkar|seerah} and
 * /workspaces/[workspaceId]/literacy/knowledge/people.
 */

export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import * as WorkspacesService from "@/lib/services/workspaces.service";
import * as Review from "@/lib/services/literacy-review.service";
import * as Seerah from "@/lib/services/literacy-seerah.service";
import { gatePage } from "@/lib/services/page-gate";
import { COLLECTIONS } from "@/lib/literacy/content";
import LitShell, { type LitSection } from "@/components/workspace/literacy/LitShell";
import LitCollection from "@/components/workspace/literacy/LitCollection";
import LitSeerah from "@/components/workspace/literacy/LitSeerah";
import LitPeople from "@/components/workspace/literacy/LitPeople";
import LitQuranList from "@/components/workspace/literacy/LitQuranList";
import LitThemes from "@/components/workspace/literacy/LitThemes";
import LitNarratives from "@/components/workspace/literacy/LitNarratives";
import * as Quran from "@/lib/services/literacy-quran.service";
import * as Books from "@/lib/services/literacy-books.service";
import { isBookId } from "@/lib/literacy/books";
import LitHadithBooks from "@/components/workspace/literacy/LitHadithBooks";
import LitBook from "@/components/workspace/literacy/LitBook";
import LitHisnIndex from "@/components/workspace/literacy/LitHisnIndex";
import { shellData } from "@/components/workspace/literacy/server";

const ROUTES: Record<string, string[]> = { study: ["nawawi", "adhkar", "seerah", "quran", "hadith", "riyad", "adab", "bulugh", "hisn"], knowledge: ["people", "themes", "narratives"] };

/** Where this copy of a book is short of the whole (data/hadith/LICENSE.md). */
const PARTIAL: Record<string, string> = { adab: "this copy is incomplete", bulugh: "this copy is incomplete" };

export default async function LiteracySubPage({ params }: { params: Promise<{ workspaceId: string; section: string; collection: string }> }) {
  const { workspaceId, section, collection } = await params;
  if (!ROUTES[section]?.includes(collection)) notFound();
  const { userId } = await getSession();
  const gate = await gatePage(WorkspacesService.getWorkspaceWithRole(workspaceId, userId));
  if (gate.workspace.kind !== "literacy") redirect(`/workspaces/${workspaceId}`);
  const d = await shellData(workspaceId, userId);

  let body: React.ReactNode;
  let subject = d.subject;
  if (collection === "hisn") {
    const res = await Review.hisnOccasions(workspaceId, userId).then((o) => ({ o, e: undefined as string | undefined })).catch((e: Error) => ({ o: [], e: e.message }));
    body = <LitHisnIndex workspaceId={workspaceId} occasions={res.o} error={res.e} />;
    subject = "dua";
  } else if (collection === "hadith") {
    const [books, nawawi] = await Promise.all([
      Promise.all((["riyad", "adab", "bulugh"] as const).map((b) => Books.bookIndex(workspaceId, userId, b))),
      Review.collection(workspaceId, userId, "nawawi"),
    ]);
    body = <LitHadithBooks workspaceId={workspaceId} nawawi={{ aimed: nawawi.filter((r) => r.intent).length, total: nawawi.length }}
      books={books.map((b) => ({ id: b.id, title: b.title, titleAr: b.titleAr, total: b.total, read: b.read, saved: b.saved, partial: PARTIAL[b.id] }))} />;
    subject = "hadith";
  } else if (isBookId(collection)) {
    body = <LitBook workspaceId={workspaceId} b={await Books.bookIndex(workspaceId, userId, collection)} />;
    subject = "hadith";
  } else if (collection === "quran") {
    const q = await Quran.surahList(workspaceId, userId);
    body = <LitQuranList workspaceId={workspaceId} rows={q.rows} next={q.next} done={q.done} />;
    subject = "quran";
  } else if (collection === "themes") {
    body = <LitThemes workspaceId={workspaceId} themes={await Quran.themes(workspaceId, userId)} />;
    subject = "quran";
  } else if (collection === "narratives") {
    const [narratives, names] = await Promise.all([Quran.narratives(workspaceId, userId), Quran.surahNames()]);
    body = <LitNarratives workspaceId={workspaceId} narratives={narratives} names={names.map((s) => ({ n: s.n, name: s.name, ayat: s.ayat }))} />;
    subject = "quran";
  } else if (collection === "seerah") {
    const t = await Seerah.timeline(workspaceId, userId);
    body = <LitSeerah workspaceId={workspaceId} periods={t.periods} events={t.events} people={t.people} />;
    subject = "seerah";
  } else if (collection === "people") {
    const people = await Seerah.people(workspaceId, userId);
    body = <LitPeople workspaceId={workspaceId} people={people.map(({ status: _s, ...p }) => p)} />;
    subject = "history";
  } else {
    const c = COLLECTIONS[collection as "nawawi" | "adhkar"];
    const rows = await Review.collection(workspaceId, userId, collection as "nawawi" | "adhkar");
    body = <LitCollection workspaceId={workspaceId} name={collection as "nawawi" | "adhkar"} title={c.title} subject={c.subject} rows={rows} />;
    subject = c.subject === "dua" ? "dua" : "hadith";
  }

  return (
    <LitShell workspaceId={workspaceId} name={gate.workspace.name} section={section as LitSection}
      subject={subject} resources={d.captureResources} inbox={d.inbox}>
      {body}
    </LitShell>
  );
}
