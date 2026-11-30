"use client";

/**
 * The Library in a workspace (experimental, the flask button beside Tafsīr).
 *
 * Opens full screen over the study page; the size button turns it into a
 * floating window that can be dragged anywhere and keeps playing while the
 * page underneath is used, then back. Not a sidebar: nothing is pushed
 * aside. The shelf, then a book at the sūrah being studied, with its
 * recording and an Embed on every passage that drops it into the note.
 * Closing it stops the recording.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, X } from "lucide-react";
import LibraryShelf from "./LibraryShelf";
import BookReader from "./BookReader";

type Size = "full" | "float";
const SIZE_KEY = "tl-library-panel";
const W = 460;

export default function LibraryPanel({ surah, onClose }: { surah: number; onClose: () => void }) {
  const [size, setSize] = useState<Size>("full");
  const [book, setBook] = useState<string | null>(null);
  const [pos, setPos]   = useState<{ x: number; y: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SIZE_KEY) ?? "null") as { size?: Size; book?: string; x?: number; y?: number } | null;
      if (saved?.size === "float" && window.innerWidth > 720) setSize("float");
      if (saved?.book) setBook(saved.book);
      if (typeof saved?.x === "number" && typeof saved?.y === "number") setPos({ x: saved.x, y: saved.y });
    } catch { /* first time */ }
  }, []);
  const save = useCallback((patch: Record<string, unknown>) => {
    try { localStorage.setItem(SIZE_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(SIZE_KEY) ?? "{}"), ...patch })); } catch { /* none */ }
  }, []);

  // Where the floating window sits: remembered, kept on screen.
  const place = (p: { x: number; y: number } | null) => {
    const h = rootRef.current?.offsetHeight ?? 600;
    const x = p?.x ?? window.innerWidth - W - 24;
    const y = p?.y ?? 76;
    return { x: Math.max(8, Math.min(x, window.innerWidth - W - 8)), y: Math.max(8, Math.min(y, window.innerHeight - Math.min(h, 120))) };
  };

  // Drag the floating window by its bar (anything in it that is not a control).
  const onPointerDown = (e: React.PointerEvent) => {
    if (size !== "float" || e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (!t.closest(".lr-bar, .libp-bar") || t.closest("button, a, input, select")) return;
    const start = place(pos), ox = e.clientX, oy = e.clientY;
    const move = (ev: PointerEvent) => setPos(place({ x: start.x + ev.clientX - ox, y: start.y + ev.clientY - oy }));
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      const end = place({ x: start.x + ev.clientX - ox, y: start.y + ev.clientY - oy });
      save({ x: end.x, y: end.y });
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
    e.preventDefault();
  };

  const toggleSize = () => {
    const next: Size = size === "full" ? "float" : "full";
    setSize(next); save({ size: next });
  };
  const open = (id: string | null) => { setBook(id); save({ book: id }); };

  const actions = (
    <>
      <button type="button" className="libp-act libp-act--size" onClick={toggleSize}
        aria-label={size === "full" ? "Shrink to a floating window" : "Full screen"} title={size === "full" ? "Shrink to a floating window" : "Full screen"}>
        {size === "full" ? <Minimize2 size={17} strokeWidth={2.1} /> : <Maximize2 size={17} strokeWidth={2.1} />}
      </button>
      <button type="button" className="libp-act" onClick={onClose} aria-label="Close the Library" title="Close">
        <X size={18} strokeWidth={2.2} />
      </button>
    </>
  );

  const at = size === "float" ? place(pos) : null;
  return (
    <div
      ref={rootRef}
      className="libp"
      data-size={size}
      role="dialog"
      aria-label="Library"
      style={at ? { left: at.x, top: at.y } : undefined}
      onPointerDown={onPointerDown}
    >
      {book ? (
        <BookReader
          key={book}
          bookId={book}
          initialSurah={surah}
          onBack={() => open(null)}
          backLabel="Books"
          actions={actions}
          embed
        />
      ) : (
        <div className="libp-shelf">
          <header className="libp-bar">
            <div className="libp-title">Library <span className="libp-tag">Experimental</span></div>
            {actions}
          </header>
          <div className="libp-scroll">
            <div className="libp-centre">
              <p className="libp-intro">Whole books of tafsīr. al-Muyassar and al-Mukhtaṣar are read aloud. Embed any passage in your note.</p>
              <LibraryShelf onOpen={(id) => open(id)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
