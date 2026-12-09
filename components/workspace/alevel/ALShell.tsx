"use client";

/**
 * The frame of an A-level workspace: four places across the top.
 *
 *   Today       the one thing to do now, and the plan behind it
 *   Curriculum  every unit and objective, where school is, what is secure
 *   Progress    what the evidence shows, subject by subject
 *   Settings    where each class has got to, and how you like to study
 *
 * Practise, flashcards and the laboratory join the bar when they work.
 */

import Link from "next/link";
import { useLayoutEffect } from "react";
import Rail from "../Rail";

import { alHref, type ALSection } from "./href";

export { alHref, type ALSection };

const PLACES: { id: ALSection; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "curriculum", label: "Curriculum" },
  { id: "progress", label: "Progress" },
  { id: "settings", label: "Settings" },
];


export default function ALShell({ workspaceId, name, section, children }: { workspaceId: string; name: string; section: ALSection | null; children: React.ReactNode }) {
  useLayoutEffect(() => {
    document.getElementById("tl-nav-splash")?.remove();
    document.getElementById("tl-nav-splash-style")?.remove();
  }, []);
  return (
    <div className="workspace-home">
      <Rail activeWorkspaceId={workspaceId} />
      <div className="workspace-home-content lit al">
        <header className="lit-top">
          <p className="lit-name">{name}</p>
          <nav className="lit-places" aria-label="Workspace">
            {PLACES.map((p) => (
              <Link key={p.id} href={alHref(workspaceId, p.id)} className="lit-place" aria-current={p.id === section ? "page" : undefined}>
                {p.label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="lit-main al-main">{children}</main>
      </div>
    </div>
  );
}
