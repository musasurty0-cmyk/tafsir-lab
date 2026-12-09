/** The words the A-level screens share, so a task reads the same everywhere. */

import type { TaskView } from "@/lib/services/alevel.service";
import type { Reason, TaskKind } from "@/lib/alevel/scheduler";
import type { State } from "@/lib/alevel/mastery";
import type { SchoolStatus } from "@/lib/alevel/school";

const VERB: Record<TaskKind, string> = {
  learn: "Learn", check: "Check", practise: "Practise", review: "Review", exam: "Exam questions on", cards: "Flashcards", setup: "Set up",
};

export function taskTitle(t: Pick<TaskView, "kind" | "unitTitle" | "resourceView">): string {
  if (t.kind === "setup") return "Where are your classes?";
  if (t.kind === "cards") return "Flashcards";
  const u = t.unitTitle;
  /* "Learn amount of substance", but "Learn DNA…" keeps its capitals. */
  /* Lower the first letter only when nothing else in it is capitalised (a name, a title in title case). */
  const lower = /^[A-Z][a-z]/.test(u) && !/\s[A-Z]/.test(u) ? u.charAt(0).toLowerCase() + u.slice(1) : u;
  return `${VERB[t.kind]} ${lower}`;
}

export const REASON: Record<Reason, string> = {
  prerequisite: "Needed first",
  missed: "Missed at school",
  current: "Current class topic",
  review: "Due for review",
  unchecked: "Not yet checked",
  consolidate: "Not yet secure",
  weakness: "Went wrong twice",
  exam: "Exam practice",
  ahead: "Ahead of class",
  cards: "Due today",
  setup: "Setup",
};

export const STATE: Record<State, string> = {
  unassessed: "Not yet assessed", learning: "Learning", developing: "Developing",
  secure: "Secure", mastered: "Mastered", retained: "Retained",
};

export const SCHOOL: Record<SchoolStatus, string> = {
  not_taught: "Not yet taught", current: "In class now", taught: "Taught", missed: "Missed", unsure: "Unsure",
};

export const minutesRange = ([a, b]: [number, number]) => (a === b ? `${a} min` : `${a} to ${b} min`);

export function key(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** What a task covers, in a line: "(a) explanation and use of the terms; (b) use of the terms". */
export function coverLine(t: Pick<TaskView, "focusNames" | "focus">, max = 2): string {
  const names = t.focusNames.slice(0, max).join("; ");
  const more = t.focus.length - Math.min(max, t.focusNames.length);
  return more > 0 ? `${names}, and ${more} more` : names;
}

/** "Mr Khan", or "Teacher 1" when no name was given. */
export const teacherName = (t: { id: string; name: string }) => t.name || `Teacher ${t.id.charCodeAt(0) - 96}`;

/** The colour and drawing a task wears: its subject, or the flashcards' own. */
export const taskSubject = (t: { kind: string; subject: string }) => (t.kind === "cards" ? "cards" : t.subject);
