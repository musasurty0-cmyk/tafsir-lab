"use client";

/**
 * useRoom — manages one PartySocket connection per page.
 *
 * The socket is created once on mount and torn down on unmount.
 * All consumers (usePresence, DrawingCanvas) share the same socket
 * instance via this hook.
 *
 * Room id = pageId (one room per workspace page).
 *
 * The socket is held in STATE (not a ref) so consumers re-render and
 * receive the instance once it exists — a ref would stay null in every
 * consumer that captured it on first render.
 */

import { useEffect, useRef, useState } from "react";
import PartySocket from "partysocket";
import { PARTYKIT_HOST } from "./config";
import { getCollabToken } from "./collab-token";
import { isLive, onLiveChange } from "./liveness";

/** "paused": closed on purpose because nobody is at the tab (lib/collab/liveness). */
export type RoomStatus = "connecting" | "connected" | "disconnected" | "paused";

export interface Room {
  socket:  PartySocket | null;
  status:  RoomStatus;
  /** Increments on every (re)connection — consumers watch this to re-sync
   *  persisted state after the socket comes back from a drop. */
  epoch:   number;
  send:    (msg: object | ArrayBuffer) => void;
}

// Heartbeat tuning: ping cadence and how long silence is tolerated before we
// decide the (possibly half-open) socket is dead and force a reconnect.
const PING_MS  = 20000;
const STALE_MS = 45000;

/* The library gave a connection 4 seconds before throwing it away and waiting
   3 more to try again. On a slow or shared network (a room full of people on
   one Wi-Fi) that is a loop that never connects. */
const CONNECT_TIMEOUT_MS = 15000;
const RETRY_MIN_MS = 500;
const RETRY_MAX_MS = 5000;

/* How long a dropped connection is "Connecting" before it is "Offline". Every
   reconnect closes the old socket first, so calling a close "Offline" said it
   each time someone came back to the tab, with the new connection already on
   its way. */
const OFFLINE_AFTER_MS = 12000;

export function useRoom(pageId: string): Room {
  const [socket, setSocket] = useState<PartySocket | null>(null);
  const [status, setStatus] = useState<RoomStatus>("connecting");
  const [epoch,  setEpoch]  = useState(0);
  const socketRef = useRef<PartySocket | null>(null);

  useEffect(() => {
    if (!pageId) return;

    const s = new PartySocket({
      host:  PARTYKIT_HOST,
      room:  pageId,
      party: "main",
      /* Same gate as the Yjs provider: the party rejects any socket without a
         valid page-scoped token. `query` is re-evaluated on every reconnect,
         so each carries a fresh 2-minute token from the membership-gated
         endpoint. */
      query: async () => ({ token: await getCollabToken(pageId) }),
      connectionTimeout: CONNECT_TIMEOUT_MS,
      // Spread out, so a dropped network does not bring everyone back in the same instant.
      minReconnectionDelay: RETRY_MIN_MS + Math.random() * 1000,
      maxReconnectionDelay: RETRY_MAX_MS,
    });

    socketRef.current = s;
    setSocket(s);

    let offlineTimer: ReturnType<typeof setTimeout> | null = null;
    const settled = () => { if (offlineTimer) clearTimeout(offlineTimer); offlineTimer = null; };
    /** Trying: "Connecting" at once, "Offline" only if it goes on too long. */
    const trying = () => {
      if (offlineTimer) return;               // already counting; a retry does not restart it
      setStatus((cur) => (cur === "disconnected" ? cur : "connecting"));
      offlineTimer = setTimeout(() => {
        if (s.readyState !== WebSocket.OPEN && isLive()) setStatus("disconnected");
      }, OFFLINE_AFTER_MS);
    };
    trying();

    // Last time we heard ANYTHING from the server (pong, presence, stroke…).
    let lastRecv = Date.now();

    const onOpen  = () => { lastRecv = Date.now(); settled(); setStatus("connected"); setEpoch((e) => e + 1); };
    const onClose = () => { if (isLive()) trying(); else { settled(); setStatus("paused"); } };
    const onMsg   = () => { lastRecv = Date.now(); };
    s.addEventListener("open",    onOpen);
    s.addEventListener("close",   onClose);
    s.addEventListener("error",   onClose);
    s.addEventListener("message", onMsg);

    // Heartbeat: ping regularly and, if the server has gone silent past the
    // stale window (a half-open socket that never fired "close"), force a
    // reconnect. This is what stops "sync worked, then quietly stopped until
    // a manual refresh" — the dead socket is now detected and replaced.
    const beat = setInterval(() => {
      if (document.visibilityState !== "visible" || !isLive()) return;
      const now = Date.now();
      if (s.readyState === WebSocket.OPEN) {
        try { s.send(JSON.stringify({ type: "ping" })); } catch { /* ignore */ }
        if (now - lastRecv > STALE_MS) {
          lastRecv = now;               // avoid rapid reconnect storms
          trying();
          try { s.reconnect(); } catch { /* already reconnecting */ }
        }
      } else if (s.readyState !== WebSocket.CONNECTING) {
        trying();
        try { s.reconnect(); } catch { /* already reconnecting */ }
      }
    }, PING_MS);

    // iOS/iPadOS suspends background tabs and kills the WebSocket. When the
    // student returns (e.g. after checking a translation app mid-lesson),
    // reconnect immediately instead of waiting for the backoff timer.
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !isLive()) return;
      if (s.readyState !== WebSocket.OPEN) {
        trying();
        try { s.reconnect(); } catch { /* already reconnecting */ }
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    // The network came back: do not sit out the rest of a retry delay.
    window.addEventListener("online", onVisible);

    // Let go of the room while nobody is here; take it back the moment they are.
    const stopLive = onLiveChange((live) => {
      if (live) {
        lastRecv = Date.now();
        trying();
        try { s.reconnect(); } catch { /* already reconnecting */ }
      } else {
        s.close();
        settled();
        setStatus("paused");
      }
    });
    if (!isLive()) { s.close(); settled(); setStatus("paused"); }

    return () => {
      stopLive();
      settled();
      clearInterval(beat);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      s.removeEventListener("open",    onOpen);
      s.removeEventListener("close",   onClose);
      s.removeEventListener("error",   onClose);
      s.removeEventListener("message", onMsg);
      s.close();
      socketRef.current = null;
      setSocket(null);
    };
  }, [pageId]);

  function send(msg: object | ArrayBuffer) {
    const s = socketRef.current;
    if (!s || s.readyState !== WebSocket.OPEN) return;
    if (msg instanceof ArrayBuffer) s.send(msg);
    else s.send(JSON.stringify(msg));
  }

  return { socket, status, epoch, send };
}
