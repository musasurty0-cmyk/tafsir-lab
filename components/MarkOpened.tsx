"use client";

/**
 * Tells the server this page was opened, for "Continue studying" on /home.
 *
 * Rendered by the page routes. Preloading a page renders it on the server but
 * never mounts it here, so only a page that is really on screen counts. One
 * opened in a background tab counts when that tab is first looked at.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/* A page opened since /home was last drawn, and its stamp on the way. The
   router keeps /home for a minute, so going straight back would show the card
   as it was before. */
let opened: Promise<unknown> | null = null;

export default function MarkOpened({ pageId }: { pageId: string }) {
  useEffect(() => {
    const send = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", send);
      opened = fetch(`/api/pages/${pageId}/opened`, { method: "POST", keepalive: true }).catch(() => {});
    };
    document.addEventListener("visibilitychange", send);
    send();
    return () => document.removeEventListener("visibilitychange", send);
  }, [pageId]);
  return null;
}

/** For /home: draw the card again if a page was opened since. */
export function useFreshAfterOpening() {
  const router = useRouter();
  useEffect(() => {
    const waiting = opened;
    if (!waiting) return;
    opened = null;
    waiting.then(() => router.refresh());
  }, [router]);
}
