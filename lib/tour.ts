/**
 * Tour state — stored in localStorage, updated via CustomEvent so all
 * TourBubble instances on the page react without needing a shared React context.
 */

const KEY      = "tl-tour";
const DONE_KEY = "tl-tutorial-done";

export interface TourState {
  active:       boolean;
  step:         number;       // 0 on /home, 1 to 13 on the tutorial page, 14 the finale (STEPS in TourBubble)
  workspaceId?: string;       // tutorial workspace id
  pageId?:      string;       // tutorial page id
  /** How many of this step's tasks are done. Kept here, not in the bubble,
      because a task can move the visitor to another page (adding one, or
      opening the workspace home), and the bubble there is a new one. */
  done?:        number;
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

export function isTourDone(): boolean {
  if (typeof window === "undefined") return true;
  return !!localStorage.getItem(DONE_KEY);
}
