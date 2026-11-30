/**
 * The ink outbox: strokes the server hasn't confirmed yet, kept in this
 * browser's storage so a tab closed before its save landed loses nothing.
 * The canvas (DrawingCanvas) and the editor overlay (EditorInkLayer) each
 * keep their own, per page; reopening the page shows the ink at once and
 * sends it again. Re-sending is harmless: the server merges by stroke id.
 */

export type InkSurface = "canvas" | "editor";

export interface InkOutbox<S> {
  at: number;
  strokes: S[];
  deleted: string[];
}

/* No expiry. An outbox used to be dropped after 21 days, on the idea that
   resending old ink might bring back strokes erased on another device. But
   what is in an outbox is ink the server never confirmed: for a device that
   could not get through for three weeks, it may be the only copy there is.
   A stroke brought back can be erased again; a stroke dropped is gone. */

export const inkOutboxKey = (pageId: string, surface: InkSurface) => `tl-ink-outbox:${pageId}:${surface}`;

export function readInkOutbox<S extends { id: string }>(pageId: string, surface: InkSurface): InkOutbox<S> | null {
  try {
    const raw = localStorage.getItem(inkOutboxKey(pageId, surface));
    if (!raw) return null;
    const ob = JSON.parse(raw) as Partial<InkOutbox<S>>;
    if (!ob || typeof ob.at !== "number") return null;
    const strokes = Array.isArray(ob.strokes) ? ob.strokes.filter((s) => s && typeof s.id === "string") : [];
    const deleted = Array.isArray(ob.deleted) ? ob.deleted.filter((x) => typeof x === "string") : [];
    return strokes.length || deleted.length ? { at: ob.at, strokes, deleted } : null;
  } catch {
    return null;
  }
}

/** Writes (or clears) the outbox; returns its stamp, for clearInkOutboxIf. */
export function writeInkOutbox<S>(pageId: string, surface: InkSurface, strokes: S[], deleted: string[]): number {
  const at = Date.now();
  try {
    const key = inkOutboxKey(pageId, surface);
    if (!strokes.length && !deleted.length) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ at, strokes, deleted }));
  } catch { /* storage full or unavailable: the network save still runs */ }
  return at;
}

/**
 * Clears the outbox only if it is still the one written at `at`: a save sent
 * as a page was left confirms what it carried, not anything drawn there
 * since (the person may have come straight back).
 */
export function clearInkOutboxIf(pageId: string, surface: InkSurface, at: number): void {
  try {
    const key = inkOutboxKey(pageId, surface);
    const raw = localStorage.getItem(key);
    if (raw && (JSON.parse(raw) as { at?: number }).at === at) localStorage.removeItem(key);
  } catch { /* nothing to clear */ }
}
