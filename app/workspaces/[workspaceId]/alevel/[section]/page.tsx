/**
 * /workspaces/[workspaceId]/alevel/[section] — Curriculum, Progress and
 * Settings in an A-level workspace. Today is the workspace's own home
 * (app/workspaces/[workspaceId]/page.tsx).
 */

export const dynamic = "force-dynamic";

import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import * as WorkspacesService from "@/lib/services/workspaces.service";
import * as ALevel from "@/lib/services/alevel.service";
import { gatePage } from "@/lib/services/page-gate";
import ALShell from "@/components/workspace/alevel/ALShell";
import ALCurriculum from "@/components/workspace/alevel/ALCurriculum";
import ALSettings from "@/components/workspace/alevel/ALSettings";
import ALProgress from "@/components/workspace/alevel/ALProgress";
import ALFlashcards from "@/components/workspace/alevel/ALFlashcards";
import ALLab from "@/components/workspace/alevel/ALLab";
import ALLearn from "@/components/workspace/alevel/ALLearn";

const SECTIONS = ["learn", "curriculum", "flashcards", "lab", "progress", "settings"] as const;
type Section = (typeof SECTIONS)[number];

export default async function ALevelSectionPage({ params, searchParams }: { params: Promise<{ workspaceId: string; section: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { workspaceId, section } = await params;
  const q = await searchParams;
  if (!(SECTIONS as readonly string[]).includes(section)) notFound();
  const { userId } = await getSession();
  const gate = await gatePage(WorkspacesService.getWorkspaceWithRole(workspaceId, userId));
  if (gate.workspace.kind !== "alevel") redirect(`/workspaces/${workspaceId}`);
  const s = section as Section;

  let body: React.ReactNode;
  if (s === "learn") {
    const subj = typeof q.s === "string" && ["biology", "chemistry", "maths"].includes(q.s) ? q.s : "chemistry";
    const tree = await ALevel.learnTree(workspaceId, userId, subj);
    const key = typeof q.p === "string" ? q.p : tree.first;
    const page = key ? await ALevel.notesPage(workspaceId, userId, key).catch(() => null) : null;
    body = <ALLearn key={page?.key ?? subj} workspaceId={workspaceId} tree={JSON.parse(JSON.stringify(tree))} page={page ? JSON.parse(JSON.stringify(page)) : null} />;
  } else if (s === "curriculum") body = <Suspense><ALCurriculum workspaceId={workspaceId} /></Suspense>;
  else if (s === "flashcards") body = <Suspense><ALFlashcards workspaceId={workspaceId} /></Suspense>;
  else if (s === "lab") body = <Suspense><ALLab workspaceId={workspaceId} /></Suspense>;
  else if (s === "progress") body = <ALProgress workspaceId={workspaceId} data={JSON.parse(JSON.stringify(await ALevel.progressView(workspaceId, userId)))} />;
  else {
    const st = await ALevel.state(workspaceId, userId);
    body = <ALSettings workspaceId={workspaceId} firstTime={!st.onboardedAt} />;
  }
  return <ALShell workspaceId={workspaceId} name={gate.workspace.name} section={s}>{body}</ALShell>;
}
