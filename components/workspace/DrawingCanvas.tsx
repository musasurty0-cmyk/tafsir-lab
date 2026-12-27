"use client";

/**
 * DrawingCanvas — smooth freehand annotation overlay for Mode B.
 *
 * Rendering strategy
 * ──────────────────
 * Every active stroke is stored as an array of [x, y, pressure] world-space
 * points in a ref.  On every RAF tick we CLEAR the canvas and redraw the
 * entire accumulated path from scratch using the midpoint-quadratic algorithm:
 *
 *   moveTo(p[0])
 *   for i = 1 … n-2:  quadraticCurveTo(p[i], mid(p[i], p[i+1]))
 *   lineTo(p[n-1])
 *
 * Each pointer sample is a bezier CONTROL point, and each midpoint is the
 * through-point.  This chains quadratic arcs into one continuous smooth curve
 * with no visible joints between samples — identical to Miro/GoodNotes.
 *
 * Canvas sizing (fix #4 — pixelation)
 * ────────────────────────────────────
 * Canvas physical dimensions = container.offsetWidth/Height × devicePixelRatio.
 * offsetWidth/Height are always integer CSS pixels → no fractional rounding.
 * We never set canvas.style.width/height from JS — CSS width:100%;height:100%
 * handles display size.  After setting width/height attributes the context is
 * reset automatically; applyVP re-applies the DPR + viewport transform each frame.
 *
 * Page-scoped drawings (fix #8)
 * ─────────────────────────────
 * Each Stroke now carries an optional `mushafPage` field.  On render, only
 * strokes whose mushafPage === currentMushafahPage (or whose mushafPage is
 * absent, for legacy data) are shown.  New strokes are tagged with the current
 * page on creation.
 *
 * Input routing (fix #6)
 * ──────────────────────
 * • touch  → returns immediately; ModeBPage handles panning via touch events
 * • pen    → draws (real pressure from e.pressure)
 * • mouse  → draws (constant pressure 0.5)
 * • hand tool → always returns early regardless of pointer type
 */

import {
  forwardRef, useCallback, useEffect, useImperativeHandle,
  useRef, useState,
} from "react";
import { createPortal } from "react-dom";
import type { CanvasViewport } from "./ModeBPage";
import Toast from "@/components/Toast";
import InkDebug from "./InkDebug";
import { clearInkOutboxIf, inkOutboxKey, readInkOutbox, writeInkOutbox } from "@/lib/ink-outbox";
import { inkCacheKey, readInkCache, writeInkCache } from "@/lib/ink-cache";
import { shouldPoll } from "@/lib/idle";
import { readInk, saveInk } from "@/lib/collab/ink-client";
import {
  type Pt, type InkStroke,
  normPts, hitTest, drawSmooth, drawArrow, paintStroke, strokeSurface,
  lassoTakes, pointsBounds, translatePoints,
  type InkSeen, noteInkVersions,
} from "@/lib/ink";
import { isTypingTarget } from "@/lib/is-typing";

// ── Public types ───────────────────────────────────────────────────────────

export type DrawTool =
  "hand" | "pen" | "highlight" | "arrow" | "eraser" | "text" | "lasso";

/** How long erased ink takes to fade out. Short enough that erasing still
 *  feels instant, long enough to read as a disappearance rather than a blink. */
const ERASE_FADE_MS = 180;

export interface DrawingCanvasHandle {
  undo:  () => void;
  redo:  () => void;
  clear: () => void;
  /** Drop finished strokes in as if they had just been drawn — used by the
   *  mindmap, whose connectors are ordinary arrow ink. */
  addStrokes: (strokes: InkStroke[]) => void;
  /** Save now instead of waiting for the debounce. Resolves true once the
   *  server has everything, false if it refused. */
  saveNow: () => Promise<boolean>;
}

/** saved: the server has it all. unsaved: edits waiting on the debounce.
 *  saving: a request is out. failed: the last attempt was refused — the ink
 *  is still on screen and queued, but not yet stored anywhere. */
export type SaveState = "saved" | "unsaved" | "saving" | "failed";

// Stroke shape + rendering live in lib/ink (shared with the editor ink
// overlay). Canvas strokes are world-space, tagged surface:"canvas".
export type Stroke = InkStroke;

/** One undoable edit, with its inverse implied by `kind`. */
type Op =
  | { kind: "add";    strokes: Stroke[] }
  | { kind: "remove"; strokes: Stroke[] }
  | { kind: "move";   ids: string[]; dx: number; dy: number };

interface DrawingLayer {
  authorId:   string;
  authorName: string;
  strokes:    Stroke[];
}

// ── Constants ──────────────────────────────────────────────────────────────

const TOOL_OPACITY: Record<"pen" | "highlight" | "arrow", number> = {
  pen:       1.00,
  highlight: 0.40,
  arrow:     1.00,
};

const ERASER_RADIUS = 20;

/* A dashed loop, so the lasso does not share the crosshair every drawing tool
   uses. All the canvas cursors are drawn, not native (native ones render
   white on several platforms), and come from theme tokens in globals.css:
   near-black on a light sheet, near-white on a dark one. They were hard-coded
   near-black, which vanished on the dark Mushaf (the owner's report). */
const LASSO_CURSOR = "var(--cursor-lasso)";
const SAVE_DEBOUNCE = 1200;

// (normPts / hitTest / drawSmooth / drawArrow / paintStroke now live in lib/ink)

// ── Props ──────────────────────────────────────────────────────────────────

interface Props {
  pageId:            string;
  mushafPage:        number;  // current Mushaf page — used to scope drawings (fix #8)
  tool:              DrawTool;
  strokeColor:       string;
  strokeWidth:       number;
  viewport:          CanvasViewport;
  roomSocket?:       import("partysocket").default | null;
  /** Active annotation layer ("w:1:2:5" word / "a:1:2" ayah) or null for
   *  the normal page. Anchored strokes render only when their layer is
   *  active; new strokes are tagged with the active layer. */
  activeAnchor?:     string | null;
  onHistoryChange?:  (canUndo: boolean, canRedo: boolean) => void;
  /** Whether this board's ink has reached the server. Drives the save
   *  button, so a save that fails is something you can SEE. */
  onSaveStateChange?: (state: SaveState) => void;
  /** Text tool: called with world-space coordinates when the user clicks
   *  the canvas to place a free text box. */
  onTextPlace?:      (worldX: number, worldY: number) => void;
  /** Eraser hit radius in SCREEN pixels (ring is drawn at this size). */
  eraserRadius?:     number;
  /** Reports which annotation anchors have at least one stroke (mine or a
   *  collaborator's) — drives the persistent word/ayah highlights. */
  onAnchorsChange?:  (anchors: Set<string>) => void;
  /** Strokes per anchor, reported with onAnchorsChange: which layer of an āyah holds more writing. */
  onAnchorCounts?:   (counts: Map<string, number>) => void;
}

// ── Component ─────────────────────────────────────────────────────────────

