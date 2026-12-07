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
import { shellData } from "@/components/workspace/literacy/server";

const ROUTES: Record<string, string[]> = { study: ["nawawi", "adhkar", "seerah"], knowledge: ["people"] };

export default async function LiteracySubPage({ params }: { params: Promise<{ workspaceId: string; section: string; collection: string }> }) {
  const { workspaceId, section, collection } = await params;
  if (!ROUTES[section]?.includes(collection)) notFound();
  const { userId } = await getSession();
  const gate = await gatePage(WorkspacesService.getWorkspaceWithRole(workspaceId, userId));
  if (gate.workspace.kind !== "literacy") redirect(`/workspaces/${workspaceId}`);
  const d = await shellData(workspaceId, userId);

  let body: React.ReactNode;
  let subject = d.subject;
  if (collection === "seerah") {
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
