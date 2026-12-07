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
import LitReviewSession from "@/components/workspace/literacy/LitReviewSession";
import LitProgress from "@/components/workspace/literacy/LitProgress";
import * as Progress from "@/lib/services/literacy-progress.service";
import { shellData } from "@/components/workspace/literacy/server";

const SECTIONS = ["study", "knowledge", "review", "plan"] as const;
type Section = (typeof SECTIONS)[number];

export default async function LiteracySectionPage({
  params, searchParams,
}: {
  params: Promise<{ workspaceId: string; section: string }>;
  searchParams: Promise<{ done?: string; topic?: string }>;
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
    const topic = (await searchParams).topic;
    body = <LitReviewSession workspaceId={workspaceId} topic={typeof topic === "string" ? topic : undefined} />;
  } else {
    const prog = await Progress.progress(workspaceId, userId);
    body = (<>
      <h1 className="lit-h1">Progress.</h1>
      <p className="lit-lede">What you have met, beside what review shows you know.</p>
      <LitProgress p={prog} />
      <div className="lit-export">
        <a className="lit-more" href={`/api/workspaces/${workspaceId}/literacy/export?format=md`}>Export your notes (Markdown) ›</a>
        <a className="lit-more" href={`/api/workspaces/${workspaceId}/literacy/export`}>Export everything (JSON) ›</a>
      </div>
      <LitPlanEditor workspaceId={workspaceId} plan={d.plan} week={d.week} canEdit={d.canEdit} />
    </>);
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
