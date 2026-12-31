/**
 * A request that belongs on another page: "go to surah naba, find … and …".
 * Lab AI opens that page, and the request goes with it to be carried out there.
 * In this tab only, for a minute, and once.
 */
const KEY = "tl-lab-carry";
const LASTS_MS = 60_000;

export function carry(pageId: string, question: string): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ pageId, question, at: Date.now() })); } catch { /* private mode: they can ask again */ }
}

function waiting(pageId: string): string | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { pageId?: string; question?: string; at?: number } | null;
    return v?.pageId === pageId && v.question && Date.now() - (v.at ?? 0) < LASTS_MS ? v.question : null;
  } catch { return null; }
}

export const isCarried = (pageId: string): boolean => waiting(pageId) !== null;

export function takeCarried(pageId: string): string | null {
  const q = waiting(pageId);
  if (q) try { sessionStorage.removeItem(KEY); } catch { /* nothing to do */ }
  return q;
}
