/**
 * /workspaces/[workspaceId]/literacy/[section] — Study, Knowledge, Review and
 * Plan in an Islamic literacy workspace. Today is the workspace's own home
 * (app/workspaces/[workspaceId]/page.tsx).
 */

export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import * as WorkspacesService from "@/lib/services/workspaces.service";
import * as Lit from "@/lib/services/literacy.service";
import { gatePage } from "@/lib/services/page-gate";
import LitShell from "@/components/workspace/literacy/LitShell";
import LitStudy from "@/components/workspace/literacy/LitStudy";
import LitKnowledge from "@/components/workspace/literacy/LitKnowledge";
import LitPlanEditor from "@/components/workspace/literacy/LitPlanEditor";
import { shellData } from "@/components/workspace/literacy/server";

const SECTIONS = ["study", "knowledge", "review", "plan"] as const;
type Section = (typeof SECTIONS)[number];

export default async function LiteracySectionPage({
  params, searchParams,
}: {
  params: Promise<{ workspaceId: string; section: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { workspaceId, section } = await params;
  if (!(SECTIONS as readonly string[]).includes(section)) notFound();
  const { userId } = await getSession();
  const gate = await gatePage(WorkspacesService.getWorkspaceWithRole(workspaceId, userId));
  if (gate.workspace.kind !== "literacy") redirect(`/workspaces/${workspaceId}`);

  const d = await shellData(workspaceId, userId);
  const s = section as Section;

  let body: React.ReactNode;
  if (s === "study") {
    body = (
      <LitStudy
        workspaceId={workspaceId} week={d.week} project={d.block?.project || null} habits={d.block?.habits || null}
        resources={d.resources} canEdit={d.canEdit}
      />
    );
  } else if (s === "knowledge") {
    const all = (await searchParams).done === "1";
    const captures = await Lit.listCaptures(workspaceId, userId, { all });
    body = (
      <LitKnowledge
        workspaceId={workspaceId} showingDone={all}
        captures={captures.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }))}
      />
    );
  } else if (s === "review") {
    body = (
      <div className="lit-review">
        <h1 className="lit-h1">Review.</h1>
        <p className="lit-lede">Nothing to review yet.</p>
        <p className="lit-empty">
          What you choose to learn comes back here, a few minutes a day: hadith and duʿāʾs first, then the Seerah,
          the Qurʾān and the people of the first generations.
        </p>
      </div>
    );
  } else {
    body = <LitPlanEditor workspaceId={workspaceId} plan={d.plan} week={d.week} canEdit={d.canEdit} />;
  }

  return (
    <LitShell
      workspaceId={workspaceId} name={gate.workspace.name} section={s}
      subject={d.subject} resources={d.captureResources} inbox={d.inbox}
    >
      {body}
    </LitShell>
  );
}