const DrawingCanvas = forwardRef<DrawingCanvasHandle, Props>(function DrawingCanvas(
  { pageId, mushafPage, tool, strokeColor, strokeWidth, viewport, roomSocket, activeAnchor = null, onHistoryChange, onSaveStateChange, onTextPlace, onAnchorsChange, onAnchorCounts, eraserRadius = ERASER_RADIUS },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const hlCanvasRef  = useRef<HTMLCanvasElement | null>(null);
  const rafRef       = useRef<number>(0);

  // ── tool ref — always current, safe in event-handler closures (fix #6) ──
  const toolRef = useRef(tool);
  useEffect(() => { toolRef.current = tool; }, [tool]);

  // Stroke style refs for the native (capture-phase) stylus handlers
  const strokeColorRef = useRef(strokeColor);
  useEffect(() => { strokeColorRef.current = strokeColor; }, [strokeColor]);
  const strokeWidthRef = useRef(strokeWidth);
  useEffect(() => { strokeWidthRef.current = strokeWidth; }, [strokeWidth]);

  // ── Active stroke — entirely in refs, zero re-renders during drawing ──
  const isDrawingRef   = useRef(false);
  const activePtsRef   = useRef<Pt[]>([]);
  const activeToolRef  = useRef<"pen" | "highlight" | "arrow">("pen");
  const activeColorRef = useRef(strokeColor);
  const activeWidthRef = useRef(strokeWidth);

  // ── Committed strokes ─────────────────────────────────────────────────
  const viewportRef    = useRef(viewport);
  useEffect(() => { viewportRef.current = viewport; }, [viewport]);

  const mushafPageRef  = useRef(mushafPage);
  useEffect(() => { mushafPageRef.current = mushafPage; }, [mushafPage]);

  const anchorRef = useRef<string | null>(activeAnchor);
  useEffect(() => { anchorRef.current = activeAnchor; }, [activeAnchor]);

  /* ── Eraser ────────────────────────────────────────────────────────────
     lastErasePtRef: the previous sample, so a fast drag erases along the
     whole segment instead of only at the points a pointer event happened to
     land on — that sampling gap is what made erasing feel dotted.
     fadingRef: strokes already removed from the data model but still painted
     for a moment, fading out. Purely visual: persistence, undo and the
     collaboration broadcast all treat them as gone immediately. */
  const lastErasePtRef = useRef<{ x: number; y: number } | null>(null);
  const fadingRef      = useRef<{ stroke: Stroke; t0: number }[]>([]);

  // Adjustable eraser size (screen px) — ref so native handlers stay fresh
  const eraserRadiusRef = useRef(eraserRadius);
  useEffect(() => { eraserRadiusRef.current = eraserRadius; }, [eraserRadius]);

  const roomSocketRef = useRef(roomSocket ?? null);
  useEffect(() => { roomSocketRef.current = roomSocket ?? null; }, [roomSocket]);

  /* Whether a rub is under way: true only from a press ON THE BOARD to its
     lift, for the pen and the mouse alike. Nothing else may erase. Not
     `buttons` (iPadOS reports 0 on Pencil moves while the tip is down), and
     not pressure: a Pencil tapping the pen button in the rail also has
     pressure, and it erased a straight line from the last rub to that button,
     through everything written in between (27 Dec 2026). */
  const erasingRef = useRef(false);
  function endErase() { erasingRef.current = false; lastErasePtRef.current = null; }

  // Live-stroke broadcast bookkeeping (see queueLiveSegment)
  const liveSentRef  = useRef(0);
  const liveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // onTextPlace via ref: the native stylus handlers are registered once, so a
  // direct closure captured the MOUNT-TIME callback — text boxes placed with a
  // pen inside a word/ayah layer were anchored to the stale (no-layer) state
  // and appeared on the main board instead of inside the layer.
  const onTextPlaceRef = useRef(onTextPlace);
  useEffect(() => { onTextPlaceRef.current = onTextPlace; }, [onTextPlace]);

  /** EXCLUSIVE layer visibility:
   *  normal mode    → only unanchored strokes (the Main Notes);
   *  word/ayah mode → ONLY that anchor's strokes (Main Notes hidden). */
  function anchorVisible(a?: string): boolean {
    return (a ?? null) === anchorRef.current;
  }

  const allMyStrokesRef = useRef<Stroke[]>([]);  // all strokes including other pages
  const myStrokesRef    = useRef<Stroke[]>([]);   // filtered to current mushafPage
  /** id → when the server last CONFIRMED this stroke saved. Used to tell a
   *  genuinely-deleted stroke apart from one a stale snapshot predates. */
  const savedAtRef = useRef<Map<string, number>>(new Map());
  const [myStrokes, setMyStrokes] = useState<Stroke[]>([]);
  /* NOTE: myStrokesRef is NOT synced from `myStrokes` by an effect.
     It used to be, and that dropped strokes during fast writing.
     The ref is the source of truth — every mutation site sets it imperatively
     and then calls setMyStrokes with the same value — so an effect that
     assigns ref = state can only ever write a STALER value. Finish one stroke
     and start the next before React commits the first, and the effect fires
     with the older array, overwriting the ref that already contained both;
     the following stroke is then built from that truncated list and the one
     in between is gone. This is the "strokes disappear when I write quickly"
     bug. React state here exists only to trigger re-renders. */

  const otherLayersRef = useRef<DrawingLayer[]>([]);
  const [otherLayers, setOtherLayers] = useState<DrawingLayer[]>([]);
  useEffect(() => { otherLayersRef.current = otherLayers; }, [otherLayers]);

  // In-progress strokes from remote peers, keyed by connection id
  const remoteActiveRef = useRef<Map<string, {
    points:      Pt[];
    mushafPage?: number;
    color:       string;
    width:       number;
    anchor?:     string;
  }>>(new Map());

  /* ── History ────────────────────────────────────────────────────────────
     Undo used to be "drop the last stroke in the array", which is only the
     right answer when the only thing that ever happens is drawing. Erasing
     was not undoable at all, and moving ink with the lasso would not have
     been either. So the two stacks hold OPERATIONS, each with an exact
     inverse, and undo/redo apply them. Ops carry stroke objects (add/remove)
     or ids (move) — never indices, which a collaborator's sync can invalidate
     between the op and its undo. */
  const undoRef = useRef<Op[]>([]);
  const redoRef = useRef<Op[]>([]);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Lasso selection ────────────────────────────────────────────────────
  // The loop being drawn right now (world space), the ids it caught, and the
  // live drag offset while the selection is being carried. All refs: this
  // changes every pointer event and none of it belongs in React state.
  const lassoPtsRef    = useRef<Pt[]>([]);
  const isLassoingRef  = useRef(false);
  const selectedRef    = useRef<Set<string>>(new Set());
  const dragRef        = useRef<{ x0: number; y0: number; dx: number; dy: number } | null>(null);

  // ── Persistence-safety bookkeeping ────────────────────────────────────
  // tombstones: ids the user deleted this session (undo / eraser / clear).
  //   Sent with every PUT so the server can remove them; the server merge is
  //   otherwise ADDITIVE by id, so a save can never wipe strokes it doesn't
  //   know about (draw-before-load, or the same user on a second device).
  // savedIds: ids known to exist on the server (returned by a GET, or
  //   included in a PUT that succeeded). A stroke we know was on the server
  //   that later vanishes from a GET was deleted elsewhere → drop it locally.
  const tombstonesRef = useRef<Set<string>>(new Set());
  /* The versions of this page's ink already here (lib/collab/ink-client readInk): every
     read sends them so only what changed comes back, and a save updates
     `mine` so drawing never downloads your own ink again. */
  const inkSeenRef    = useRef<InkSeen>({ mine: null, others: null });
  /* Every read asks for ONE Mushaf page's ink (the one open), never the
     whole page tab's: one tab holds a whole surah of handwriting (25,556
     strokes, 68 MB), and downloading all of it to show one page made it
     crawl. Resolves with the page asked for, so a reply that arrives after
     the page was turned can be told apart and dropped. */
  /* ── This device's picture of a page's ink (lib/ink-cache) ────────────
     A page with a lot of handwriting used to show nothing until its whole
     download landed, and on a slow or waking connection that could take a
     minute or more. The last ink read of each Mushaf page is kept on the
     device and painted at once, only until the server's reply for that page
     arrives (serverPageRef). It is never merged into the strokes this canvas
     saves, so it cannot bring back erased ink or be sent anywhere. */
  const previewRef    = useRef<{ page: number; strokes: Stroke[] } | null>(null);
  const renderRef     = useRef<() => void>(() => {});
  const serverPageRef = useRef<number | null>(null);
  const showCachedInk = useCallback((page: number) => {
    readInkCache<Stroke>(inkCacheKey(pageId, page)).then((strokes) => {
      if (!strokes?.length || serverPageRef.current === page || mushafPageRef.current !== page) return;
      previewRef.current = { page, strokes };
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => renderRef.current());
    });
  }, [pageId]);
  /** The server's reply for `page` is in: the picture gives way, and is refreshed for next time. */
  const serverInkArrived = useCallback((page: number, others: DrawingLayer[] | undefined) => {
    serverPageRef.current = page;
    if (previewRef.current?.page === page) previewRef.current = null;
    const mine = allMyStrokesRef.current.filter((s) =>
      strokeSurface(s) === "canvas" && (s.mushafPage === undefined || s.mushafPage === page));
    const theirs = (others ?? otherLayersRef.current).flatMap((l) => l.strokes);
    writeInkCache(inkCacheKey(pageId, page), [...theirs, ...mine]);
  }, [pageId]);

  const readPage = useCallback((seen: InkSeen | null) => {
    const page = mushafPageRef.current;
    return readInk(pageId, seen, { surface: "canvas", mushafPage: page })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { myStrokes?: Stroke[]; otherLayers?: DrawingLayer[]; mine?: string; others?: string; unchanged?: boolean } | null) => ({ d, page }));
  }, [pageId]);
  const savedIdsRef   = useRef<Set<string>>(new Set());
  const loadedRef     = useRef(false);
  /* Which page's ink the refs below hold: bumped every time pageId changes
     (switching between My board and Shared changes it too). A save still in
     flight from the page before must not mark anything here as saved. */
  const genRef        = useRef(0);
  /* dirty: id -> edit number, for every stroke added or moved since the
     server last confirmed it. A save sends THESE, not the whole board.

     Sending the whole board is what made handwriting vanish for good. Every
     save carried every stroke on the page, so the request grew with the
     board -- and Vercel rejects any request over 4.5 MB before the route
     runs. The largest board reached 4.48 MB; from the next stroke on, every
     save failed, silently, and a refresh threw away everything since. The
     server already merges by id and keeps what it is not sent, so a save
     only ever needed the strokes that changed.

     The edit number lets a save that was in flight while the same stroke
     changed again leave it dirty: it is cleared only if the edit the server
     confirmed is still the latest one. */
  const dirtyRef      = useRef<Map<string, number>>(new Map());
  const editSeqRef    = useRef(0);
  function markDirty(ids: Iterable<string>) {
    for (const id of ids) dirtyRef.current.set(id, ++editSeqRef.current);
  }
  /* Deletions are tracked by count rather than by id: tombstones are re-sent
     with every save, so what matters is only whether the latest deletion has
     been confirmed yet. */
  const deleteSeqRef      = useRef(0);
  const savedDeleteSeqRef = useRef(0);

  /* ── Local outbox ─────────────────────────────────────────────────────
     Everything the server has not yet confirmed is also kept in this
     browser's storage, rewritten the moment it changes. Ink drawn in a tab
     that closes (or crashes, or goes offline) before its save lands is not
     lost: reopening the page shows it at once and sends it.

     Without this, the last strokes lived only in memory and in a keepalive
     request fired as the tab closed. A page reopened straight away read the
     server before that request had arrived, so the ink seemed to be gone and
     came back only after a reload or two. */
  const pageIdRef = useRef(pageId);
  useEffect(() => { pageIdRef.current = pageId; }, [pageId]);
  const writeOutbox = useCallback(() => {
    try {
      const key = inkOutboxKey(pageIdRef.current, "canvas");
      const strokes = allMyStrokesRef.current.filter((st) => dirtyRef.current.has(st.id));
      const deleted = deleteSeqRef.current !== savedDeleteSeqRef.current ? [...tombstonesRef.current] : [];
      if (!strokes.length && !deleted.length) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify({ at: Date.now(), strokes, deleted }));
    } catch { /* storage full or unavailable: the network save still runs */ }
  }, []);

  const onSaveStateRef = useRef(onSaveStateChange);
  useEffect(() => { onSaveStateRef.current = onSaveStateChange; }, [onSaveStateChange]);
  const saveStateRef = useRef<SaveState>("saved");
  const watchSaveStateRef = useRef<(s: SaveState) => void>(() => {});
  const setSaveState = useCallback((s: SaveState) => {
    if (saveStateRef.current === s) return;
    saveStateRef.current = s;
    onSaveStateRef.current?.(s);
    watchSaveStateRef.current(s);
  }, []);
  const hasUnsaved = useCallback(() =>
    dirtyRef.current.size > 0 || deleteSeqRef.current !== savedDeleteSeqRef.current, []);

  /* Saving has kept failing for a while: say so in words. The rail's cloud
     shows it too, but a student mid-lesson does not watch an icon, and ink
     that has not reached the server is not on their other devices yet. */
  const [stuck, setStuck] = useState(false);
  const stuckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watchSaveState = useCallback((s: SaveState) => {
    if (s === "failed") {
      stuckTimerRef.current ??= setTimeout(() => { stuckTimerRef.current = null; setStuck(true); }, 8000);
    } else if (s === "saved") {
      if (stuckTimerRef.current) { clearTimeout(stuckTimerRef.current); stuckTimerRef.current = null; }
      setStuck(false);
    }
  }, []);
  useEffect(() => { watchSaveStateRef.current = watchSaveState; }, [watchSaveState]);
  useEffect(() => () => { if (stuckTimerRef.current) clearTimeout(stuckTimerRef.current); }, []);

  /** Two-way reconcile of MY strokes against a fresh server read:
   *  add server strokes we don't have (drawn on another device), drop local
   *  strokes the server no longer has but once did (deleted on another
   *  device). Unsaved local strokes are always kept. */
  /**
   * Merge a server snapshot into local state.
   *
   * `issuedAt` is when the request that produced this snapshot went out. It
   * closes a stale-read race that made fresh ink vanish and come back:
   *
   *   1. a poll's GET is issued
   *   2. the debounced PUT lands and marks the new stroke saved
   *   3. the GET returns state from BEFORE that PUT, so the stroke is absent
   *   4. "saved, but the server does not list it" read as deleted elsewhere
   *      and the stroke was dropped — until the next poll brought it back
   *
   * A stroke confirmed saved AFTER the snapshot was requested simply cannot
   * be in it, so its absence proves nothing and must not delete anything.
   */
  const syncMyStrokes = useCallback((serverMine: Stroke[], issuedAt = 0, scopePage?: number) => {
    const canvasServer = serverMine.filter((s) => strokeSurface(s) === "canvas");
    /* Reads are of one Mushaf page (see readPage). A stroke on another page
       was not asked about, so its absence from the reply says nothing:
       only strokes on the page read (or on no page) can be "deleted elsewhere". */
    const outOfScope = (s: Stroke) =>
      scopePage !== undefined && s.mushafPage !== undefined && s.mushafPage !== scopePage;
    const serverIds    = new Set(canvasServer.map((s) => s.id));
    const now = Date.now();
    for (const id of serverIds) {
      savedIdsRef.current.add(id);
      if (!savedAtRef.current.has(id)) savedAtRef.current.set(id, now);
    }

    const have  = new Set(allMyStrokesRef.current.map((s) => s.id));
    const added = canvasServer.filter(
      (s) => !have.has(s.id) && !tombstonesRef.current.has(s.id),
    );
    const kept = allMyStrokesRef.current.filter(
      (s) =>
        outOfScope(s) ||
        serverIds.has(s.id) ||
        !savedIdsRef.current.has(s.id) ||
        (savedAtRef.current.get(s.id) ?? 0) >= issuedAt,
    );
    if (added.length === 0 && kept.length === allMyStrokesRef.current.length) return;

    allMyStrokesRef.current = [...kept, ...added];
    const filtered = filterForPage(allMyStrokesRef.current, mushafPageRef.current);
    myStrokesRef.current = filtered;
    setMyStrokes(filtered);
    notifyHistory();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onHistoryRef = useRef(onHistoryChange);
  useEffect(() => { onHistoryRef.current = onHistoryChange; }, [onHistoryChange]);

  // Report which anchors own strokes whenever committed strokes change
  // (creation-order preserved: my strokes first, then collaborators').
  const onAnchorsRef = useRef(onAnchorsChange);
  useEffect(() => { onAnchorsRef.current = onAnchorsChange; }, [onAnchorsChange]);
  const onCountsRef = useRef(onAnchorCounts);
  useEffect(() => { onCountsRef.current = onAnchorCounts; }, [onAnchorCounts]);
  useEffect(() => {
    if (!onAnchorsRef.current && !onCountsRef.current) return;
    const counts = new Map<string, number>();
    const add = (a?: string | null) => { if (a) counts.set(a, (counts.get(a) ?? 0) + 1); };
    for (const s of allMyStrokesRef.current) add(s.anchor);
    for (const layer of otherLayers) for (const s of layer.strokes) add(s.anchor);
    onAnchorsRef.current?.(new Set(counts.keys()));
    onCountsRef.current?.(counts);
  }, [myStrokes, otherLayers]);

  // Filter strokes for the current Mushaf page.
  // Strokes without mushafPage (legacy, pre-migration) pass through so they
  // remain visible until the migration tags them. Editor-surface strokes
  // belong to the Mode A ink overlay and never render here.
  function filterForPage(strokes: Stroke[], page: number): Stroke[] {
    return strokes.filter(s =>
      strokeSurface(s) === "canvas" &&
      (s.mushafPage === undefined || s.mushafPage === page) &&
      anchorVisible(s.anchor));
  }

  // Silently tag + re-save any strokes that lack mushafPage.
  // Called once on initial load.  Fire-and-forget — no UI feedback needed.
  function migrateLegacyStrokes(strokes: Stroke[], toPage: number): {
    migrated: Stroke[];
    changed: boolean;
  } {
    let changed = false;
    const migrated = strokes.map((s) => {
      if (s.mushafPage !== undefined) return s;
      changed = true;
      return { ...s, mushafPage: toPage };
    });
    return { migrated, changed };
  }

  // ── render — stable, reads only from refs ─────────────────────────────
  //
  // Fix #4 (pixelation): use canvas.offsetWidth/Height (always integer CSS
  // pixels) instead of getBoundingClientRect (can return fractions).  Never
  // set canvas.style.width/height from JS — the CSS width:100%;height:100%
  // handles display size.  After setting canvas.width the context transform
  // is reset; applyVP then scales by dpr so all drawing is in CSS-px space.

  const render = useCallback(() => {
    const canvas    = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    // Use integer CSS pixel dimensions to avoid sub-pixel rounding (fix #4)
    const dpr  = window.devicePixelRatio || 1;
    const cssW = canvas.offsetWidth  || container.offsetWidth;
    const cssH = canvas.offsetHeight || container.offsetHeight;
    if (!cssW || !cssH) return;

    const w = Math.round(cssW * dpr);
    const h = Math.round(cssH * dpr);

    // Resize canvas buffer only when dimensions change.
    // Setting .width/.height resets the context — applyVP re-applies transform.
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width  = w;
      canvas.height = h;
      // DO NOT set canvas.style.width/height — CSS width:100%;height:100% owns it
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Global quality settings (affect drawImage for highlight composite)
    ctx.imageSmoothingEnabled = true;
    (ctx as CanvasRenderingContext2D & { imageSmoothingQuality?: string }).imageSmoothingQuality = "high";

    const vp = viewportRef.current;

    // Apply DPR + viewport transform onto any context
    function applyVP(c: CanvasRenderingContext2D) {
      c.scale(dpr, dpr);
      c.translate(vp.x, vp.y);
      c.scale(vp.zoom, vp.zoom);
    }

    ctx.clearRect(0, 0, w, h);

    // ── Pass 1: other users' committed strokes (filtered to current page) ──
    // Rendered at EXACT stored opacity — no viewer-side dimming. A stroke
    // must look identical on every device and to every collaborator.
    ctx.save(); applyVP(ctx);
    const curPage = mushafPageRef.current;
    const preview = previewRef.current;
    if (preview && preview.page === curPage) {
      for (const s of preview.strokes) {
        if (strokeSurface(s) === "canvas" && anchorVisible(s.anchor)) paintStroke(ctx, s);
      }
    }
    for (const layer of otherLayersRef.current) {
      for (const s of layer.strokes) {
        if (strokeSurface(s) === "canvas" &&
            (s.mushafPage === undefined || s.mushafPage === curPage) &&
            anchorVisible(s.anchor)) {
          paintStroke(ctx, s);
        }
      }
    }
    // ── Pass 1b: remote peers' in-progress strokes (live, translucent) ───
    for (const seg of remoteActiveRef.current.values()) {
      const onThisPage  = seg.mushafPage === undefined || seg.mushafPage === curPage;
      const sameLayer   = (seg.anchor ?? null) === anchorRef.current;
      if (onThisPage && sameLayer && seg.points.length > 0) {
        drawSmooth(ctx, seg.points, seg.color, seg.width, 0.55, true);
      }
    }
    ctx.restore();

    // ── Pass 2: my non-highlight strokes + active non-highlight ───────────
    ctx.save(); applyVP(ctx);
    /* While a lasso selection is being carried, its strokes are painted in a
       translated pass instead of being rebuilt every frame at a new position.
       Their geometry is cached on the stroke object, so drawing them through
       a canvas transform costs nothing; regenerating the outline of a page of
       handwriting per pointer move would not be affordable. */
    const drag    = dragRef.current;
    const carried = selectedRef.current;
    const moving  = (st: Stroke) => drag !== null && carried.has(st.id);
    for (const s of myStrokesRef.current) {
      if (s.tool !== "highlight" && !moving(s)) paintStroke(ctx, s);
    }
    if (drag) {
      ctx.save();
      ctx.translate(drag.dx, drag.dy);
      for (const s of myStrokesRef.current) {
        if (s.tool !== "highlight" && carried.has(s.id)) paintStroke(ctx, s);
      }
      ctx.restore();
    }
    /* Erased ink on its way out. Alpha only — the geometry is untouched, so
       nothing appears to move or shrink oddly, and a stroke that is half
       faded still sits exactly where it was drawn. */
    if (fadingRef.current.length > 0) {
      const now = performance.now();
      for (const f of fadingRef.current) {
        const p = Math.min(1, (now - f.t0) / ERASE_FADE_MS);
        const a = 1 - p * p;                     // ease-out: quick, then gentle
        if (a <= 0) continue;
        ctx.globalAlpha = a * (f.stroke.tool === "highlight" ? TOOL_OPACITY.highlight : 1);
        paintStroke(ctx, f.stroke);
      }
      ctx.globalAlpha = 1;
    }

    if (
      isDrawingRef.current &&
      activeToolRef.current !== "highlight" &&
      activePtsRef.current.length > 0
    ) {
      const t = activeToolRef.current;
      if (t === "arrow") {
        drawArrow(ctx, activePtsRef.current, activeColorRef.current, activeWidthRef.current);
      } else {
        drawSmooth(ctx, activePtsRef.current, activeColorRef.current, activeWidthRef.current, TOOL_OPACITY[t], t === "pen");
      }
    }
    ctx.restore();

    // ── Pass 3: highlight composite ───────────────────────────────────────
    const hlStrokes  = myStrokesRef.current.filter(s => s.tool === "highlight" && !moving(s));
    const hlCarried  = drag ? myStrokesRef.current.filter(s => s.tool === "highlight" && carried.has(s.id)) : [];
    const activeIsHL = isDrawingRef.current && activeToolRef.current === "highlight" && activePtsRef.current.length > 0;

    if (hlStrokes.length > 0 || hlCarried.length > 0 || activeIsHL) {
      if (!hlCanvasRef.current) hlCanvasRef.current = document.createElement("canvas");
      const hl = hlCanvasRef.current;
      if (hl.width !== w || hl.height !== h) { hl.width = w; hl.height = h; }
      const hCtx = hl.getContext("2d");
      if (hCtx) {
        hCtx.clearRect(0, 0, w, h);
        hCtx.save(); applyVP(hCtx);
        for (const s of hlStrokes) {
          const pts = normPts(s.points as unknown[]);
          drawSmooth(hCtx, pts, s.color, s.width, 1);
        }
        if (hlCarried.length > 0 && drag) {
          hCtx.save();
          hCtx.translate(drag.dx, drag.dy);
          for (const s of hlCarried) {
            drawSmooth(hCtx, normPts(s.points as unknown[]), s.color, s.width, 1);
          }
          hCtx.restore();
        }
        if (activeIsHL) {
          drawSmooth(hCtx, activePtsRef.current, activeColorRef.current, activeWidthRef.current, 1);
        }
        hCtx.restore();
        ctx.globalAlpha = TOOL_OPACITY.highlight;
        ctx.drawImage(hl, 0, 0);
        ctx.globalAlpha = 1;
      }
    }

    // ── Pass 4: lasso chrome ──────────────────────────────────────────
    // The loop being drawn, and the box around what it caught. Painted in
    // world space so it tracks the ink exactly, with every width and dash
    // divided by the zoom so it stays one weight on screen at any
    // magnification.
    const selBox = selectionBox();
    const loop   = lassoPtsRef.current;
    if (loop.length > 1 || selBox) {
      ctx.save(); applyVP(ctx);
      const z    = vp.zoom || 1;
      const tint = selectionTint();
      ctx.lineJoin = "round";
      ctx.lineCap  = "round";

      if (loop.length > 1) {
        ctx.beginPath();
        ctx.moveTo(loop[0][0], loop[0][1]);
        for (let i = 1; i < loop.length; i++) ctx.lineTo(loop[i][0], loop[i][1]);
        ctx.closePath();
        /* Alpha rather than a translucent colour: the accent is a CSS token
           in whatever colour space the theme uses, and opacity applied here
           works whatever that turns out to be. */
        ctx.globalAlpha = 0.10;
        ctx.fillStyle   = tint;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.setLineDash([7 / z, 5 / z]);
        ctx.lineWidth   = 1.5 / z;
        ctx.strokeStyle = tint;
        ctx.stroke();
      }

      if (selBox) {
        const w = selBox.x1 - selBox.x0;
        const h = selBox.y1 - selBox.y0;
        ctx.setLineDash([6 / z, 4 / z]);
        ctx.lineWidth   = 1.5 / z;
        ctx.strokeStyle = tint;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(selBox.x0, selBox.y0, w, h, Math.min(8 / z, w / 2, h / 2));
        } else {
          ctx.rect(selBox.x0, selBox.y0, w, h);
        }
        ctx.stroke();
      }

      ctx.setLineDash([]);
      ctx.restore();
    }
  }, []); // empty deps — reads only from refs, never stale

  useEffect(() => { renderRef.current = render; }, [render]);

  // scheduleRender: deduplicates; at most one paint per animation frame
  const scheduleRender = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(render);
  }, [render]);

  /* Drives repaints while any erased stroke is still fading, then stops. Runs
     only for the length of a fade, so an idle canvas costs nothing. */
  const fadeRafRef = useRef<number>(0);
  const startFadeLoop = useCallback(() => {
    if (fadeRafRef.current) return;             // already running
    const tick = () => {
      const now = performance.now();
      fadingRef.current = fadingRef.current.filter(f => now - f.t0 < ERASE_FADE_MS);
      render();
      if (fadingRef.current.length > 0) {
        fadeRafRef.current = requestAnimationFrame(tick);
      } else {
        fadeRafRef.current = 0;
        render();                               // final clean frame
      }
    };
    fadeRafRef.current = requestAnimationFrame(tick);
  }, [render]);
  useEffect(() => () => { if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current); }, []);

  // Re-render when committed strokes, viewport, mushafPage, or other layers change
  useEffect(() => { scheduleRender(); }, [viewport, myStrokes, otherLayers, mushafPage, scheduleRender]);

  // ResizeObserver — re-render on container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(scheduleRender);
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(rafRef.current); };
  }, [scheduleRender]);

  // ── Data loading ───────────────────────────────────────────────────────

  useEffect(() => {
    let alive   = true;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    loadedRef.current = false;
    genRef.current++;
    inFlightRef.current  = null;
    saveAgainRef.current = false;

    // Fresh page context — a previous pageId's strokes/tombstones must never
    // merge into (or delete from) this page's set.
    allMyStrokesRef.current = [];
    myStrokesRef.current    = [];
    undoRef.current         = [];
    redoRef.current         = [];
    tombstonesRef.current   = new Set();
    savedIdsRef.current     = new Set();
    savedAtRef.current      = new Map();
    dirtyRef.current        = new Map();
    deleteSeqRef.current    = 0;
    savedDeleteSeqRef.current = 0;
    setSaveState("saved");
    setMyStrokes([]);
    // Everyone else's too: the shared board's ink must not stay up on a
    // member's own board (and mark its words) until the server answers.
    otherLayersRef.current = [];
    setOtherLayers([]);

    // Unsaved ink left by an earlier visit (a tab closed before its save
    // landed): show it now, before the server answers, and send it again.
    const outbox = readInkOutbox<Stroke>(pageId, "canvas");
    if (outbox) {
      for (const id of outbox.deleted) tombstonesRef.current.add(id);
      if (outbox.deleted.length) deleteSeqRef.current++;
      allMyStrokesRef.current = outbox.strokes.filter((st) => !tombstonesRef.current.has(st.id));
      markDirty(allMyStrokesRef.current.map((st) => st.id));
      const shown = filterForPage(allMyStrokesRef.current, mushafPageRef.current);
      myStrokesRef.current = shown;
      setMyStrokes(shown);
      setSaveState("unsaved");
    }

    inkSeenRef.current = { mine: null, others: null };
    previewRef.current = null;
    serverPageRef.current = null;
    showCachedInk(mushafPageRef.current);
    function load() {
      readPage(null)
        .then(({ d, page }) => {
          if (!d) throw new Error("ink read failed");
          if (!alive) return;
          loadedRef.current = true;
          // Versions describe what was sent; a reply for a page since left is not what is open now.
          if (page === mushafPageRef.current) noteInkVersions(inkSeenRef.current, d);

          if (d.myStrokes) {
            const curPage = mushafPageRef.current;

            // Editor-surface strokes belong to the Mode A overlay — this
            // component only owns canvas-surface strokes.
            const mine = d.myStrokes.filter((s) => strokeSurface(s) === "canvas");

            // ── Legacy migration (one-time, silent) ────────────────────────
            // Strokes saved before the mushafPage scoping fix have no
            // mushafPage field.  Tag them to whichever Mushaf page is open
            // now (always the first page of the surah on a fresh load).
            const { migrated, changed } = migrateLegacyStrokes(mine, curPage);

            for (const s of migrated) savedIdsRef.current.add(s.id);

            // MERGE with anything drawn before the load finished — replacing
            // would silently discard those strokes from local state.
            const serverIds = new Set(migrated.map((s) => s.id));
            const localOnly = allMyStrokesRef.current.filter((s) => !serverIds.has(s.id));
            /* A stroke still waiting to be saved keeps its local copy: the
               server's may be from before it was moved. */
            const pendingCopy = new Map(
              allMyStrokesRef.current.filter((s) => dirtyRef.current.has(s.id)).map((s) => [s.id, s]),
            );
            allMyStrokesRef.current = [
              ...migrated.filter((s) => !tombstonesRef.current.has(s.id)).map((s) => pendingCopy.get(s.id) ?? s),
              ...localOnly,
            ];
            const filtered = filterForPage(allMyStrokesRef.current, curPage);
            setMyStrokes(filtered);
            myStrokesRef.current = filtered;
            notifyHistory();

            if (changed) {
              // Fire-and-forget — server merges by id, so sending only the
              // re-tagged strokes updates those and touches nothing else.
              const retagged = migrated.filter((s, i) => s !== mine[i]);
              saveInk(pageId, JSON.stringify({ strokes: retagged, surface: "canvas" })).catch(() => {});
            }
          }

          if (d.otherLayers && page === mushafPageRef.current) setOtherLayers(d.otherLayers);
          if (page === mushafPageRef.current) serverInkArrived(page, d.otherLayers);
          // Anything restored from the outbox goes to the server now.
          if (dirtyRef.current.size || deleteSeqRef.current !== savedDeleteSeqRef.current) scheduleSave();
        })
        .catch(() => {
          // A failed initial load must NOT be silent — without the server
          // copy in memory, later behaviour degrades. Retry with backoff.
          if (!alive) return;
          /* Never give up: a load that stopped after six tries left this
             person's own ink unloaded until the page was reopened. Short
             waits, because someone is looking at an empty page. */
          attempt++;
          retryTimer = setTimeout(load, Math.min(8000, 1000 * 2 ** attempt));
        });
    }
    load();

    /* Leaving this page's ink, for another page, the other board, Notes, or
       anywhere else in the app. The save waiting on its debounce used to be
       cancelled here and never sent: the stroke stayed only in this
       browser's outbox, so on every other device it was missing. Whatever is
       unconfirmed now goes at once, and stays in the outbox until the server
       says it has it. */
    return () => {
      alive = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (saveTimerRef.current)  { clearTimeout(saveTimerRef.current);  saveTimerRef.current  = null; }
      if (retryTimerRef.current) { clearTimeout(retryTimerRef.current); retryTimerRef.current = null; }
      const strokes = allMyStrokesRef.current.filter((st) => dirtyRef.current.has(st.id));
      const unsavedDeletes = deleteSeqRef.current !== savedDeleteSeqRef.current;
      if (!strokes.length && !unsavedDeletes) return;
      const deletedIds = [...tombstonesRef.current];
      const at = writeInkOutbox(pageId, "canvas", strokes, unsavedDeletes ? deletedIds : []);
      saveInk(pageId, JSON.stringify({ strokes, surface: "canvas", deletedIds }), true)
        .then((r) => { if (r.ok) clearInkOutboxIf(pageId, "canvas", at); })
        .catch(() => { /* kept in the outbox: sent the next time this page opens */ });
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId]);

  // Re-filter when the mushaf page OR the active annotation layer changes
   
  useEffect(() => {
    const filtered = filterForPage(allMyStrokesRef.current, mushafPage);
    setMyStrokes(filtered);
    myStrokesRef.current = filtered;
    notifyHistory();
  }, [mushafPage, activeAnchor]);

  /* Turning the Mushaf page loads that page's ink at once (reads are per
     page, see readPage): what was already here shows straight away, and the
     server's copy is merged in when it arrives. The first page is the
     initial load's. */
  const shownPageRef = useRef<number | null>(null);
  useEffect(() => {
    if (shownPageRef.current === null || shownPageRef.current === mushafPage) { shownPageRef.current = mushafPage; return; }
    shownPageRef.current = mushafPage;
    let live = true;
    const issuedAt = Date.now();
    showCachedInk(mushafPage);
    readPage(null)
      .then(({ d, page }) => {
        if (!live || !d || page !== mushafPageRef.current) return;
        noteInkVersions(inkSeenRef.current, d);
        if (d.otherLayers) setOtherLayers(d.otherLayers);
        if (d.myStrokes) syncMyStrokes(d.myStrokes, issuedAt, page);
        serverInkArrived(page, d.otherLayers);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [mushafPage, readPage, syncMyStrokes, showCachedInk, serverInkArrived]);

  // ── Reconciliation poll (slow) ────────────────────────────────────────
  // Live additions arrive via the socket, but erasures / undo / clear by
  // peers are only persisted to the DB — this poll picks those up and also
  // heals any missed socket messages. It reconciles MY strokes too, so the
  // same account on a second device converges instead of diverging.
  useEffect(() => {
    if (!pageId) return;
    /* Clearing the interval does not cancel a request already in flight. This
       component is reused across pages rather than remounted, so a reply for
       the page just left would apply ITS strokes to the page now open — one
       page's ink appearing on another, which then saves. The flag drops any
       reply that arrives after the page changed. */
    let live = true;
    const id = setInterval(() => {
      if (!shouldPoll()) return;   // hidden, or nobody at the page (lib/idle)
      const issuedAt = Date.now();   // anything saved after this cannot be in the reply
      readPage(inkSeenRef.current)
        .then(({ d, page }) => {
          if (!live || !d || page !== mushafPageRef.current) return;
          noteInkVersions(inkSeenRef.current, d);
          if (d.otherLayers) setOtherLayers(d.otherLayers);
          if (d.myStrokes && loadedRef.current) syncMyStrokes(d.myStrokes, issuedAt, page);
          if (loadedRef.current && (d.otherLayers || d.myStrokes)) serverInkArrived(page, d.otherLayers);
        })
        .catch(() => {});
    }, 15000);
    return () => { live = false; clearInterval(id); };
  }, [pageId, readPage, syncMyStrokes, serverInkArrived]);

  // ── Real-time remote strokes via PartyKit socket ──────────────────────
  // • stroke-segment: peer is actively drawing — update remoteActiveRef
  // • stroke-complete: peer finished a stroke — add to otherLayers, clear active
  // Falls back gracefully when no socket is provided (solo / offline).
  useEffect(() => {
    if (!roomSocket) return;

    function onMessage(evt: MessageEvent) {
      if (typeof evt.data !== "string") return;
      let msg: {
        type: string; connectionId?: string; points?: Pt[]; stroke?: Stroke;
        authorId?: string; authorName?: string;
        mushafPage?: number; color?: string; width?: number; anchor?: string;
      } = { type: "" };
      try { msg = JSON.parse(evt.data); } catch { return; }

      if (msg.type === "stroke-segment" && msg.connectionId && msg.points) {
        // Senders stream DELTAS (append: true) — concat onto the in-progress
        // stroke. A full-array message (first packet, or a legacy client)
        // replaces it.
        const prev = remoteActiveRef.current.get(msg.connectionId);
        const points = (msg as { append?: boolean }).append && prev
          ? [...prev.points, ...msg.points]
          : msg.points;
        remoteActiveRef.current.set(msg.connectionId, {
          points,
          mushafPage: msg.mushafPage,
          color:      msg.color ?? "#3b82f6",
          width:      msg.width ?? 3,
          anchor:     msg.anchor,
        });
        scheduleRender();
        return;
      }

      if (msg.type === "stroke-complete" && msg.connectionId && msg.stroke) {
        remoteActiveRef.current.delete(msg.connectionId);
        setOtherLayers((prev) => {
          const connId     = msg.connectionId!;
          const authorId   = msg.authorId   ?? connId;
          const authorName = msg.authorName ?? "Peer";
          const existing = prev.find((l) => l.authorId === authorId);
          if (existing) {
            return prev.map((l) =>
              l.authorId === authorId
                ? {
                    ...l,
                    /* Replace by id, not append. A stroke id can arrive more
                       than once — a peer moving ink with the lasso resends
                       every stroke it carried — and appending left the copy
                       at the old position sitting underneath the new one. */
                    strokes: l.strokes.some((x) => x.id === msg.stroke!.id)
                      ? l.strokes.map((x) => (x.id === msg.stroke!.id ? msg.stroke! : x))
                      : [...l.strokes, msg.stroke!],
                  }
                : l
            );
          }
          return [...prev, { authorId, authorName, strokes: [msg.stroke!] }];
        });
        return;
      }

      if (msg.type === "presence-leave" && msg.connectionId) {
        remoteActiveRef.current.delete(msg.connectionId);
        scheduleRender();
      }
    }

    roomSocket.addEventListener("message", onMessage);
    return () => roomSocket.removeEventListener("message", onMessage);
  }, [roomSocket, scheduleRender]);

  // On socket RECONNECT, pull persisted drawings immediately so strokes a peer
  // made while we were briefly disconnected show up without a manual refresh
  // (the slow poll would eventually catch them; this makes it instant).
  useEffect(() => {
    if (!roomSocket) return;
    let first = true;
    let live = true;   // same cross-page guard as the poll and the refocus
    const onOpen = () => {
      if (first) { first = false; return; } // skip the initial connect
      readPage(inkSeenRef.current)
        .then(({ d, page }) => {
          if (!live || !d || page !== mushafPageRef.current) return;
          noteInkVersions(inkSeenRef.current, d);
          if (d.otherLayers) setOtherLayers(d.otherLayers);
          if (d.myStrokes && loadedRef.current) syncMyStrokes(d.myStrokes, 0, page);
        })
        .catch(() => {});
    };
    roomSocket.addEventListener("open", onOpen);
    return () => { live = false; roomSocket.removeEventListener("open", onOpen); };
  }, [roomSocket, readPage, syncMyStrokes]);

  // ── Debounced save ─────────────────────────────────────────────────────
  // A save sends only the strokes edited since the server last confirmed
  // them (see dirtyRef), plus the user's deletions. A failed save leaves its
  // strokes dirty, so they go with the next one instead of being lost;
  // retries back off, and a keepalive flush runs when the tab is
  // hidden/closed (mosque Wi-Fi reality).

  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    // surface:"canvas" → the server merges by id within this surface,
    // preserving editor-surface strokes AND every canvas stroke this save
    // does not mention. deletedIds carries the user's explicit deletions.
    const sent = new Map<string, number>();
    const strokes: Stroke[] = [];
    for (const s of allMyStrokesRef.current) {
      const v = dirtyRef.current.get(s.id);
      if (v !== undefined) { strokes.push(s); sent.set(s.id, v); }
    }
    const deletedIds = [...tombstonesRef.current];
    const delSeq     = deleteSeqRef.current;
    if (!strokes.length && !deletedIds.length) {
      setSaveState("saved");
      writeOutbox();
      return Promise.resolve(null);
    }

    setSaveState("saving");
    const gen  = genRef.current;
    const body = JSON.stringify({ strokes, surface: "canvas", deletedIds, base: inkSeenRef.current.mine });
    return saveInk(pageId, body, keepalive).then((r) => {
      // A rejected save (413, 500, an expired session) is a FAILURE: throw so
      // the caller retries. It used to be counted as done.
      if (!r.ok) throw new Error("save failed: " + r.status);
      // The page was left meanwhile: these refs now hold another page's ink.
      if (gen !== genRef.current) return r;
      // Up to date with our own row again, without reading it back (see the route).
      r.clone().json().then((j: { mine?: string }) => noteInkVersions(inkSeenRef.current, j)).catch(() => {});
      const t = Date.now();
      for (const [id, v] of sent) {
        if (dirtyRef.current.get(id) === v) dirtyRef.current.delete(id);
        savedIdsRef.current.add(id);
        savedAtRef.current.set(id, t);
      }
      savedDeleteSeqRef.current = Math.max(savedDeleteSeqRef.current, delSeq);
      writeOutbox();
      // Edits made while this was in flight are still waiting on their own save.
      setSaveState(hasUnsaved() ? "unsaved" : "saved");
      return r;
    }).catch((err) => {
      // .catch, not then's second argument: a refused save throws INSIDE the
      // handler above, which a sibling rejection handler would never see.
      if (gen === genRef.current) setSaveState("failed");
      throw err;
    });
  }, [pageId, setSaveState, hasUnsaved, writeOutbox]);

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
    setSaveState("unsaved");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (retryTimerRef.current) { clearTimeout(retryTimerRef.current); retryTimerRef.current = null; }
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      /* Back off 3s, 6s, 12s, 24s, 48s, then once a minute for as long as
         anything is unsaved. Retries used to stop after the fifth, and ink
         drawn last then waited for another stroke that might never come.
         Coming back online, or back to the tab, tries again at once. */
      const gen = genRef.current;
      const attempt = (n: number) => {
        putStrokes().catch(() => {
          if (gen !== genRef.current) return;   // that page was left; its outbox has the ink
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            if (gen === genRef.current && hasUnsaved()) attempt(n + 1);
          }, Math.min(60_000, 3000 * 2 ** n));
        });
      };
      attempt(0);
    }, SAVE_DEBOUNCE);
  }, [putStrokes, setSaveState, writeOutbox, hasUnsaved]);
  useEffect(() => { scheduleSaveRef.current = scheduleSave; }, [scheduleSave]);

  // Flush pending saves before the tab suspends; refresh peers on refocus.
  useEffect(() => {
    /* Same guard as the poll: removing the listener cannot recall a refresh
       already in flight, and this one fires on refocus — precisely when a
       reader is likely to come back and immediately move to another page. */
    let live = true;
    function flushPending() {
      // Flush whenever anything is unsaved -- including strokes whose save
      // failed and are waiting on a retry, not only a pending debounce.
      if (!saveTimerRef.current && !hasUnsaved()) return;
      if (saveTimerRef.current) { clearTimeout(saveTimerRef.current); saveTimerRef.current = null; }
      if (retryTimerRef.current) { clearTimeout(retryTimerRef.current); retryTimerRef.current = null; }
      putStrokes(true).catch(() => {});
    }
    /* Back online, or back to the tab: anything unsaved goes now rather
       than at the next retry, up to a minute away. */
    function retryNow() {
      if (hasUnsaved() && loadedRef.current) scheduleSaveRef.current();
    }
    /* Closing the tab while the server keeps refusing: the browser's own
       "Leave site?" question. The ink is kept on this device either way,
       but the person should know it has not reached their other devices. */
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (saveStateRef.current !== "failed" || !hasUnsaved()) return;
      e.preventDefault();
      e.returnValue = "";
    }
    function onVisibility() {
      if (document.visibilityState === "hidden") {
        flushPending();
      } else {
        retryNow();
        // Back from suspension — don't wait up to 15 s for the poll.
        readPage(inkSeenRef.current)
          .then(({ d, page }) => {
            if (!live || !d || page !== mushafPageRef.current) return;
            noteInkVersions(inkSeenRef.current, d);
            if (d.otherLayers) setOtherLayers(d.otherLayers);
            if (d.myStrokes && loadedRef.current) syncMyStrokes(d.myStrokes, 0, page);
          })
          .catch(() => {});
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flushPending);
    window.addEventListener("online", retryNow);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flushPending);
      window.removeEventListener("online", retryNow);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [pageId, putStrokes, readPage, syncMyStrokes, hasUnsaved]);

  useEffect(() => () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    cancelAnimationFrame(rafRef.current);
  }, []);

  // ── iOS / browser interference suppression (fix #6) ────────────────────

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const prevent = (e: Event) => e.preventDefault();
    el.addEventListener("contextmenu", prevent);
    el.addEventListener("selectstart", prevent);
    el.addEventListener("copy",        prevent);

    // Prevent finger touches from generating pointer events (which could
    // accidentally trigger draw). Stylus touches are cancelled separately, on
    // the board itself, in the pen's native handlers (stylusTouch): cancelling
    // a touch does not stop the pen's pointer events.
    const preventFingerTouch = (e: TouchEvent) => {
      // A pen is in contact: kill its Android compat-touches (no touchType
      // there) so the browser can't claim the stylus for panning.
      if (el.parentElement?.dataset.penActive === "1") { e.preventDefault(); return; }
      // If the current tool is "hand", let ModeBPage's touch handler manage panning
      // without interference.  We only block touch→pointer promotion for drawing tools.
      if (toolRef.current === "hand") return;
      /* The lasso reads the finger through pointer events, so the touch is not
         spurious here and must not be cancelled out from under it. */
      if (toolRef.current === "lasso") return;
      let hasFinger = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i] as Touch & { touchType?: string };
        if (t.touchType !== "stylus") { hasFinger = true; break; }
      }
      if (hasFinger) e.preventDefault();
    };
    el.addEventListener("touchstart", preventFingerTouch, { passive: false });
    return () => {
      el.removeEventListener("contextmenu",  prevent);
      el.removeEventListener("selectstart",  prevent);
      el.removeEventListener("copy",         prevent);
      el.removeEventListener("touchstart",   preventFingerTouch);
    };
  }, []);

  // ── Imperative handle ──────────────────────────────────────────────────

  function notifyHistory() {
    onHistoryRef.current?.(undoRef.current.length > 0, redoRef.current.length > 0);
  }

  // ── Edits ─────────────────────────────────────────────────────────────
  // Every change to committed ink goes through one of these three, so
  // undo/redo, saving, tombstones and the visible list stay in step. They do
  // NOT record history themselves — the caller decides whether an edit is
  // undoable, because applying an undo must not itself be undoable.

  function pushOp(op: Op) {
    undoRef.current = [...undoRef.current, op];
    redoRef.current = [];
  }

  function applyAdd(strokes: Stroke[]) {
    if (!strokes.length) return;
    for (const st of strokes) tombstonesRef.current.delete(st.id);
    const have  = new Set(allMyStrokesRef.current.map((s) => s.id));
    const fresh = strokes.filter((s) => !have.has(s.id));
    if (!fresh.length) return;
    allMyStrokesRef.current = [...allMyStrokesRef.current, ...fresh];
    markDirty(fresh.map((s) => s.id));
    const visible = filterForPage(fresh, mushafPageRef.current);
    if (visible.length) {
      const next = [...myStrokesRef.current, ...visible];
      myStrokesRef.current = next;
      setMyStrokes(next);
    }
    scheduleSave(); notifyHistory();
  }

  function applyRemove(ids: Set<string>) {
    if (!ids.size) return;
    for (const id of ids) { tombstonesRef.current.add(id); dirtyRef.current.delete(id); }
    deleteSeqRef.current++;
    allMyStrokesRef.current = allMyStrokesRef.current.filter((s) => !ids.has(s.id));
    const next = myStrokesRef.current.filter((s) => !ids.has(s.id));
    myStrokesRef.current = next;
    setMyStrokes(next);
    scheduleSave(); notifyHistory();
  }

  /** Shift strokes by (dx, dy) and return the moved copies, for broadcast. */
  function applyMove(ids: Set<string>, dx: number, dy: number): Stroke[] {
    if (!ids.size || (dx === 0 && dy === 0)) return [];
    const moved: Stroke[] = [];
    const shift = (s: Stroke): Stroke => {
      if (!ids.has(s.id)) return s;
      /* A NEW object, never a mutation: the built-path cache is keyed on
         stroke identity, so ink moved in place would keep repainting from
         the geometry it had at its old position. */
      const m = { ...s, points: translatePoints(normPts(s.points as unknown[]), dx, dy) };
      moved.push(m);
      return m;
    };
    allMyStrokesRef.current = allMyStrokesRef.current.map(shift);
    /* The visible list must hold the SAME objects, not second copies made by
       a second pass — two objects for one stroke means two cache entries and
       the outline maths runs twice per frame for every moved stroke. */
    const byId = new Map(moved.map((m) => [m.id, m]));
    const next = myStrokesRef.current.map((s) => byId.get(s.id) ?? s);
    myStrokesRef.current = next;
    setMyStrokes(next);
    markDirty(byId.keys());
    scheduleSave(); notifyHistory();
    return moved;
  }

  /** Tell peers about finished strokes. Reads the socket from its ref so a
   *  reconnect between mount and here cannot send on a dead one. */
  function broadcast(strokes: Stroke[]) {
    const sock = roomSocketRef.current;
    if (!sock || sock.readyState !== WebSocket.OPEN) return;
    for (const st of strokes) {
      sock.send(JSON.stringify({ type: "stroke-complete", stroke: st }));
    }
  }

  // ── Lasso ────────────────────────────────────────────────────────────
  //
  // Draw a loop around some ink and carry it somewhere else. Only ever YOUR
  // own ink, on this page, in the layer you are looking at — myStrokesRef
  // is already scoped that way, and the lasso never looks outside it, so a
  // collaborator's work cannot be picked up and moved out from under them.

  /** Air between the ink and its selection box, in world px. */
  const SELECT_PAD = 10;

  function clearSelection() {
    if (!selectedRef.current.size && !isLassoingRef.current && !dragRef.current) return;
    selectedRef.current   = new Set();
    lassoPtsRef.current   = [];
    isLassoingRef.current = false;
    dragRef.current       = null;
    scheduleRender();
  }

  /** The box around the selection, padded, with any live drag applied. */
  function selectionBox(): { x0: number; y0: number; x1: number; y1: number } | null {
    const ids = selectedRef.current;
    if (!ids.size) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const st of myStrokesRef.current) {
      if (!ids.has(st.id)) continue;
      const b = pointsBounds(normPts(st.points as unknown[]));
      if (!b) continue;
      /* Points are the centreline; the ink is painted either side of it. */
      const r = st.width;
      x0 = Math.min(x0, b.x0 - r); y0 = Math.min(y0, b.y0 - r);
      x1 = Math.max(x1, b.x1 + r); y1 = Math.max(y1, b.y1 + r);
    }
    if (!Number.isFinite(x0)) return null;
    const d  = dragRef.current;
    const dx = d ? d.dx : 0, dy = d ? d.dy : 0;
    return {
      x0: x0 + dx - SELECT_PAD, y0: y0 + dy - SELECT_PAD,
      x1: x1 + dx + SELECT_PAD, y1: y1 + dy + SELECT_PAD,
    };
  }

  function inSelection(wx: number, wy: number): boolean {
    const b = selectionBox();
    return !!b && wx >= b.x0 && wx <= b.x1 && wy >= b.y0 && wy <= b.y1;
  }

  /** Pointer down with the lasso armed: either pick up what is already
   *  selected, or start drawing a new loop. */
  function lassoDown(wx: number, wy: number) {
    if (inSelection(wx, wy)) {
      dragRef.current = { x0: wx, y0: wy, dx: 0, dy: 0 };
      return;
    }
    selectedRef.current   = new Set();
    isLassoingRef.current = true;
    lassoPtsRef.current   = [[wx, wy, 0.5]];
    scheduleRender();
  }

  function lassoMove(wx: number, wy: number) {
    const d = dragRef.current;
    if (d) { d.dx = wx - d.x0; d.dy = wy - d.y0; scheduleRender(); return; }
    if (!isLassoingRef.current) return;
    const pts  = lassoPtsRef.current;
    const last = pts[pts.length - 1];
    /* A loop does not need stylus resolution, and it is not ink — every
       vertex it keeps costs one crossing test per stroke point when it
       closes. Two SCREEN px, so the spacing is the same however far in you
       are zoomed. */
    if (!last || Math.hypot(wx - last[0], wy - last[1]) > 2 / viewportRef.current.zoom) {
      pts.push([wx, wy, 0.5]);
      scheduleRender();
    }
  }

  function lassoUp() {
    const d = dragRef.current;
    if (d) {
      dragRef.current = null;
      const ids = selectedRef.current;
      if (ids.size && (d.dx !== 0 || d.dy !== 0)) {
        pushOp({ kind: "move", ids: [...ids], dx: d.dx, dy: d.dy });
        broadcast(applyMove(ids, d.dx, d.dy));
      }
      scheduleRender();
      return;
    }
    if (!isLassoingRef.current) return;
    isLassoingRef.current = false;
    const poly = lassoPtsRef.current;
    lassoPtsRef.current = [];
    const taken = new Set<string>();
    if (poly.length >= 3) {
      for (const st of myStrokesRef.current) {
        if (lassoTakes(poly, normPts(st.points as unknown[]))) taken.add(st.id);
      }
    }
    selectedRef.current = taken;
    scheduleRender();
  }

  function deleteSelection() {
    const ids = selectedRef.current;
    if (!ids.size) return;
    const going = myStrokesRef.current.filter((st) => ids.has(st.id));
    const now = performance.now();
    for (const st of going) fadingRef.current.push({ stroke: st, t0: now });
    startFadeLoop();
    pushOp({ kind: "remove", strokes: going });
    applyRemove(new Set(ids));
    clearSelection();
  }

  /* The selection chrome borrows the workspace accent, so it belongs to the
     app instead of being a generic blue, and follows the reader's own accent
     and theme. Validated before use: a browser that cannot parse the token
     IGNORES the assignment rather than throwing, which would leave the
     chrome painted in whatever colour was set last. Cached on the raw string
     so the probe runs again only when the accent actually changes. */
  const tintRef = useRef<{ raw: string; use: string } | null>(null);
  function selectionTint(): string {
    const el  = containerRef.current ?? document.documentElement;
    const raw = getComputedStyle(el).getPropertyValue("--accent").trim();
    if (tintRef.current && tintRef.current.raw === raw) return tintRef.current.use;
    let use = "#3b82f6";
    if (raw) {
      const probe = document.createElement("canvas").getContext("2d");
      if (probe) {
        probe.strokeStyle = "#000000";
        probe.strokeStyle = raw;
        if (probe.strokeStyle !== "#000000") use = raw;
      }
    }
    tintRef.current = { raw, use };
    return use;
  }

  /* Escape drops the selection, Delete/Backspace removes it. Both are guarded
     on there being a selection at all, so neither key is taken from anything
     else on the page while the lasso is idle. */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!selectedRef.current.size) return;
      if (isTypingTarget(e)) return;
      if (e.key === "Escape") { clearSelection(); return; }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelection();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Changing tool, page or annotation layer ends the selection. Ink you can
     no longer see must not still be carried by a drag. */
  useEffect(() => { clearSelection(); },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [tool, mushafPage, activeAnchor]);

  useImperativeHandle(ref, () => ({
    /* Undo walks the op stack, not the stroke array. The old version popped
       whichever stroke happened to be last, so it also deleted ink drawn in
       an earlier session — nothing distinguishes that from ink drawn a second
       ago — and it could never put back anything the eraser took. */
    undo() {
      const stack = undoRef.current;
      if (!stack.length) return;
      const op = stack[stack.length - 1];
      undoRef.current = stack.slice(0, -1);
      if      (op.kind === "add")    applyRemove(new Set(op.strokes.map((s) => s.id)));
      else if (op.kind === "remove") { applyAdd(op.strokes); broadcast(op.strokes); }
      else                           broadcast(applyMove(new Set(op.ids), -op.dx, -op.dy));
      redoRef.current = [...redoRef.current, op];
      clearSelection();
      notifyHistory(); scheduleRender();
    },
    redo() {
      const stack = redoRef.current;
      if (!stack.length) return;
      const op = stack[stack.length - 1];
      redoRef.current = stack.slice(0, -1);
      if      (op.kind === "add")    { applyAdd(op.strokes); broadcast(op.strokes); }
      else if (op.kind === "remove") applyRemove(new Set(op.strokes.map((s) => s.id)));
      else                           broadcast(applyMove(new Set(op.ids), op.dx, op.dy));
      undoRef.current = [...undoRef.current, op];
      clearSelection();
      notifyHistory(); scheduleRender();
    },
    clear() {
      // Clear ONLY the strokes currently visible (this page + active layer),
      // by id — clearing the main Mushaf must never touch strokes hidden in
      // word/ayah annotation layers on the same page.
      const visible = myStrokesRef.current;
      if (!visible.length) return;
      pushOp({ kind: "remove", strokes: visible });
      applyRemove(new Set(visible.map((s) => s.id)));
      clearSelection();
      scheduleRender();
    },
    /* Exactly what finishing a stroke does, minus the drawing: same refs in
       the same order, one save, one broadcast each. Going through this path
       rather than writing the arrays directly is what keeps generated ink
       undoable, erasable and visible to the people you are drawing with —
       and it inherits the rule the ref is the source of truth, which is what
       stopped strokes vanishing during fast writing. */
    addStrokes(incoming: InkStroke[]) {
      const add = incoming.filter((st) => st.points.length > 1);
      if (!add.length) return;
      /* Only the ones belonging to the page on screen join the visible set;
         the rest still persist, exactly as a stroke drawn on another Mushaf
         page would — applyAdd does that filtering. */
      pushOp({ kind: "add", strokes: add });
      applyAdd(add);
      broadcast(add);
      scheduleRender();
    },
    /* The save button. Skips the debounce and any backoff in progress, and
       reports the outcome rather than retrying quietly: a person who pressed
       Save wants to know, and pressing it again IS the retry. */
    async saveNow() {
      if (saveTimerRef.current)  { clearTimeout(saveTimerRef.current);  saveTimerRef.current  = null; }
      if (retryTimerRef.current) { clearTimeout(retryTimerRef.current); retryTimerRef.current = null; }
      try { await putStrokes(); return true; }
      catch { return false; }
    },
  }), [scheduleSave, putStrokes, roomSocket]);  

  // ── Coordinate helpers ─────────────────────────────────────────────────

  function toWorld(clientX: number, clientY: number): [number, number] {
    const el = containerRef.current!;
    const rect = el.getBoundingClientRect();
    const vp   = viewportRef.current;
    return [
      (clientX - rect.left - vp.x) / vp.zoom,
      (clientY - rect.top  - vp.y) / vp.zoom,
    ];
  }

  // ── Stylus input matrix (native capture listeners) ────────────────────
  // Professional-whiteboard rules: the STYLUS always draws — even with the
  // hand tool selected it falls back to the pen tool. Finger always pans
  // (ModeBPage touch handlers). Mouse follows the selected tool (React
  // handlers above). Registered capture-phase on the canvas container so
  // they win over pan handlers, and independent of the wrapper's
  // pointer-events (which is "none" in hand mode).
  useEffect(() => {
    const parent = containerRef.current?.parentElement; // .mode-b-canvas
    if (!parent) return;

    // Stylus draws even in the hand (pan) tool, but the TEXT tool is explicit —
    // a pen tap there must place a text box, not draw.
    function penTool(): "pen" | "highlight" | "arrow" | "eraser" | "text" | "lasso" {
      const t = toolRef.current;
      if (t === "hand") return "pen";
      return t;
    }

    function down(e: PointerEvent) {
      if (e.pointerType !== "pen") return;
      endErase();   // a new press: whatever the last one was, it is over
      // Interactive elements (tool rail, note cards, word taps) keep working.
      // The WHOLE rail + HUD areas are excluded, not just their buttons — the
      // rail is floating icons with gaps, and unlike finger taps (which iOS
      // snaps to the nearest button), pencil taps are exact: a tap 2px off a
      // button used to land on the canvas and draw a line.
      if ((e.target as HTMLElement).closest('button, a, input, select, textarea, [role="button"], .anc-note, .free-textbox, .canvas-tool-rail, .mode-b-zoom-controls, .fa-toolbar')) return;
      parent!.dataset.penActive = "1"; // suppress Android compat-touch panning
      e.preventDefault();
      e.stopPropagation();

      const eff = penTool();
      const [wx, wy] = toWorld(e.clientX, e.clientY);
      // Text tool: a pen tap drops a container instead of drawing.
      // MUST go through the ref — these handlers are registered once, so a
      // direct prop call would use the mount-time callback and anchor the
      // box to the wrong (no-layer) state.
      if (eff === "text") { parent!.dataset.penActive = ""; onTextPlaceRef.current?.(wx, wy); return; }
      if (eff === "eraser") {
        // Captured, so that a rub ending over the rail or off the board still gets its lift.
        try { parent!.setPointerCapture(e.pointerId); } catch { /* ok */ }
        erasingRef.current = true;
        eraseStroke(wx, wy);
        return;
      }

      /* The lasso takes the capture too — a loop drawn past the edge of the
         canvas must keep receiving moves, exactly as a stroke does. */
      if (eff === "lasso") {
        try { parent!.setPointerCapture(e.pointerId); } catch { /* ok */ }
        parent!.dataset.penActive = "";
        lassoDown(wx, wy);
        return;
      }

      try { parent!.setPointerCapture(e.pointerId); } catch { /* ok */ }
      isDrawingRef.current   = true;
      activeToolRef.current  = eff;
      activeColorRef.current = strokeColorRef.current;
      activeWidthRef.current = strokeWidthRef.current;
      activePtsRef.current   = [[wx, wy, Math.max(0.1, e.pressure || 0.5)]];
      liveSentRef.current    = 0;
      scheduleRender();
    }

    function move(e: PointerEvent) {
      if (e.pointerType !== "pen") return;
      if (penTool() === "eraser") {
        moveEraserRing(e.clientX, e.clientY); // stylus hover shows the rubber
        if (erasingRef.current) {
          const [wx, wy] = toWorld(e.clientX, e.clientY); eraseStroke(wx, wy);
        }
        return;
      }
      if (penTool() === "lasso") {
        if (!isLassoingRef.current && !dragRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        const [wx, wy] = toWorld(e.clientX, e.clientY);
        lassoMove(wx, wy);
        return;
      }
      if (!isDrawingRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      // Some WebKit versions return an EMPTY coalesced list (not undefined) —
      // falling back only on null lost every sample of the parent event.
      const list = e.getCoalescedEvents?.();
      const events = list && list.length ? list : [e];
      for (const ev of events) {
        const [wx, wy] = toWorld(ev.clientX, ev.clientY);
        activePtsRef.current.push([wx, wy, Math.max(0.1, ev.pressure || 0.5)]);
      }

      queueLiveSegment();
      scheduleRender();
    }

    function up(e: PointerEvent) {
      if (e.pointerType !== "pen") return;
      parent!.dataset.penActive = "";
      endErase();
      // Explicitly release the capture taken on stroke start. Implicit
      // release after pointerup is spec'd, but iPadOS WebKit has been flaky
      // about it for the Pencil — a stuck capture retargets EVERY later pen
      // event to this container, so taps on the tool rail never reach the
      // buttons ("eraser keeps drawing; only my finger works").
      try { if (parent!.hasPointerCapture(e.pointerId)) parent!.releasePointerCapture(e.pointerId); } catch { /* ok */ }
      if (isLassoingRef.current || dragRef.current) { e.preventDefault(); lassoUp(); return; }
      if (!isDrawingRef.current) return;
      e.preventDefault();
      appendFinalPoint(e.clientX, e.clientY);
      commitActiveStroke();
    }

    /* iPadOS hands an Apple Pencil touch to its own handwriting features
       (Scribble, text selection) unless the page cancels the touch. Once it
       has, the Pencil's pointer events stop reaching the page entirely: you
       write a letter, then the board refuses the Pencil while fingers and
       taps still work (5 Dec 2026, seen in the pen diagnostics). Cancelling
       the TOUCH does not stop the POINTER events the pen draws with -- they
       are separate streams -- so every stylus touch on the drawing surface is
       cancelled here, before anything else sees it. Over the controls and
       text boxes it is left alone, so Scribble still writes into a box. */
    const PEN_FREE = 'button, a, input, select, textarea, [contenteditable="true"], [role="button"], .anc-note, .free-textbox, .canvas-tool-rail, .mode-b-zoom-controls, .fa-toolbar';
    function stylusTouch(e: TouchEvent) {
      let stylus = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if ((e.changedTouches[i] as Touch & { touchType?: string }).touchType === "stylus") { stylus = true; break; }
      }
      if (!stylus || !e.cancelable) return;
      if ((e.target as HTMLElement).closest?.(PEN_FREE)) return;
      e.preventDefault();
    }

    parent.addEventListener("pointerdown",   down, { capture: true });
    parent.addEventListener("pointermove",   move, { capture: true });
    parent.addEventListener("pointerup",     up,   { capture: true });
    parent.addEventListener("pointercancel", up,   { capture: true });
    parent.addEventListener("touchstart",    stylusTouch, { capture: true, passive: false });
    parent.addEventListener("touchmove",     stylusTouch, { capture: true, passive: false });
    return () => {
      parent.removeEventListener("touchstart", stylusTouch, { capture: true } as EventListenerOptions);
      parent.removeEventListener("touchmove",  stylusTouch, { capture: true } as EventListenerOptions);
      parent.removeEventListener("pointerdown",   down, { capture: true } as EventListenerOptions);
      parent.removeEventListener("pointermove",   move, { capture: true } as EventListenerOptions);
      parent.removeEventListener("pointerup",     up,   { capture: true } as EventListenerOptions);
      parent.removeEventListener("pointercancel", up,   { capture: true } as EventListenerOptions);
      delete parent.dataset.penActive;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduleRender, scheduleSave, roomSocket]);

  // ── Eraser ─────────────────────────────────────────────────────────────

  // Visual eraser: a round "rubber" ring that follows the pointer so the
  // tool reads as an eraser, not a generic crosshair. Positioned via direct
  // style writes (no re-render per move).
  const eraserRingRef = useRef<HTMLDivElement>(null);

  function moveEraserRing(clientX: number, clientY: number) {
    const ring = eraserRingRef.current;
    const wrap = containerRef.current;
    if (!ring || !wrap) return;
    const r = wrap.getBoundingClientRect();
    ring.style.left    = `${clientX - r.left}px`;
    ring.style.top     = `${clientY - r.top}px`;
    ring.style.opacity = "1";
  }

  function hideEraserRing() {
    if (eraserRingRef.current) eraserRingRef.current.style.opacity = "0";
  }

  /** Erase along the segment from the last sample to this one. Pointer events
   *  arrive far apart during a quick drag, so testing only at each event
   *  leaves untouched gaps between them. Stepping at half the eraser radius
   *  guarantees the swept discs overlap. */
  function eraseStroke(wx: number, wy: number) {
    const r    = eraserRadiusRef.current / viewportRef.current.zoom;
    const last = lastErasePtRef.current;
    lastErasePtRef.current = { x: wx, y: wy };
    if (!last) { eraseAt(wx, wy); return; }

    const dx = wx - last.x, dy = wy - last.y;
    const dist = Math.hypot(dx, dy);
    const step = Math.max(r * 0.5, 1);
    const n = Math.min(Math.ceil(dist / step), 64); // cap: never lock the frame

    // Build the sample list first and test the whole segment in ONE pass.
    // Calling eraseAt per step would re-filter every stroke up to 64 times
    // per pointer event and commit state each time.
    const pts: { x: number; y: number }[] = [];
    for (let i = 1; i <= n; i++) {
      pts.push({ x: last.x + (dx * i) / n, y: last.y + (dy * i) / n });
    }
    eraseAtMany(pts);
  }

  function eraseAt(wx: number, wy: number) { eraseAtMany([{ x: wx, y: wy }]); }

  function eraseAtMany(samples: { x: number; y: number }[]) {
    if (samples.length === 0) return;
    const r    = eraserRadiusRef.current / viewportRef.current.zoom;
    const prev = myStrokesRef.current;
    // prev is already scoped to OWN strokes, this page, this surface, and the
    // ACTIVE annotation layer — so the eraser can only ever touch the user's
    // own visible pen/highlight/arrow strokes, nothing else.
    const removedIds = new Set(
      prev
        .filter(s => {
          const pts = normPts(s.points as unknown[]);
          return samples.some(p => hitTest(pts, p.x, p.y, r));
        })
        .map(s => s.id),
    );
    if (removedIds.size === 0) return;
    for (const id of removedIds) tombstonesRef.current.add(id);

    // Remove STRICTLY BY ID. The previous survive-by-visibility sync dropped
    // every same-page stroke hidden in other word/ayah layers — erasing on
    // the main Mushaf silently destroyed all embedded annotation layers.
    // Hand the removed strokes to the fade buffer before dropping them, so
    // the ink contracts away instead of blinking out.
    const now = performance.now();
    for (const st of prev) {
      if (removedIds.has(st.id)) fadingRef.current.push({ stroke: st, t0: now });
    }
    startFadeLoop();

    pushOp({ kind: "remove", strokes: prev.filter((s) => removedIds.has(s.id)) });
    applyRemove(removedIds);
  }

  // ── Pointer handlers (fix #6 — touch is always rejected) ──────────────

  function onDown(e: React.PointerEvent) {
    /* touch → the hosts' own touch handlers pan the board, EXCEPT under the
       lasso, which takes the finger for itself. See the hosts' onStart. */
    if (e.pointerType === "touch" && toolRef.current !== "lasso") return;
    // pen → handled by the native capture listeners (stylus always draws)
    if (e.pointerType === "pen") return;
    // hand tool → mouse never draws (mouse follows the selected tool)
    if (toolRef.current === "hand") return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    const [wx, wy] = toWorld(e.clientX, e.clientY);
    if (toolRef.current === "text")   { onTextPlace?.(wx, wy); return; }
    if (toolRef.current === "eraser") { endErase(); erasingRef.current = true; eraseStroke(wx, wy); return; }
    if (toolRef.current === "lasso")  { lassoDown(wx, wy); return; }

    // Mouse-only path now (touch + pen return earlier) — neutral pressure.
    isDrawingRef.current   = true;
    activeToolRef.current  = toolRef.current as "pen" | "highlight" | "arrow";
    activeColorRef.current = strokeColor;
    activeWidthRef.current = strokeWidth;
    activePtsRef.current   = [[wx, wy, 0.5]];
    liveSentRef.current    = 0;
    scheduleRender();
  }

  function onMove(e: React.PointerEvent) {
    if (e.pointerType === "touch" && toolRef.current !== "lasso") return;
    if (e.pointerType === "pen")   return; // native capture handlers own the pen
    if (toolRef.current === "hand") return;
    // The eraser ring follows the mouse even before the button goes down
    if (toolRef.current === "eraser") moveEraserRing(e.clientX, e.clientY);
    if (toolRef.current === "lasso") {
      const [wx, wy] = toWorld(e.clientX, e.clientY);
      if (isLassoingRef.current || dragRef.current) {
        e.stopPropagation();
        lassoMove(wx, wy);
      } else if (canvasRef.current) {
        /* Hovering over what is selected says so before you press: the box is
           a thing you can pick up, not just a mark on the page. */
        canvasRef.current.style.cursor = inSelection(wx, wy) ? "move" : LASSO_CURSOR;
      }
      return;
    }
    if (!isDrawingRef.current && !erasingRef.current) return;
    e.stopPropagation();

    const list = e.nativeEvent.getCoalescedEvents?.();
    const events = list && list.length ? list : [e.nativeEvent];
    for (const ev of events) {
      const [wx, wy] = toWorld(ev.clientX, ev.clientY);
      if (erasingRef.current) { eraseStroke(wx, wy); continue; }
      const pressure = ev.pointerType === "pen" ? Math.max(0.1, ev.pressure) : 0.5;
      activePtsRef.current.push([wx, wy, pressure]);
    }

    if (erasingRef.current) return;
    queueLiveSegment();
    scheduleRender();
  }

  // The pointerup event carries the true lift position — append it so the
  // stroke ends exactly where the pen left the surface (pressure on the up
  // event is 0, so reuse the last sample's pressure).
  function appendFinalPoint(clientX: number, clientY: number) {
    const pts = activePtsRef.current;
    const last = pts[pts.length - 1];
    if (!last) return;
    const [wx, wy] = toWorld(clientX, clientY);
    if (Math.hypot(wx - last[0], wy - last[1]) > 1e-3) pts.push([wx, wy, last[2]]);
  }

  // Live-stroke broadcast: peers see the stroke as it's drawn. Send only the
  // points ADDED since the last flush, at most every LIVE_SEND_MS — the old
  // code re-serialized the WHOLE array on every pointermove (O(n²) per
  // stroke), which starved pen sampling on iPads and made handwriting jagged.
  const LIVE_SEND_MS = 50;
  function queueLiveSegment() {
    if (liveTimerRef.current !== null) return;
    liveTimerRef.current = setTimeout(() => {
      liveTimerRef.current = null;
      if (!isDrawingRef.current) return;
      const sock = roomSocketRef.current;
      if (!sock || sock.readyState !== WebSocket.OPEN) return;
      const pts = activePtsRef.current;
      if (liveSentRef.current >= pts.length) return;
      const fresh = pts.slice(liveSentRef.current);
      const first = liveSentRef.current === 0;
      liveSentRef.current = pts.length;
      sock.send(JSON.stringify({
        type:       "stroke-segment",
        points:     fresh,
        append:     !first,
        mushafPage: mushafPageRef.current,
        color:      activeColorRef.current,
        width:      activeWidthRef.current,
        anchor:     anchorRef.current ?? undefined,
      }));
    }, LIVE_SEND_MS);
  }

  // Commit whatever's in activePtsRef as a finished stroke (shared by the
  // React mouse handlers and the native stylus handlers).
  function commitActiveStroke() {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    // Cancel any pending live flush — stroke-complete supersedes it, and a
    // flush AFTER completion would resurrect a ghost stroke on peers.
    if (liveTimerRef.current !== null) { clearTimeout(liveTimerRef.current); liveTimerRef.current = null; }
    liveSentRef.current = 0;
    const pts = activePtsRef.current;
    activePtsRef.current = [];

    if (pts.length >= 1) {
      const drawTool = activeToolRef.current;
      const done: Stroke = {
        id:         crypto.randomUUID(),
        tool:       drawTool,
        points:     pts,
        color:      activeColorRef.current,
        width:      activeWidthRef.current,
        opacity:    TOOL_OPACITY[drawTool],
        mushafPage: mushafPageRef.current,
        surface:    "canvas",
        ...(anchorRef.current ? { anchor: anchorRef.current } : {}),
      };
      pushOp({ kind: "add", strokes: [done] });
      applyAdd([done]);
      broadcast([done]);
    }
    scheduleRender();
  }

  function onUp(e: React.PointerEvent) {
    if (e.pointerType === "touch" && toolRef.current !== "lasso") return;
    if (e.pointerType === "pen")   return; // native capture handlers own the pen
    e.preventDefault();
    if (toolRef.current === "lasso") { lassoUp(); return; }
    endErase();
    if (!isDrawingRef.current) return;
    if (toolRef.current === "eraser") { isDrawingRef.current = false; activePtsRef.current = []; return; }
    appendFinalPoint(e.clientX, e.clientY);
    commitActiveStroke();
  }

  /* What the canvas makes of the pen, for the diagnostics panel (InkDebug), which shows only when switched on at /inkdebug. */
  const inkDebugState = useCallback(() => ({
    tool: toolRef.current,
    drawing: isDrawingRef.current,
    penActive: containerRef.current?.parentElement?.dataset.penActive ?? "",
    mine: allMyStrokesRef.current.length,
    save: saveStateRef.current,
  }), []);

  return (
    <div
      ref={containerRef}
      className="drawing-canvas-wrap"
      style={{
        // hand tool: let pointer events fall through to the Mushaf page below
        pointerEvents:      tool === "hand" ? "none" : "auto",
        touchAction:        "none",
        WebkitTouchCallout: "none",
        WebkitUserSelect:   "none",
        userSelect:         "none",
      }}
    >
      <canvas
        ref={canvasRef}
        className="drawing-canvas-el"
        style={{
          // Drawn cursors from theme tokens (see LASSO_CURSOR).
          cursor: tool === "pen" || tool === "arrow" || tool === "highlight"
                    ? "var(--cursor-cross)"
                : tool === "lasso"  ? LASSO_CURSOR
                : tool === "eraser" ? "none"   // the ring IS the cursor
                : tool === "text"
                    ? "var(--cursor-text)"
                : "default",
        }}
        onPointerDown={e => {
          // Don't intercept touch or hand-tool gestures
          if (e.pointerType !== "touch" && tool !== "hand") e.preventDefault();
          onDown(e);
        }}
        onPointerMove={onMove}
        onPointerUp={e     => onUp(e)}
        onPointerCancel={e => onUp(e)}
        onPointerLeave={hideEraserRing}
      />

      {/* Eraser "rubber" — sized to the true hit radius so what you see is
          exactly what gets erased */}
      <div
        ref={eraserRingRef}
        className="eraser-ring"
        style={{
          display: tool === "eraser" ? "block" : "none",
          width:   eraserRadius * 2,
          height:  eraserRadius * 2,
        }}
        aria-hidden
      />

      {typeof document !== "undefined" && createPortal(<InkDebug state={inkDebugState} />, document.body)}

      {typeof document !== "undefined" && createPortal(
        <Toast
          tone="error"
          autoDismissMs={12000}
          message={stuck ? "Your handwriting hasn’t reached the server yet. It’s kept on this device and will keep trying." : null}
          onDismiss={() => setStuck(false)}
        />,
        document.body,
      )}
    </div>
  );
});

export default DrawingCanvas;
