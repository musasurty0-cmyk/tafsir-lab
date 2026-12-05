"use client";

/**
 * Pen diagnostics, for a device we cannot attach a debugger to (an iPad).
 *
 * Switched on per browser at /inkdebug (localStorage "tl-ink-debug"). While on,
 * a small panel in the corner lists the last pen and touch events the page
 * received, where they landed, whether something cancelled them, any script
 * error, and what the canvas made of them. A screenshot of it after the Pencil
 * "stops" shows where strokes are being lost. It records nothing anywhere and
 * draws nothing on the board; off, it renders nothing at all.
 */

import { useEffect, useRef, useState } from "react";

export const INK_DEBUG_KEY = "tl-ink-debug";

export function inkDebugOn(): boolean {
  try { return localStorage.getItem(INK_DEBUG_KEY) === "1"; } catch { return false; }
}

export interface InkDebugState { tool: string; drawing: boolean; penActive: string; mine: number; save: string }

const short = (el: EventTarget | null) => {
  const e = el as HTMLElement | null;
  if (!e || !e.tagName) return "?";
  const cls = typeof e.className === "string" ? e.className.split(/\s+/).filter(Boolean).slice(0, 2).join(".") : "";
  return (e.tagName.toLowerCase() + (cls ? "." + cls : "")).slice(0, 34);
};

export default function InkDebug({ state }: { state: () => InkDebugState }) {
  const [on, setOn] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const [snap, setSnap] = useState<InkDebugState | null>(null);
  const counts = useRef({ down: 0, up: 0, cancel: 0, moves: 0, errors: 0 });
  const t0 = useRef(0);

  useEffect(() => { setOn(inkDebugOn()); }, []);

  useEffect(() => {
    if (!on) return;
    t0.current = performance.now();
    const add = (s: string) => setLines((l) => [...l.slice(-15), `${((performance.now() - t0.current) / 1000).toFixed(2)} ${s}`]);
    const pe = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      if (e.type === "pointermove") { counts.current.moves++; return; }
      if (e.type === "pointerdown") counts.current.down++;
      if (e.type === "pointerup") counts.current.up++;
      if (e.type === "pointercancel") counts.current.cancel++;
      // Read after the page's own handlers have run: was it cancelled?
      setTimeout(() => add(`${e.type.replace("pointer", "p:")} ${e.pointerType} #${e.pointerId} pr${e.pressure.toFixed(2)} b${e.buttons} → ${short(e.target)}${e.defaultPrevented ? " (prevented)" : ""}`), 0);
    };
    const te = (e: TouchEvent) => {
      const t = e.changedTouches[0] as (Touch & { touchType?: string }) | undefined;
      setTimeout(() => add(`${e.type.replace("touch", "t:")} ${t?.touchType ?? "?"} n${e.touches.length} → ${short(e.target)}${e.defaultPrevented ? " (prevented)" : ""}${e.cancelable ? "" : " (not cancelable)"}`), 0);
    };
    const cap = (e: PointerEvent) => { if (e.pointerType !== "mouse") add(`${e.type} #${e.pointerId} → ${short(e.target)}`); };
    const err = (e: ErrorEvent) => { counts.current.errors++; add(`ERROR ${String(e.message).slice(0, 90)}`); };
    const rej = (e: PromiseRejectionEvent) => { counts.current.errors++; add(`REJECT ${String(e.reason).slice(0, 90)}`); };
    /* Capture phase on window: first to see every event, even one the canvas
       stops; "(prevented)" is read a tick later, after the page's handlers. */
    const pTypes = ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const;
    const tTypes = ["touchstart", "touchend", "touchcancel"] as const;
    for (const ty of pTypes) window.addEventListener(ty, pe, true);
    for (const ty of tTypes) window.addEventListener(ty, te, { capture: true, passive: true });
    window.addEventListener("gotpointercapture", cap, true);
    window.addEventListener("lostpointercapture", cap, true);
    window.addEventListener("error", err);
    window.addEventListener("unhandledrejection", rej);
    const tick = setInterval(() => { try { setSnap(state()); } catch { /* canvas gone */ } }, 300);
    return () => {
      for (const ty of pTypes) window.removeEventListener(ty, pe, true);
      for (const ty of tTypes) window.removeEventListener(ty, te, true);
      window.removeEventListener("gotpointercapture", cap, true);
      window.removeEventListener("lostpointercapture", cap, true);
      window.removeEventListener("error", err);
      window.removeEventListener("unhandledrejection", rej);
      clearInterval(tick);
    };
  }, [on, state]);

  if (!on) return null;
  const c = counts.current;
  return (
    <div className="ink-debug" aria-hidden>
      <b>Pen diagnostics</b> (turn off at /inkdebug)
      <div>down {c.down} · up {c.up} · cancel {c.cancel} · moves {c.moves} · errors {c.errors}</div>
      {snap && <div>tool {snap.tool} · drawing {String(snap.drawing)} · penActive “{snap.penActive}” · my strokes {snap.mine} · save {snap.save}</div>}
      <div>{typeof navigator !== "undefined" ? navigator.userAgent.replace(/^Mozilla\/5\.0 /, "").slice(0, 110) : ""}</div>
      <pre>{lines.join("\n")}</pre>
    </div>
  );
}
