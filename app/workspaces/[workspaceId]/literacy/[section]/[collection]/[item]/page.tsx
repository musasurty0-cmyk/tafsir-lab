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
import { shellData } from "@/components/workspace/literacy/server";

export default async function LiteracySurahPage({ params, searchParams }: {
  params: Promise<{ workspaceId: string; section: string; collection: string; item: string }>;
  searchParams: Promise<{ drill?: string }>;
}) {
  const { workspaceId, section, collection, item } = await params;
  const n = Number(item);
  if (section !== "study" || collection !== "quran" || !Number.isInteger(n) || n < 1 || n > 114) notFound();
  const { userId } = await getSession();
  const gate = await gatePage(WorkspacesService.getWorkspaceWithRole(workspaceId, userId));
  if (gate.workspace.kind !== "literacy") redirect(`/workspaces/${workspaceId}`);
  const [d, o, names] = await Promise.all([shellData(workspaceId, userId), Quran.overview(workspaceId, userId, n), Quran.surahNames()]);
  const drill = (await searchParams).drill === "1" && o.done;
  return (
    <LitShell workspaceId={workspaceId} name={gate.workspace.name} section="study" subject="quran" resources={d.captureResources} inbox={d.inbox}>
      <LitSurahEditor key={`${n}-${drill}`} workspaceId={workspaceId} initial={o} drill={drill} names={names.map((s) => ({ n: s.n, name: s.name }))} />
    </LitShell>
  );
}
