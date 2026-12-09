/** /workspaces/[workspaceId]/alevel/session/[sessionId] — a study session, one task at a time. */

export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import * as WorkspacesService from "@/lib/services/workspaces.service";
import { gatePage } from "@/lib/services/page-gate";
import ALShell from "@/components/workspace/alevel/ALShell";
import ALSession from "@/components/workspace/alevel/ALSession";

export default async function ALevelSessionPage({ params }: { params: Promise<{ workspaceId: string; sessionId: string }> }) {
  const { workspaceId, sessionId } = await params;
  const { userId } = await getSession();
  const gate = await gatePage(WorkspacesService.getWorkspaceWithRole(workspaceId, userId));
  if (gate.workspace.kind !== "alevel") redirect(`/workspaces/${workspaceId}`);
  return (
    <ALShell workspaceId={workspaceId} name={gate.workspace.name} section={null}>
      <ALSession workspaceId={workspaceId} sessionId={sessionId} />
    </ALShell>
  );
}
