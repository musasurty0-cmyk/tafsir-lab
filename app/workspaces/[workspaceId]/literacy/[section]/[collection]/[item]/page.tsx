/**
 * /workspaces/[workspaceId]/literacy/study/quran/[n] — one sūrah's overview
 * beside its sources; ?drill=1 for the two-minute drill.
 */

export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import * as WorkspacesService from "@/lib/services/workspaces.service";
import * as Quran from "@/lib/services/literacy-quran.service";
import { gatePage } from "@/lib/services/page-gate";
import LitShell from "@/components/workspace/literacy/LitShell";
import LitSurahEditor from "@/components/workspace/literacy/LitSurahEditor";
import LitReader from "@/components/workspace/literacy/LitReader";
import LitCollection from "@/components/workspace/literacy/LitCollection";
import * as Books from "@/lib/services/literacy-books.service";
import * as Review from "@/lib/services/literacy-review.service";
import { isBookId, chapterByKey } from "@/lib/literacy/books";
import * as Topics from "@/lib/services/literacy-topics.service";
import LitTopicView from "@/components/workspace/literacy/LitTopicView";
import { shellData } from "@/components/workspace/literacy/server";

export default async function LiteracySurahPage({ params, searchParams }: {
  params: Promise<{ workspaceId: string; section: string; collection: string; item: string }>;
  searchParams: Promise<{ drill?: string; at?: string }>;
}) {
  const { workspaceId, section, collection, item } = await params;
  if (section !== "study" && section !== "knowledge") notFound();
  const { userId } = await getSession();
  const gate = await gatePage(WorkspacesService.getWorkspaceWithRole(workspaceId, userId));
  if (gate.workspace.kind !== "literacy") redirect(`/workspaces/${workspaceId}`);

  /* A theme or situation, with everything held on it. */
  if (section === "knowledge") {
    if (collection !== "topic") notFound();
    const [d, t] = await Promise.all([shellData(workspaceId, userId), Topics.topicView(workspaceId, userId, item).catch(() => null)]);
    if (!t) notFound();
    return (
      <LitShell workspaceId={workspaceId} name={gate.workspace.name} section="knowledge" subject="other" resources={d.captureResources} inbox={d.inbox}>
        <LitTopicView workspaceId={workspaceId} t={t} />
      </LitShell>
    );
  }

  /* An occasion of Ḥiṣn al-Muslim, read from hisnmuslim.com. */
  if (collection === "hisn") {
    const ch = Number(item);
    const [d, rows, occasions] = await Promise.all([
      shellData(workspaceId, userId),
      Review.hisnCollection(workspaceId, userId, ch).catch((e: Error) => e),
      Review.hisnOccasions(workspaceId, userId).catch(() => []),
    ]);
    if (rows instanceof Error && (rows as { code?: string }).code === "NOT_FOUND") notFound();
    const o = occasions.find((x) => x.id === ch);
    return (
      <LitShell workspaceId={workspaceId} name={gate.workspace.name} section="study" subject="dua" resources={d.captureResources} inbox={d.inbox}>
        {rows instanceof Error
          ? <div className="lit-collection"><h1 className="lit-h1">Ḥiṣn al-Muslim.</h1><p className="lit-error" role="alert">{rows.message}</p></div>
          : <LitCollection workspaceId={workspaceId} name={`hisn:${ch}`} book openings title={o?.titleAr ?? ""} subject="dua" rows={rows} />}
      </LitShell>
    );
  }

  /* A hadith book: /read (reading mode) or /c-<part.chapter> (a chapter as a collection). */
  if (isBookId(collection)) {
    const d = await shellData(workspaceId, userId);
    let body: React.ReactNode;
    if (item === "read") {
      const at = Number((await searchParams).at);
      const r = await Books.reader(workspaceId, userId, collection, Number.isInteger(at) && at > 0 ? at : null);
      body = <LitReader key={collection} workspaceId={workspaceId} initial={r} weekTarget={null} />;
    } else if (item.startsWith("c-")) {
      const key = item.slice(2);
      const rows = await Review.bookChapter(workspaceId, userId, collection, key).catch(() => null);
      if (!rows) notFound();
      const c = chapterByKey(collection, key)!;
      body = <LitCollection workspaceId={workspaceId} name={`${collection}:${key}`} book title={c.chapter.ar} subject="hadith" rows={rows} />;
    } else notFound();
    return (
      <LitShell workspaceId={workspaceId} name={gate.workspace.name} section="study" subject="hadith" resources={d.captureResources} inbox={d.inbox}>
        {body}
      </LitShell>
    );
  }

  const n = Number(item);
  if (collection !== "quran" || !Number.isInteger(n) || n < 1 || n > 114) notFound();
  const [d, o, names] = await Promise.all([shellData(workspaceId, userId), Quran.overview(workspaceId, userId, n), Quran.surahNames()]);
  const drill = (await searchParams).drill === "1" && o.done;
  return (
    <LitShell workspaceId={workspaceId} name={gate.workspace.name} section="study" subject="quran" resources={d.captureResources} inbox={d.inbox}>
      <LitSurahEditor key={`${n}-${drill}`} workspaceId={workspaceId} initial={o} drill={drill} names={names.map((s) => ({ n: s.n, name: s.name }))} />
    </LitShell>
  );
}
