"use client";

/**
 * EditorInkLayer — stylus-first ink over the Mode A typed notebook.
 *
 * No mode toggle, no floating buttons: the PEN draws the moment it touches
 * the page (GoodNotes model). Finger scrolls and taps as normal; mouse and
 * keyboard edit text as normal. Only pointerType === "pen" inks.
 *
 * iPad Safari note: the Apple Pencil ALSO fires touch events (touchType
 * "stylus"); if the browser is allowed to handle them it claims the Pencil
 * for scrolling and cancels our pointer stream — that was the "pen moves
 * the page instead of drawing" bug. We preventDefault stylus touchstart/
 * touchmove (capture, passive:false) so the Pencil's pointer events flow.
 *
 * A slim tool pill (pen / highlighter / eraser / colors / undo) auto-appears
 * on the first pen touch and can be dismissed — zero chrome while typing.
 *
 * Strokes live in content space (they scroll with the text), persist
 * per-user via the drawings API with surface:"editor" (server merges so
 * Mushaf-canvas saves never clobber them), and collaborators' editor ink
 * renders softened via a 20s poll.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { clearInkOutboxIf, readInkOutbox, writeInkOutbox } from "@/lib/ink-outbox";
import { shouldPoll } from "@/lib/idle";
import { readInk, saveInk } from "@/lib/collab/ink-client";
import { PenLine, Highlighter, Eraser, Undo2, X } from "lucide-react";
import {
  type Pt, type InkStroke,
  normPts, hitTest, drawSmooth, strokeSurface, mergeServerInk,
  strokeBottom, inkCanvasSize,
  type InkSeen, noteInkVersions,
} from "@/lib/ink";

// ── Types / constants ──────────────────────────────────────────────────────

type InkTool = "pen" | "highlight" | "eraser";

interface OtherInkLayer { authorId: string; strokes: InkStroke[] }

interface Props { pageId: string }

const INK_COLORS      = ["#dc2626", "#18181b", "#2563eb", "#16a34a", "#fbbf24"];
const PEN_WIDTH       = 2.2;
const HIGHLIGHT_WIDTH = 14;
const ERASER_RADIUS   = 16;
const SAVE_DEBOUNCE   = 1200;
const OTHERS_POLL_MS  = 20000;

const OPACITY: Record<"pen" | "highlight", number> = { pen: 1, highlight: 0.4 };

/* How far down each committed stroke reaches. Strokes are never changed in
   place, so it is worked out once; entries go when their strokes do. */
const bottoms = new WeakMap<InkStroke, number>();
function bottomOf(s: InkStroke): number {
  let b = bottoms.get(s);
  if (b === undefined) bottoms.set(s, b = strokeBottom(normPts(s.points as unknown[]), s.width));
  return b;
}

// ── Component ──────────────────────────────────────────────────────────────

