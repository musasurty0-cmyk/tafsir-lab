"use client";

/**
 * A pen board for working out, under a question, or filling the whole
 * screen (the browser's own full screen where it allows it) with the
 * question in a panel that can be hidden. The strokes are drawn by the same engine as the Mushaf ink
 * (lib/ink: smoothing, pressure), without the real-time sync, which working
 * out doesn't need. Once a pen has touched it, fingers no longer draw, so a
 * resting palm leaves no marks. Working is kept on this device, per question.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eraser, Maximize2, Minimize2, PanelLeftClose, PanelLeftOpen, Pen, Redo2, Trash2, Undo2 } from "lucide-react";
import { hitTest, paintStroke, type InkStroke } from "@/lib/ink";

type Pt = [number, number, number];
const COLORS = [{ v: "#1f1f1f", label: "Black" }, { v: "#2f5fb3", label: "Blue" }, { v: "#c0392b", label: "Red" }];
const WIDTHS = [1.6, 2.6, 4.2];

export default function ALBoard({ storageKey, side }: { storageKey: string; side?: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [undone, setUndone] = useState<InkStroke[]>([]);
  const [tool, setTool] = useState<"pen" | "erase">("pen");
  const [color, setColor] = useState(COLORS[0].v);
  const [width, setWidth] = useState(WIDTHS[1]);
  const [height, setHeight] = useState(460);
  const [full, setFull] = useState(false);
  const [showSide, setShowSide] = useState(true);
  const fullRef = useRef<HTMLDivElement>(null);
  const drawing = useRef<{ id: number; pts: Pt[] } | null>(null);
  const penSeen = useRef(false);
  const key = `al-board:${storageKey}`;

  /* Load and save this question's working. */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      const j = raw ? JSON.parse(raw) as { strokes: InkStroke[]; height?: number } : null;
      setStrokes(j?.strokes ?? []); setHeight(j?.height ?? 460); setUndone([]);
    } catch { setStrokes([]); }
  }, [key]);
  const save = useCallback((list: InkStroke[], h = height) => {
    try { localStorage.setItem(key, JSON.stringify({ strokes: list, height: h })); } catch { /* full: keep drawing */ }
  }, [key, height]);

  const paint = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    for (const s of strokes) paintStroke(g, s);
    const d = drawing.current;
    if (d && d.pts.length > 1) paintStroke(g, { id: "live", tool: "pen", points: d.pts, color, width, opacity: 1 } as InkStroke);
  }, [strokes, color, width]);
  useEffect(() => { paint(); }, [paint, height, full]);
  useEffect(() => {
    const ro = new ResizeObserver(() => paint());
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [paint]);

  const at = (e: React.PointerEvent): Pt => {
    const r = canvas.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top, e.pointerType === "pen" ? (e.pressure || 0.5) : 0.5];
  };
  const ignore = (e: React.PointerEvent) => {
    if (e.pointerType === "pen") penSeen.current = true;
    return e.pointerType === "touch" && penSeen.current; // palm rejection once a pen is in use
  };
  function erase(p: Pt) {
    const next = strokes.filter((s) => !hitTest(s.points as Pt[], p[0], p[1], 10));
    if (next.length !== strokes.length) { setStrokes(next); save(next); }
  }
  function down(e: React.PointerEvent) {
    if (ignore(e) || e.button > 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    /* The pen's own eraser end, or the eraser tool. */
    if (tool === "erase" || e.buttons === 32) { erase(at(e)); drawing.current = { id: e.pointerId, pts: [] }; return; }
    drawing.current = { id: e.pointerId, pts: [at(e)] };
  }
  function move(e: React.PointerEvent) {
    const d = drawing.current;
    if (!d || d.id !== e.pointerId || ignore(e)) return;
    if (tool === "erase" || e.buttons === 32) { erase(at(e)); return; }
    const evs = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [e.nativeEvent];
    const r = canvas.current!.getBoundingClientRect();
    for (const ev of evs) d.pts.push([ev.clientX - r.left, ev.clientY - r.top, ev.pointerType === "pen" ? (ev.pressure || 0.5) : 0.5]);
    paint();
  }
  function up(e: React.PointerEvent) {
    const d = drawing.current;
    if (!d || d.id !== e.pointerId) return;
    drawing.current = null;
    if (tool === "erase" || d.pts.length < 2) { paint(); return; }
    const s: InkStroke = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, tool: "pen", points: d.pts, color, width, opacity: 1 } as InkStroke;
    const next = [...strokes, s];
    setStrokes(next); setUndone([]); save(next);
  }
  const undo = () => { const s = strokes.at(-1); if (!s) return; const next = strokes.slice(0, -1); setStrokes(next); setUndone([...undone, s]); save(next); };
  const redo = () => { const s = undone.at(-1); if (!s) return; const next = [...strokes, s]; setStrokes(next); setUndone(undone.slice(0, -1)); save(next); };
  const clear = () => { if (strokes.length && window.confirm("Clear this working? It can't be undone.")) { setStrokes([]); setUndone([]); save([]); } };

  /* Full screen: the browser's own where it can (no tabs or toolbars), the whole window where it can't (iPhone). */
  async function enter() {
    setFull(true);
    requestAnimationFrame(() => {
      const el = fullRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> }) | null;
      const req = el?.requestFullscreen?.bind(el) ?? el?.webkitRequestFullscreen?.bind(el);
      req?.().catch(() => {});
    });
  }
  function leave() {
    const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
    if (d.fullscreenElement) void d.exitFullscreen().catch(() => {});
    else if (d.webkitFullscreenElement) void d.webkitExitFullscreen?.();
    setFull(false);
  }
  useEffect(() => {
    if (!full) return;
    /* Esc in the browser's full screen leaves it: leave ours too. */
    const onChange = () => { const d = document as Document & { webkitFullscreenElement?: Element }; if (!d.fullscreenElement && !d.webkitFullscreenElement) setFull(false); };
    const onEsc = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    window.addEventListener("keydown", onEsc);
    const html = document.documentElement, prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { document.removeEventListener("fullscreenchange", onChange); document.removeEventListener("webkitfullscreenchange", onChange); window.removeEventListener("keydown", onEsc); html.style.overflow = prev; };
  }, [full]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      if ((e.key === "z" && e.shiftKey) || e.key === "y") { e.preventDefault(); redo(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const board = (
    <div className="ax-board">
      <div className="ax-board-tools" role="toolbar" aria-label="Whiteboard">
        <button type="button" className="ax-tool" aria-pressed={tool === "pen"} onClick={() => setTool("pen")} title="Pen"><Pen size={16} aria-hidden /></button>
        <button type="button" className="ax-tool" aria-pressed={tool === "erase"} onClick={() => setTool("erase")} title="Eraser"><Eraser size={16} aria-hidden /></button>
        <span className="ax-tool-sep" />
        {COLORS.map((c) => <button key={c.v} type="button" className="ax-swatch" aria-pressed={color === c.v && tool === "pen"} aria-label={c.label} style={{ background: c.v }} onClick={() => { setColor(c.v); setTool("pen"); }} />)}
        <span className="ax-tool-sep" />
        {WIDTHS.map((w) => <button key={w} type="button" className="ax-tool" aria-pressed={width === w} aria-label={`Width ${w}`} onClick={() => { setWidth(w); setTool("pen"); }}><i className="ax-dotw" style={{ width: w * 2.4, height: w * 2.4 }} /></button>)}
        <span style={{ flex: 1 }} />
        <button type="button" className="ax-tool" onClick={undo} disabled={!strokes.length} title="Undo (Ctrl+Z)"><Undo2 size={16} aria-hidden /></button>
        <button type="button" className="ax-tool" onClick={redo} disabled={!undone.length} title="Redo"><Redo2 size={16} aria-hidden /></button>
        <button type="button" className="ax-tool" onClick={clear} disabled={!strokes.length} title="Clear"><Trash2 size={16} aria-hidden /></button>
        {full && side && <button type="button" className="ax-tool" onClick={() => setShowSide(!showSide)} title={showSide ? "Hide the question" : "Show the question"}>{showSide ? <PanelLeftClose size={16} aria-hidden /> : <PanelLeftOpen size={16} aria-hidden />}</button>}
        <button type="button" className="ax-tool" onClick={() => (full ? leave() : void enter())} title={full ? "Leave full screen (Esc)" : "Full screen"} aria-label={full ? "Leave full screen" : "Full screen"}>{full ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />}</button>
      </div>
      <div ref={wrap} className="ax-board-paper" style={full ? undefined : { height }}>
        <canvas ref={canvas} className="ax-board-canvas" data-erase={tool === "erase" || undefined}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>
      {!full && <button type="button" className="ax-quiet" onClick={() => { const h = height + 320; setHeight(h); save(strokes, h); }}>More space</button>}
    </div>
  );

  if (!full) return board;
  /* In a portal on <body>, so no parent's layout, transform or stacking can box it in. */
  return createPortal(
    <div ref={fullRef} className="ax ax-board-full" data-side={side && showSide ? "" : undefined} role="dialog" aria-modal="true" aria-label="Whiteboard">
      {side && showSide && <div className="ax-board-side">{side}</div>}
      <div className="ax-board-main">{board}</div>
    </div>,
    document.body,
  );
}
