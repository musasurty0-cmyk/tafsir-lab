"use client";

/**
 * Pencil mode: whether someone is writing on a board with an Apple Pencil.
 *
 * iPadOS Scribble turns Pencil writing into typed text wherever it finds a
 * text field near the Pencil, and once it takes a stroke the page stops
 * receiving the Pencil at all. Text boxes on a board are text fields the whole
 * time, so writing near one lost the Pencil after a letter or two (5 Dec 2026:
 * fine with Scribble off, and Excalidraw, whose text is only editable while
 * being typed, was fine with it on).
 *
 * So on an iPad, a Pencil stroke on a board switches pencil mode on, and while
 * it is on, text boxes stop being text fields unless you tap one (FreeTextBox).
 * Any finger or mouse touch switches it off and every box is editable again,
 * so nothing changes for anyone who is not using a Pencil. Elsewhere it is
 * never switched on: only iPadOS has Scribble.
 */

let on = false;
const subscribers = new Set<() => void>();

export function pencilMode(): boolean { return on; }

export function onPencilMode(fn: () => void): () => void {
  subscribers.add(fn);
  return () => { subscribers.delete(fn); };
}

/** An iPad: iPadOS reports itself as a Mac with a touch screen. */
const isIPad = () =>
  typeof navigator !== "undefined" &&
  (/iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

function set(v: boolean) {
  if (on === v) return;
  on = v;
  for (const fn of subscribers) fn();
}

/** A Pencil stroke has started on a board (DrawingCanvas). */
export function pencilWrote() { if (isIPad()) set(true); }

// Any finger or mouse touch, anywhere, ends pencil mode.
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", (e) => { if (e.pointerType !== "pen") set(false); }, true);
}
