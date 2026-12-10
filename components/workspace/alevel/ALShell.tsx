"use client";

/**
 * The frame of an A-level workspace: a quiet sidebar and one page.
 *
 *   Today       the one thing to do now, and the plan behind it
 *   Learn       the specification point by point, with notes and interactives
 *   Curriculum  every topic and objective, where school is, what is secure
 *   Progress    what the evidence shows, subject by subject
 *   Settings    what each teacher is on, and how you like to study
 *
 *   Flashcards  due cards, decks, your own cards, Anki imports
 *
 *   Laboratory  interactive models and practicals, tied to objectives
 */

import "./alevel.css";
import Link from "next/link";
import { useLayoutEffect } from "react";
import { BookOpen, ChartNoAxesColumn, FlaskConical, GraduationCap, Layers, Settings2, Sun } from "lucide-react";
import Rail from "../Rail";
import { alHref, type ALSection } from "./href";

export { alHref, type ALSection };

const PLACES: { id: ALSection; label: string; Icon: typeof Sun }[] = [
  { id: "today", label: "Today", Icon: Sun },
  { id: "learn", label: "Learn", Icon: GraduationCap },
  { id: "curriculum", label: "Curriculum", Icon: BookOpen },
  { id: "flashcards", label: "Flashcards", Icon: Layers },
  { id: "lab", label: "Laboratory", Icon: FlaskConical },
  { id: "progress", label: "Progress", Icon: ChartNoAxesColumn },
  { id: "settings", label: "Settings", Icon: Settings2 },
];

const SUBJECTS = [{ id: "biology", name: "Biology" }, { id: "chemistry", name: "Chemistry" }, { id: "maths", name: "Maths" }];

export default function ALShell({ workspaceId, name, section, children }: { workspaceId: string; name: string; section: ALSection | null; children: React.ReactNode }) {
  useLayoutEffect(() => {
    document.getElementById("tl-nav-splash")?.remove();
    document.getElementById("tl-nav-splash-style")?.remove();
  }, []);
  return (
    <div className="workspace-home">
      <Rail activeWorkspaceId={workspaceId} />
      <div className="ax">
        <aside className="ax-side" aria-label="Workspace">
          <div className="ax-ws"><span className="ax-ws-mark" aria-hidden>A</span>{name}</div>
          {PLACES.map(({ id, label, Icon }) => (
            <Link key={id} href={alHref(workspaceId, id)} className="ax-nav" aria-current={id === section ? "page" : undefined}>
              <Icon size={16} strokeWidth={2} aria-hidden /> {label}
            </Link>
          ))}
          <p className="ax-side-h">Subjects</p>
          {SUBJECTS.map((s) => (
            <Link key={s.id} href={`${alHref(workspaceId, "learn")}?s=${s.id}`} className="ax-nav ax-side-subj" data-subject={s.id}>
              <span className="ax-dot" aria-hidden /> {s.name}
            </Link>
          ))}
        </aside>
        <main className="ax-main">{children}</main>
      </div>
    </div>
  );
}
