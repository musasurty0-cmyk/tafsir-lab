"use client";

/**
 * TafsirVersePicker — the panel a tafsīr slash command opens when no verse
 * was typed ("/tafsir", "/tabari"). The sūrah is the one being studied; the
 * reader picks the āyah, by stepping, typing, or tapping one of the āyāt on
 * the page, and then says how much to embed, all in this one panel.
 *
 * It used to be two popovers: this one, then a second asking "Whole
 * commentary / Choose a passage", which Escape did not close and which was
 * left on the page if the reader moved on. Choosing a passage is now a link
 * at the foot of this panel (`onChoosePassage`); without that prop the panel
 * has a single action (`confirmLabel`), as in a text box's /ayah.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  surah:       number;
  sourceName:  string;
  /** Anchor rect of the "/" caret, for positioning. */
  rect:        DOMRect;
  /** Āyah numbers present on the current page (quick-pick tiles). */
  ayahsOnPage: number[];
  onConfirm:   (verseKey: string) => void;
  /** Open the drawer at the āyah to embed a highlighted passage instead. */
  onChoosePassage?: (verseKey: string) => void;
  /** The main button's words. Default "Insert". */
  confirmLabel?: string;
  onCancel:    () => void;
}

export default function TafsirVersePicker({
  surah, sourceName, rect, ayahsOnPage, onConfirm, onChoosePassage, confirmLabel = "Insert", onCancel,
}: Props) {
  const [ayah, setAyah] = useState(String(ayahsOnPage[0] ?? 1));
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef  = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  // Tap outside, or Escape anywhere, dismisses.
  useEffect(() => {
    function onDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) onCancel();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { e.preventDefault(); onCancel(); }
    }
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [onCancel]);

  const n = parseInt(ayah, 10);
  const valid = Number.isFinite(n) && n >= 1 && n <= 286;
  const key = `${surah}:${n}`;
  const step = (d: number) => setAyah(String(Math.max(1, (valid ? n : 1) + d)));
  const confirm = () => { if (valid) onConfirm(key); };

  // Position: below the caret, clamped on-screen (visualViewport-aware).
  const W = 320;
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  const visBottom = vv ? vv.offsetTop + vv.height : (typeof window !== "undefined" ? window.innerHeight : 800);
  const vw = vv ? vv.offsetLeft + vv.width : (typeof window !== "undefined" ? window.innerWidth : 1200);
  const left = Math.max(8, Math.min(rect.left, vw - W - 12));
  const openUp = (visBottom - rect.bottom) < 300 && rect.top > visBottom - rect.bottom;
  const pos: React.CSSProperties = openUp
    ? { position: "fixed", bottom: (typeof window !== "undefined" ? window.innerHeight : 800) - rect.top + 8, left, zIndex: 9999 }
    : { position: "fixed", top: rect.bottom + 8, left, zIndex: 9999 };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div ref={rootRef} className="verse-picker" style={pos} role="dialog" aria-label={`${sourceName}: choose an āyah`}>
      <div className="verse-picker-title">{sourceName}</div>
      <div className="verse-picker-sub">Which āyah of sūrah {surah}?</div>

      <div className="verse-picker-step" role="group" aria-label="Āyah">
        <button type="button" className="verse-picker-arrow" aria-label="Previous āyah"
          disabled={!valid || n <= 1} onMouseDown={(e) => { e.preventDefault(); step(-1); }}>
          <ChevronLeft size={17} strokeWidth={2.2} />
        </button>
        <label className="verse-picker-key">
          <span>{surah}:</span>
          <input
            ref={inputRef}
            className="verse-picker-input"
            inputMode="numeric"
            value={ayah}
            aria-label="Āyah number"
            onChange={(e) => setAyah(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
            onKeyDown={(e) => {
              if (e.key === "Enter")     { e.preventDefault(); confirm(); }
              if (e.key === "ArrowUp")   { e.preventDefault(); step(1); }
              if (e.key === "ArrowDown") { e.preventDefault(); step(-1); }
            }}
          />
        </label>
        <button type="button" className="verse-picker-arrow" aria-label="Next āyah"
          onMouseDown={(e) => { e.preventDefault(); step(1); }}>
          <ChevronRight size={17} strokeWidth={2.2} />
        </button>
      </div>

      {ayahsOnPage.length > 0 && (
        <>
          <div className="verse-picker-label">On this page</div>
          <div className="verse-picker-chips">
            {ayahsOnPage.map((a) => (
              <button
                key={a}
                type="button"
                className="verse-picker-chip"
                data-active={valid && a === n ? "true" : "false"}
                onMouseDown={(e) => { e.preventDefault(); setAyah(String(a)); }}
                onDoubleClick={() => onConfirm(`${surah}:${a}`)}
              >
                {a}
              </button>
            ))}
          </div>
        </>
      )}

      <button type="button" className="verse-picker-go" disabled={!valid}
        onMouseDown={(e) => { e.preventDefault(); confirm(); }}>
        {confirmLabel}
      </button>
      {onChoosePassage && (
        <button type="button" className="verse-picker-alt" disabled={!valid}
          onMouseDown={(e) => { e.preventDefault(); if (valid) onChoosePassage(key); }}>
          Choose a passage <ChevronRight size={14} strokeWidth={2.2} aria-hidden />
        </button>
      )}
    </div>,
    document.body,
  );
}
