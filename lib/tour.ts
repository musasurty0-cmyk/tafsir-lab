/**
 * Tour state — stored in localStorage, updated via CustomEvent so all
 * TourBubble instances on the page react without needing a shared React context.
 */

const KEY      = "tl-tour";
const DONE_KEY = "tl-tutorial-done";

export interface TourState {
  active:       boolean;
  step:         number;       // 0 on /home, then the tutorial page's steps, then the finale (STEPS in TourBubble)
  workspaceId?: string;       // tutorial workspace id
  pageId?:      string;       // tutorial page id
  /** How many of this step's tasks are done. Kept here, not in the bubble,
      because a task can move the visitor to another page (adding one, or
      opening the workspace home), and the bubble there is a new one. */
  done?:        number;
  /** Showing the card that opens a part, before its first step. */
  intro?:       boolean;
  /** Stopped between parts: the tour keeps its place and the dashboard offers to carry on. */
  paused?:      boolean;
}

function dispatch() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("tl-tour-update"));
  }
}

export function getTour(): TourState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as TourState) : null;
  } catch {
    return null;
  }
}

export function setTour(s: TourState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(s));
  dispatch();
}

export function clearTour(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
  localStorage.setItem(DONE_KEY, "1");
  dispatch();
}

export function startTour(workspaceId?: string): void {
  setTour({ active: true, step: 0, workspaceId });
}

/** Stop between parts: everything comes back, and the place is kept for later. */
export function pauseTour(): void {
  const t = getTour();
  if (t) setTour({ ...t, active: false, paused: true });
}

/** The paused tour, if there is one to carry on with. */
export function pausedTour(): TourState | null {
  const t = getTour();
  return t?.paused && !t.active ? t : null;
}

export function isTourDone(): boolean {
  if (typeof window === "undefined") return true;
  return !!localStorage.getItem(DONE_KEY);
}
