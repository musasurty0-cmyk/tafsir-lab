/**
 * /workspaces/[workspaceId]/literacy/study/[collection] — an-Nawawī's Forty
 * or the morning and evening adhkār, with placement and aims.
 */

export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import * as WorkspacesService from "@/lib/services/workspaces.service";
import * as Review from "@/lib/services/literacy-review.service";
import { gatePage } from "@/lib/services/page-gate";
import { COLLECTIONS } from "@/lib/literacy/content";
import LitShell from "@/components/workspace/literacy/LitShell";
import LitCollection from "@/components/workspace/literacy/LitCollection";
import { shellData } from "@/components/workspace/literacy/server";

export default async function LiteracyCollectionPage({ params }: { params: Promise<{ workspaceId: string; section: string; collection: string }> }) {
  const { workspaceId, section, collection } = await params;
  if (section !== "study" || (collection !== "nawawi" && collection !== "adhkar")) notFound();
  const { userId } = await getSession();
  const gate = await gatePage(WorkspacesService.getWorkspaceWithRole(workspaceId, userId));
  if (gate.workspace.kind !== "literacy") redirect(`/workspaces/${workspaceId}`);
  const [d, rows] = await Promise.all([shellData(workspaceId, userId), Review.collection(workspaceId, userId, collection)]);
  const c = COLLECTIONS[collection];
  return (
    <LitShell workspaceId={workspaceId} name={gate.workspace.name} section="study"
      subject={c.subject === "dua" ? "dua" : "hadith"} resources={d.captureResources} inbox={d.inbox}>
      <LitCollection workspaceId={workspaceId} name={collection} title={c.title} subject={c.subject} rows={rows} />
    </LitShell>
  );
}
