"use client";

/**
 * Which of a sūrah's pages have something new from someone else: the dots in
 * the sidebar.
 *
 * The page on screen is told to the server as seen when it opens, when the
 * tab is hidden and when it is left, so words you watched arrive are not
 * called new afterwards.
 */

import { useEffect, useState } from "react";
import { shouldPoll } from "@/lib/idle";

const POLL_MS = 15_000;

/* The last "seen" still on its way. The view is rebuilt when another page
   opens, so this outlives it: asking for the dots before the page just left
   is recorded would put one on it. */
let settling: Promise<unknown> = Promise.resolve();

function sendSeen(pageId: string) {
  settling = fetch(`/api/pages/${pageId}/seen`, { method: "POST", keepalive: true }).catch(() => {});
}

export function useUnreadPages(workspaceId: string, surahNumber: number, pageId: string | null, on: boolean): Set<string> {
  const [unread, setUnread] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!on || !pageId) return;
    let live = true;
    const ask = async () => {
      await settling;
      try {
        const r = await fetch(`/api/workspaces/${workspaceId}/surahs/${surahNumber}/unread`);
        if (!r.ok || !live) return;
        const { pages } = await r.json() as { pages: string[] };
        if (live) setUnread((cur) => (cur.size === pages.length && pages.every((p) => cur.has(p)) ? cur : new Set(pages)));
      } catch { /* the next one will do */ }
    };
    if (document.visibilityState === "visible") sendSeen(pageId);
    ask();
    const iv = setInterval(() => { if (shouldPoll()) ask(); }, POLL_MS);
    const onVisibility = () => {
      sendSeen(pageId);
      if (document.visibilityState === "visible") ask();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      live = false;
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVisibility);
      if (document.visibilityState === "visible") sendSeen(pageId);
    };
  }, [workspaceId, surahNumber, pageId, on]);

  return unread;
}
