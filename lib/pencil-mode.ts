"use client";

/**
 * Keeping iPadOS Scribble off the board.
 *
 * Scribble turns Apple Pencil writing into typed text wherever it finds a text
 * field near the Pencil, and once it takes a stroke the page stops receiving
 * the Pencil at all. Text boxes on a board were text fields the whole time, so
 * writing near one lost the Pencil after a letter or two (5 Dec 2026: fine with
 * Scribble off, and Excalidraw, whose text is only editable while being typed,
 * was fine with it on).
 *
 * So on an iPad a text box is a text field only once it has been tapped, and
 * only until it loses the caret (FreeTextBox). Everywhere else nothing changes:
 * only iPadOS has Scribble.
 */

/** An iPad: iPadOS reports itself as a Mac with a touch screen. */
export function isIPad(): boolean {
  return typeof navigator !== "undefined" &&
    (/iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
}
