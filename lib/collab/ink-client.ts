/**
 * Reading and saving a page's handwriting, from the browser.
 *
 * Ink lives in the page's realtime room on Cloudflare (party/ink.ts), not in
 * the database: it was the largest thing a page read and wrote, and it ran the
 * Supabase plan out of egress and disk IO. The browser talks to the room
 * directly, with the same short-lived token the live connection uses.
 *
 * Reads are plain GETs and saves are POSTs with a text/plain body: neither
 * needs a CORS preflight, so a save sent as the tab closes (keepalive) still
 * goes. The replies are the shapes the old /api/pages/[pageId]/drawings route
 * returned, so the code that merges them did not change.
 *
 * `pageId` may also name a private Mushaf board, "<pageId>.u.<userId>"
 * (boardRoom): that board's own room, with its own token.
 */

import { PARTYKIT_HOST } from "./config";
import { getCollabToken, peekCollabToken } from "./collab-token";
import type { InkSeen } from "@/lib/ink";

/** The room of one person's own Mushaf board on a page (Workspace.privateBoards). */
export const boardRoom = (pageId: string, userId: string) => `${pageId}.u.${userId}`;

function roomUrl(pageId: string, q: URLSearchParams): string {
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(PARTYKIT_HOST);
  return `${local ? "http" : "https"}://${PARTYKIT_HOST}/parties/main/${encodeURIComponent(pageId)}/ink?${q}`;
}

/**
 * What part of a page's ink a read wants (party/ink.ts InkScope): one Mushaf
 * page of the canvas, or the editor's ink. Without it, everything: a page
 * with a whole sūrah of Mushaf ink (one has 68 MB) would be downloaded in
 * full just to show one page of it.
 */
export interface InkReadScope { surface: "canvas" | "editor"; mushafPage?: number }

/** The page's ink (or the part `scope` asks for), less whatever `seen` says is already here. */
export async function readInk(pageId: string, seen?: InkSeen | null, scope?: InkReadScope): Promise<Response> {
  const q = new URLSearchParams({ token: await getCollabToken(pageId) });
  if (seen?.mine) q.set("mine", seen.mine);
  if (seen?.others) q.set("others", seen.others);
  if (scope) {
    q.set("surface", scope.surface);
    if (scope.surface === "canvas" && scope.mushafPage !== undefined) q.set("mp", String(scope.mushafPage));
  }
  /* A read that has not even started answering in 15 seconds is stuck (a
     waking laptop, a dropped connection), and without a limit the browser
     could wait minutes before failing it. Only the wait for the first byte
     is limited: a large page of ink still downloading on a slow line is
     working and is left to finish. */
  const ctl = new AbortController();
  const stuck = setTimeout(() => ctl.abort(), READ_START_MS);
  try {
    return await fetch(roomUrl(pageId, q), { cache: "no-store", signal: ctl.signal });
  } finally {
    clearTimeout(stuck);
  }
}
const READ_START_MS = 15_000;

/**
 * Save strokes and erasures (`body` is the JSON the old route took). With
 * `keepalive`, for a tab that is closing, it goes with the token in hand
 * rather than wait to fetch one.
 */
export async function saveInk(pageId: string, body: string, keepalive = false): Promise<Response> {
  const token = (keepalive ? peekCollabToken(pageId) : null) ?? await getCollabToken(pageId);
  const res = await fetch(roomUrl(pageId, new URLSearchParams({ token })), {
    method:  "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body,
    // The browser refuses a keepalive request over 64 KB outright; past that
    // it goes as an ordinary request.
    keepalive: keepalive && body.length < 60_000,
  });
  if (res.ok) {
    /* The page's first ink: mark it in the database, the one thing there
       that needs to know (a sūrah counts as started if it has ink). */
    res.clone().json()
      .then((j: { first?: boolean }) => { if (j.first) fetch(`/api/pages/${pageId.split(".u.")[0]}/ink-mark`, { method: "POST" }).catch(() => {}); })
      .catch(() => {});
  }
  return res;
}