export default function EditorInkLayer({ pageId }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef    = useRef(0);

  const [tool,  setTool]  = useState<InkTool>("pen");
  const [color, setColor] = useState(INK_COLORS[0]);
  const [pillVisible, setPillVisible] = useState(false);
  const [canUndo, setCanUndo] = useState(false);

  const toolRef  = useRef(tool);
  useEffect(() => { toolRef.current = tool; }, [tool]);
  const colorRef = useRef(color);
  useEffect(() => { colorRef.current = color; }, [color]);

  const strokesRef    = useRef<InkStroke[]>([]);
  const othersRef     = useRef<OtherInkLayer[]>([]);
  const isDrawingRef  = useRef(false);
  /** True while a pen pointer is in contact — lets the touch handler
   *  suppress Android's typeless stylus compat-touches. */
  const penContactRef = useRef(false);
  const activePtsRef  = useRef<Pt[]>([]);
  const activeToolRef = useRef<"pen" | "highlight">("pen");
  const saveTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* What the server hasn't confirmed: strokes drawn since the last save, and
     strokes erased or undone. The server keeps any stroke it isn't told to
     delete, so an erase that never named its strokes came back on reload;
     and a poll that replaced the list wholesale could swallow a stroke drawn
     a moment before, while its save was still waiting. */
  const pendingRef    = useRef<Set<string>>(new Set());
  const deletedRef    = useRef<Set<string>>(new Set());
  /* When the server CONFIRMED each save and each erase. A poll's reply
     describes the server as it was when the poll was sent, so it says nothing
     about anything confirmed after that. Without these, a stroke whose save
     landed while a poll was in flight was missing from the reply, no longer
     pending, and so dropped -- handwriting vanished for up to 20 seconds and
     came back with the next poll. An erase confirmed mid-poll brought the
     erased stroke back for the same 20 seconds. The Muṣḥaf canvas closed
     this race long ago (DrawingCanvas syncMyStrokes); this layer had not. */
  const savedAtRef    = useRef<Map<string, number>>(new Map());
  /* The versions of this page's ink already here (lib/collab/ink-client readInk): reads
     send them so only what changed comes back; a save updates `mine`. */
  const inkSeenRef    = useRef<InkSeen>({ mine: null, others: null });
  const erasedAtRef   = useRef<Map<string, number>>(new Map());
  /* Which page's ink the refs hold, bumped when pageId changes: a save still
     in flight from the page before must not mark anything here as saved. */
  const genRef        = useRef(0);

  // ── Render ─────────────────────────────────────────────────────────────

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const cssW = parent.clientWidth;
    if (!cssW) return;

    const activeWidth = activeToolRef.current === "highlight" ? HIGHLIGHT_WIDTH : PEN_WIDTH;
    let inkBottom = isDrawingRef.current ? strokeBottom(activePtsRef.current, activeWidth) : 0;
    for (const s of strokesRef.current) inkBottom = Math.max(inkBottom, bottomOf(s));
    for (const layer of othersRef.current) {
      for (const s of layer.strokes) inkBottom = Math.max(inkBottom, bottomOf(s));
    }

    /* As tall as the ink, and nothing without any (lib/ink inkCanvasSize).
       Never from scrollHeight: that counts this canvas, so it could not shrink. */
    const { cssH, w, h, scale } = inkCanvasSize({
      cssW, contentH: parent.clientHeight, inkBottom, dpr: window.devicePixelRatio || 1,
    });
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width  = w;
      canvas.height = h;
    }
    const styleH = `${cssH}px`;
    if (canvas.style.height !== styleH) canvas.style.height = styleH;
    if (!cssH) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Collaborators' editor ink — EXACT stored opacity (no viewer-side
    // dimming; strokes must render identically on every device/session).
    for (const layer of othersRef.current) {
      for (const s of layer.strokes) {
        const pts = normPts(s.points as unknown[]);
        drawSmooth(ctx, pts, s.color, s.width, s.opacity, s.tool === "pen");
      }
    }

    // My committed strokes
    for (const s of strokesRef.current) {
      const pts = normPts(s.points as unknown[]);
      drawSmooth(ctx, pts, s.color, s.width, s.opacity, s.tool === "pen");
    }

    // Active stroke
    if (isDrawingRef.current && activePtsRef.current.length > 0) {
      const t = activeToolRef.current;
      drawSmooth(
        ctx, activePtsRef.current, colorRef.current, activeWidth,
        OPACITY[t], t === "pen",
      );
    }
  }, []);

  const scheduleRender = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(render);
  }, [render]);

  // Re-render when the editor content grows/reflows
  useEffect(() => {
    const parent = canvasRef.current?.parentElement;
    if (!parent) return;
    const ro = new ResizeObserver(scheduleRender);
    ro.observe(parent);
    const pm = parent.querySelector(".page-editor-content");
    if (pm) ro.observe(pm);
    return () => { ro.disconnect(); cancelAnimationFrame(rafRef.current); };
  }, [scheduleRender]);

  // ── Persistence ────────────────────────────────────────────────────────

  /** Mirror what's unsaved into this browser's storage (see lib/ink-outbox). */
  const writeOutbox = useCallback(() => {
    writeInkOutbox(
      pageId, "editor",
      strokesRef.current.filter((st) => pendingRef.current.has(st.id)),
      [...deletedRef.current],
    );
  }, [pageId]);

  /* One save at a time. With the database slow, every stroke used to start
     another save while the last was still running, each carrying every
     unconfirmed stroke, and they piled up until each one took minutes and
     the site went down with them. A save asked for meanwhile now waits for
     the running one, then goes (with the usual retries). The flush as a tab
     closes is the exception: it goes at once, or it never would. */
  const inFlightRef  = useRef<Promise<Response | null> | null>(null);
  const saveAgainRef = useRef(false);
  const scheduleSaveRef = useRef<() => void>(() => {});

  const putOnce = useCallback((keepalive = false) => {
    const strokes = strokesRef.current.filter((st) => pendingRef.current.has(st.id));
    const deletedIds = [...deletedRef.current];
    if (!strokes.length && !deletedIds.length) { writeOutbox(); return Promise.resolve(null); }
    const body = JSON.stringify({ strokes, surface: "editor", deletedIds, base: inkSeenRef.current.mine });
    const gen  = genRef.current;
    return saveInk(pageId, body, keepalive).then((r) => {
      if (!r.ok) throw new Error("save failed: " + r.status);
      if (gen !== genRef.current) return r;   // the page was left meanwhile
      r.clone().json().then((j: { mine?: string }) => noteInkVersions(inkSeenRef.current, j)).catch(() => {});
      const t = Date.now();
      for (const st of strokes) { pendingRef.current.delete(st.id); savedAtRef.current.set(st.id, t); }
      for (const id of deletedIds) { deletedRef.current.delete(id); erasedAtRef.current.set(id, t); }
      writeOutbox();
      return r;
    });
  }, [pageId, writeOutbox]);

  const putStrokes = useCallback((keepalive = false): Promise<Response | null> => {
    if (inFlightRef.current && !keepalive) {
      saveAgainRef.current = true;
      return inFlightRef.current;
    }
    const run = putOnce(keepalive).finally(() => {
      if (inFlightRef.current === run) inFlightRef.current = null;
      if (saveAgainRef.current) { saveAgainRef.current = false; scheduleSaveRef.current(); }
    });
    inFlightRef.current = run;
    return run;
  }, [putOnce]);

  const scheduleSave = useCallback(() => {
    writeOutbox();
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      /* Back off 3s, 6s, 12s, 24s, 48s, then once a minute while anything is
         unsaved. It used to try twice and stop, leaving the last strokes
         unsent until the next one. */
      const gen = genRef.current;
      const unsaved = () => pendingRef.current.size > 0 || deletedRef.current.size > 0;
      const attempt = (n: number) => {
        putStrokes().catch(() => {
          if (gen !== genRef.current) return;   // that page was left; its outbox has the ink
          saveTimerRef.current = setTimeout(() => {
            saveTimerRef.current = null;
            if (gen === genRef.current && unsaved()) attempt(n + 1);
          }, Math.min(60_000, 3000 * 2 ** n));
        });
      };
      attempt(0);
    }, SAVE_DEBOUNCE);
  }, [putStrokes, writeOutbox]);
  useEffect(() => { scheduleSaveRef.current = scheduleSave; }, [scheduleSave]);

  useEffect(() => {
    let cancelled = false;
    let first = true;
    genRef.current++;
    inFlightRef.current  = null;
    saveAgainRef.current = false;
    pendingRef.current = new Set();
    deletedRef.current = new Set();
    savedAtRef.current = new Map();
    erasedAtRef.current = new Map();
    strokesRef.current = [];

    // Unsaved ink from an earlier visit: shown now, sent again once loaded.
    const outbox = readInkOutbox<InkStroke>(pageId, "editor");
    if (outbox) {
      for (const id of outbox.deleted) deletedRef.current.add(id);
      strokesRef.current = outbox.strokes.filter((st) => !deletedRef.current.has(st.id));
      for (const st of strokesRef.current) pendingRef.current.add(st.id);
      setCanUndo(strokesRef.current.length > 0);
      scheduleRender();
    }

    inkSeenRef.current = { mine: null, others: null };
    function load() {
      const issuedAt = Date.now();   // anything confirmed after this cannot be in the reply
      // Only the editor's own ink: the page's Mushaf ink can be far larger.
      readInk(pageId, inkSeenRef.current, { surface: "editor" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { myStrokes?: InkStroke[]; otherLayers?: OtherInkLayer[]; mine?: string; others?: string; unchanged?: boolean } | null) => {
          if (!d || cancelled) return;
          noteInkVersions(inkSeenRef.current, d);
          // Merge, never replace — and never read the reply's silence about
          // anything confirmed after it was asked for (lib/ink mergeServerInk).
          strokesRef.current = mergeServerInk(
            strokesRef.current,
            (d.myStrokes ?? []).filter((s) => strokeSurface(s) === "editor"),
            { pending: pendingRef.current, deleted: deletedRef.current, savedAt: savedAtRef.current, erasedAt: erasedAtRef.current },
            issuedAt,
          );
          if (first) {
            first = false;
            if (pendingRef.current.size || deletedRef.current.size) scheduleSave();
          }
          othersRef.current  = (d.otherLayers ?? []).map((l) => ({
            authorId: l.authorId,
            strokes:  l.strokes.filter((s) => strokeSurface(s) === "editor"),
          }));
          setCanUndo(strokesRef.current.length > 0);
          scheduleRender();
        })
        .catch(() => {});
    }

    load();
    const id = setInterval(() => {
      if (shouldPoll()) load();   // visible, and someone at the page (lib/idle)
    }, OTHERS_POLL_MS);

    function flush() {
      if (!saveTimerRef.current && !pendingRef.current.size && !deletedRef.current.size) return;
      if (saveTimerRef.current) { clearTimeout(saveTimerRef.current); saveTimerRef.current = null; }
      putStrokes(true).catch(() => {});
    }
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
      else retryNow();
    };
    /* Back online, or back to the tab: send what is unsaved now. */
    function retryNow() {
      if (pendingRef.current.size || deletedRef.current.size) scheduleSave();
    }
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", retryNow);

    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", retryNow);
      /* Leaving this page's ink (Mushaf view, another page): what is
         unconfirmed goes now. The waiting save used to be dropped here, so
         the last strokes reached no other device. The outbox keeps them
         until the server says it has them. */
      if (saveTimerRef.current) { clearTimeout(saveTimerRef.current); saveTimerRef.current = null; }
      const strokes = strokesRef.current.filter((st) => pendingRef.current.has(st.id));
      const deletedIds = [...deletedRef.current];
      if (!strokes.length && !deletedIds.length) return;
      const at = writeInkOutbox(pageId, "editor", strokes, deletedIds);
      saveInk(pageId, JSON.stringify({ strokes, surface: "editor", deletedIds }), true)
        .then((r) => { if (r.ok) clearInkOutboxIf(pageId, "editor", at); })
        .catch(() => { /* kept in the outbox: sent the next time this page opens */ });
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, putStrokes, scheduleRender]);

  // ── Stylus input — native capture-phase listeners on the editor ────────
  // Pen draws, everything else passes through untouched. Capture phase runs
  // before ProseMirror's handlers, so a pen tap never moves the caret.

  useEffect(() => {
    const parent = canvasRef.current?.parentElement;
    if (!parent) return;

    function toContent(e: PointerEvent): [number, number] {
      const rect = canvasRef.current!.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    }

    function eraseAt(x: number, y: number) {
      const prev = strokesRef.current;
      const next = prev.filter((s) => !hitTest(normPts(s.points as unknown[]), x, y, ERASER_RADIUS));
      if (next.length !== prev.length) {
        const kept = new Set(next.map((s) => s.id));
        for (const s of prev) if (!kept.has(s.id)) { deletedRef.current.add(s.id); pendingRef.current.delete(s.id); }
        strokesRef.current = next;
        setCanUndo(next.length > 0);
        scheduleSave();
        scheduleRender();
      }
    }

    function onPointerDown(e: PointerEvent) {
      if (e.pointerType !== "pen") return;
      penContactRef.current = true; // Android: flag before compat touch events
      e.preventDefault();
      e.stopPropagation();
      setPillVisible(true);

      const [x, y] = toContent(e);
      if (toolRef.current === "eraser") { eraseAt(x, y); return; }

      try { parent!.setPointerCapture(e.pointerId); } catch { /* ok */ }
      isDrawingRef.current  = true;
      activeToolRef.current = toolRef.current as "pen" | "highlight";
      activePtsRef.current  = [[x, y, Math.max(0.1, e.pressure || 0.5)]];
      scheduleRender();
    }

    function onPointerMove(e: PointerEvent) {
      if (e.pointerType !== "pen") return;
      if (toolRef.current === "eraser") {
        if (e.buttons & 1) { const [x, y] = toContent(e); eraseAt(x, y); }
        return;
      }
      if (!isDrawingRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      const events = e.getCoalescedEvents?.() ?? [e];
      const rect = canvasRef.current!.getBoundingClientRect();
      for (const ev of events) {
        activePtsRef.current.push([
          ev.clientX - rect.left,
          ev.clientY - rect.top,
          Math.max(0.1, ev.pressure || 0.5),
        ]);
      }
      scheduleRender();
    }

    function onPointerUp(e: PointerEvent) {
      if (e.pointerType !== "pen") return;
      penContactRef.current = false;
      if (!isDrawingRef.current) return;
      e.preventDefault();

      isDrawingRef.current = false;
      const pts = activePtsRef.current;
      activePtsRef.current = [];

      if (pts.length >= 1) {
        const t = activeToolRef.current;
        const id = crypto.randomUUID();
        pendingRef.current.add(id);
        strokesRef.current = [...strokesRef.current, {
          id,
          tool:    t,
          points:  pts,
          color:   colorRef.current,
          width:   t === "highlight" ? HIGHLIGHT_WIDTH : PEN_WIDTH,
          opacity: OPACITY[t],
          surface: "editor",
        }];
        setCanUndo(true);
        scheduleSave();
      }
      scheduleRender();
    }

    // The stylus also emits compatibility TOUCH events. If the browser is
    // allowed to handle them it claims the pen for page scrolling and
    // CANCELS our pointer stream — pen pans, and each cancelled fragment
    // commits as a "dot".
    //   iOS Safari:      touch.touchType === "stylus" identifies the Pencil.
    //   Android Chrome:  touchType does NOT exist — so we also preventDefault
    //                    any touch that arrives while a pen pointer is in
    //                    contact (pointerdown fires before the compat touch).
    function onTouch(e: TouchEvent) {
      if (penContactRef.current) { e.preventDefault(); return; }
      let allStylus = e.changedTouches.length > 0;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i] as Touch & { touchType?: string };
        if (t.touchType !== "stylus") { allStylus = false; break; }
      }
      if (allStylus) e.preventDefault(); // fingers untouched → scroll works
    }

    parent.addEventListener("pointerdown",   onPointerDown, { capture: true });
    parent.addEventListener("pointermove",   onPointerMove, { capture: true });
    parent.addEventListener("pointerup",     onPointerUp,   { capture: true });
    parent.addEventListener("pointercancel", onPointerUp,   { capture: true });
    parent.addEventListener("touchstart",    onTouch,       { capture: true, passive: false });
    parent.addEventListener("touchmove",     onTouch,       { capture: true, passive: false });

    return () => {
      parent.removeEventListener("pointerdown",   onPointerDown, { capture: true } as EventListenerOptions);
      parent.removeEventListener("pointermove",   onPointerMove, { capture: true } as EventListenerOptions);
      parent.removeEventListener("pointerup",     onPointerUp,   { capture: true } as EventListenerOptions);
      parent.removeEventListener("pointercancel", onPointerUp,   { capture: true } as EventListenerOptions);
      parent.removeEventListener("touchstart",    onTouch,       { capture: true } as EventListenerOptions);
      parent.removeEventListener("touchmove",     onTouch,       { capture: true } as EventListenerOptions);
    };
  }, [scheduleRender, scheduleSave]);

  // ── Undo ───────────────────────────────────────────────────────────────

  const undo = useCallback(() => {
    if (!strokesRef.current.length) return;
    const last = strokesRef.current[strokesRef.current.length - 1];
    deletedRef.current.add(last.id);
    pendingRef.current.delete(last.id);
    strokesRef.current = strokesRef.current.slice(0, -1);
    setCanUndo(strokesRef.current.length > 0);
    scheduleSave();
    scheduleRender();
  }, [scheduleSave, scheduleRender]);

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <>
      {/* Display-only canvas — all input arrives via the editor container.
          Nothing until there is ink; render() sizes it from then on. */}
      <canvas ref={canvasRef} className="editor-ink-canvas" width={0} height={0} style={{ height: 0 }} />

      {/* Tool pill — appears on first pen touch, dismissible, zero chrome
          while typing */}
      {pillVisible && (
        <div className="editor-fab-row">
          <div className="editor-ink-pill">
            <button
              className="editor-ink-btn"
              data-active={tool === "pen" ? "true" : "false"}
              title="Pen"
              onClick={() => setTool("pen")}
            >
              <PenLine size={15} />
            </button>
            <button
              className="editor-ink-btn"
              data-active={tool === "highlight" ? "true" : "false"}
              title="Highlighter"
              onClick={() => setTool("highlight")}
            >
              <Highlighter size={15} />
            </button>
            <button
              className="editor-ink-btn"
              data-active={tool === "eraser" ? "true" : "false"}
              title="Eraser"
              onClick={() => setTool("eraser")}
            >
              <Eraser size={15} />
            </button>

            <span className="editor-ink-sep" />

            {INK_COLORS.map((c) => (
              <button
                key={c}
                className="editor-ink-swatch"
                data-active={color === c ? "true" : "false"}
                style={{ background: c }}
                title="Ink color"
                onClick={() => setColor(c)}
              />
            ))}

            <span className="editor-ink-sep" />

            <button
              className="editor-ink-btn"
              title="Undo ink"
              disabled={!canUndo}
              onClick={undo}
            >
              <Undo2 size={15} />
            </button>
            <button
              className="editor-ink-btn editor-ink-done"
              title="Hide toolbar"
              onClick={() => setPillVisible(false)}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
