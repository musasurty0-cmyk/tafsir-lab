"use client";

/**
 * /qiraat: the āyah as each of the ten readers reads it, as large cards that
 * scroll sideways, with the words read differently from Ḥafṣ marked. Choosing
 * a card puts that reading into the note as a qiraatBlock.
 *
 * Shared by the page editor and the text boxes on the Mushaf, the way /link
 * shares useConnectionLink: each surface intercepts the command and hands the
 * range of the typed "/qiraat …" here.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import { ayahCount } from "@/lib/quran-meta";
import { QIRAAT_VERSION, type QiraatAyah, type QiraatCard } from "@/lib/qiraat";
import QiraatText, { QiraatNotes } from "./QiraatText";

type Range = { from: number; to: number };

/* One request per āyah per visit: the cards for an āyah never change. A failed
   request is forgotten so Try again really tries again. */
const cache = new Map<string, Promise<QiraatAyah>>();
function load(verseKey: string): Promise<QiraatAyah> {
  let p = cache.get(verseKey);
  if (!p) {
    const [s, a] = verseKey.split(":");
    p = fetch(`/api/qiraat/${s}/${a}?v=${QIRAAT_VERSION}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "The readings could not be fetched. Try again.");
        return d as QiraatAyah;
      })
      .catch((e) => { cache.delete(verseKey); throw e; });
    cache.set(verseKey, p);
  }
  return p;
}

const validKey = (k: string) => {
  const m = k.trim().match(/^(\d{1,3})\s*:\s*(\d{1,3})$/);
  if (!m) return null;
  const s = Number(m[1]), a = Number(m[2]);
  return s >= 1 && s <= 114 && a >= 1 && a <= ayahCount(s) ? `${s}:${a}` : null;
};
function step(key: string, dir: 1 | -1): string | null {
  const [s, a] = key.split(":").map(Number);
  if (dir > 0) return a < ayahCount(s) ? `${s}:${a + 1}` : s < 114 ? `${s + 1}:1` : null;
  return a > 1 ? `${s}:${a - 1}` : s > 1 ? `${s - 1}:${ayahCount(s - 1)}` : null;
}

const narratorLine = (c: QiraatCard) => c.narrators.map((n) => n.en).join(" and ");

/* The āyah the writing is about at `pos`: the last āyah, tafsīr or qirāʾāt
   block before it. A run ("78:19-20") counts as its first āyah. */
const KEYED = new Set(["ayahBlock", "tafsirBlock", "qiraatBlock"]);
function verseKeyBefore(editor: Editor | null, pos: number): string | null {
  if (!editor || editor.isDestroyed) return null;
  let found: string | null = null;
  editor.state.doc.nodesBetween(0, Math.min(pos, editor.state.doc.content.size), (node) => {
    if (!KEYED.has(node.type.name)) return;
    const m = String(node.attrs.verseKey ?? "").match(/(\d{1,3})\s*:\s*(\d{1,3})/);
    const k = m && validKey(`${m[1]}:${m[2]}`);
    if (k) found = k;
    return false;
  });
  return found;
}

/**
 * Which āyah the cards open on: the one typed after /qiraat; else the āyah
 * being written about (the nearest block before the cursor); else the
 * surface's own (`defaultKey`: the āyah a Mushaf box is anchored to, or the
 * first āyah of the page). It used to skip straight to the page's first āyah,
 * so /qiraat inside 78:19's notes opened on 78:1.
 */
export function useQiraatPicker({ editor, defaultKey }: { editor: Editor | null; defaultKey: () => string }) {
  const [open, setOpen] = useState<{ range: Range; verseKey: string } | null>(null);

  const openQiraat = useCallback((range: Range, verseKey?: string | null) => {
    setOpen({
      range,
      verseKey: (verseKey && validKey(verseKey)) || verseKeyBefore(editor, range.from) || validKey(defaultKey()) || "1:1",
    });
  }, [defaultKey, editor]);

  /* The typed "/qiraat …", if it is still where it was. Someone else editing
     the same page while the cards were open can have moved it, and deleting a
     stale range would cut their text (or throw past the end of the doc). */
  const typedRange = useCallback((range: Range): Range | null => {
    if (!editor || editor.isDestroyed) return null;
    const size = editor.state.doc.content.size;
    if (range.from < 0 || range.to > size || range.from >= range.to) return null;
    return editor.state.doc.textBetween(range.from, range.to).startsWith("/") ? range : null;
  }, [editor]);

  const cancel = useCallback(() => {
    if (!open) return;
    setOpen(null);
    const r = typedRange(open.range);
    if (r && editor) editor.chain().focus().deleteRange(r).run();
    else editor?.commands.focus();
  }, [editor, open, typedRange]);

  const pick = useCallback((card: QiraatCard, verseKey: string) => {
    if (!open || !editor || editor.isDestroyed) { setOpen(null); return; }
    const r = typedRange(open.range);
    setOpen(null);
    const chain = editor.chain().focus();
    (r ? chain.deleteRange(r) : chain).insertContent([
      {
        type: "qiraatBlock",
        attrs: {
          verseKey,
          readerEn: card.reader.en,
          readerAr: card.reader.ar,
          narrators: narratorLine(card),
          segs: JSON.stringify(card.segs.map((s) => ({ text: s.text, diff: s.diff || undefined, note: s.note || undefined }))),
        },
      },
      { type: "paragraph" },
    ]).scrollIntoView().run();
  }, [editor, open]);

  // A destroyed editor can never receive the reading.
  useEffect(() => {
    if (!editor || !open) return;
    const close = () => setOpen(null);
    editor.on("destroy", close);
    return () => { editor.off("destroy", close); };
  }, [editor, open]);

  const qiraatUI = open ? (
    <QiraatPicker
      verseKey={open.verseKey}
      onVerse={(k) => setOpen((o) => (o ? { ...o, verseKey: k } : o))}
      onPick={pick}
      onCancel={cancel}
    />
  ) : null;

  return { openQiraat, qiraatUI, qiraatOpen: open !== null };
}

function QiraatPicker({ verseKey, onVerse, onPick, onCancel }: {
  verseKey: string;
  onVerse: (k: string) => void;
  onPick: (card: QiraatCard, verseKey: string) => void;
  onCancel: () => void;
}) {
  const [data, setData] = useState<QiraatAyah | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [active, setActive] = useState(0);
  const [draft, setDraft] = useState(verseKey);
  const rootRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);

  useEffect(() => { setDraft(verseKey); }, [verseKey]);

  useEffect(() => {
    let live = true;
    setData(null); setError(null); setActive(0);
    load(verseKey)
      .then((d) => { if (live) setData(d); })
      .catch((e: Error) => { if (live) setError(e.message || "The readings could not be fetched. Try again."); });
    return () => { live = false; };
  }, [verseKey, retry]);

  // Keys go to the picker, not to the note behind it.
  useEffect(() => { rootRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => () => { audioRef.current?.pause(); }, []);

  /* A mouse wheel scrolls the row sideways: the cards only move that way, and
     without this a wheel did nothing over them. */
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      // A card whose āyah is taller than the card scrolls that first.
      const body = (e.target as HTMLElement).closest(".qr-card-body") as HTMLElement | null;
      if (body && body.scrollHeight > body.clientHeight + 1) return;
      e.preventDefault();
      rail.scrollBy({ left: e.deltaY, behavior: "auto" });
    };
    rail.addEventListener("wheel", onWheel, { passive: false });
    return () => rail.removeEventListener("wheel", onWheel);
  }, [data]);

  // The card nearest the middle of the row is the one Enter would pick.
  const onRailScroll = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    const mid = rail.scrollLeft + rail.clientWidth / 2;
    let best = 0, dist = Infinity;
    Array.from(rail.children).forEach((el, i) => {
      const c = el as HTMLElement;
      const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      if (d < dist) { dist = d; best = i; }
    });
    setActive(best);
  }, []);

  const goTo = useCallback((i: number) => {
    const rail = railRef.current;
    const el = rail?.children[i] as HTMLElement | undefined;
    if (!rail || !el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - rail.clientWidth / 2, behavior: reduce ? "auto" : "smooth" });
    setActive(i);
  }, []);

  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail || !data) return;
    rail.scrollLeft = 0;
    /* A long āyah scrolls inside its card; open each card where its first
       difference is, so it is never hidden below the fold. */
    rail.querySelectorAll<HTMLElement>(".qr-card-body").forEach((body) => {
      const mark = body.querySelector<HTMLElement>(".qr-diff");
      if (!mark || body.scrollHeight <= body.clientHeight) return;
      const top = mark.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
      body.scrollTop = Math.max(0, top - body.clientHeight * 0.3);
    });
  }, [data]);

  function onKey(e: React.KeyboardEvent) {
    if ((e.target as HTMLElement).tagName === "INPUT") return;
    const n = data?.cards.length ?? 0;
    if (e.key === "Escape") { e.preventDefault(); onCancel(); }
    else if (e.key === "ArrowRight" && n) { e.preventDefault(); goTo(Math.min(n - 1, active + 1)); }
    else if (e.key === "ArrowLeft" && n) { e.preventDefault(); goTo(Math.max(0, active - 1)); }
    else if (e.key === "Enter" && data && data.cards[active]) { e.preventDefault(); onPick(data.cards[active], data.verseKey); }
  }

  function play(i: number, url: string) {
    let a = audioRef.current;
    if (!a) { a = new Audio(); audioRef.current = a; a.onended = () => setPlaying(null); }
    if (playing === i) { a.pause(); setPlaying(null); return; }
    a.src = url;
    a.play().then(() => setPlaying(i)).catch(() => setPlaying(null));
  }

  const differing = data ? new Set(data.cards.filter((c) => c.differs).map((c) => c.reader.n)).size : 0;
  const prev = step(verseKey, -1), next = step(verseKey, 1);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="qr-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div ref={rootRef} className="qr-sheet" role="dialog" aria-modal="true" aria-label={`The ten readings of ${verseKey}`} tabIndex={-1} onKeyDown={onKey}>
        <header className="qr-head">
          <div className="qr-title">
            <h2>The ten readings</h2>
            <p>
              {!data ? " "
                : !data.recorded ? "The source records no difference between the readers here."
                : differing === 0 ? "All ten read this āyah as Ḥafṣ does."
                : `${differing} of the ten read it differently from Ḥafṣ. Choose a reading to add it.`}
            </p>
          </div>
          <div className="qr-nav">
            <button type="button" className="qr-step" disabled={!prev} onClick={() => prev && onVerse(prev)} aria-label="Previous āyah">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
            </button>
            <input
              className="qr-key"
              value={draft}
              inputMode="numeric"
              aria-label="Āyah"
              onChange={(e) => setDraft(e.target.value.replace(/[^\d:]/g, ""))}
              onBlur={() => setDraft(verseKey)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); const k = validKey(draft); if (k) { onVerse(k); rootRef.current?.focus(); } }
                if (e.key === "Escape") { e.preventDefault(); setDraft(verseKey); rootRef.current?.focus(); }
              }}
            />
            <button type="button" className="qr-step" disabled={!next} onClick={() => next && onVerse(next)} aria-label="Next āyah">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>
            </button>
          </div>
          <button type="button" className="qr-close" onClick={onCancel} aria-label="Close">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </header>

        {error ? (
          <div className="qr-state">
            <p>{error}</p>
            <button type="button" className="qr-retry" onClick={() => setRetry((r) => r + 1)}>Try again</button>
          </div>
        ) : !data ? (
          <div className="qr-rail qr-rail--loading" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="qr-card qr-card--ghost" />)}
          </div>
        ) : (
          <div ref={railRef} className="qr-rail" role="listbox" aria-label="Readings" onScroll={onRailScroll}>
            {data.cards.map((c, i) => (
              <div
                key={`${c.reader.n}-${narratorLine(c)}`}
                className="qr-card"
                role="option"
                aria-selected={i === active}
                data-active={i === active ? "true" : "false"}
                data-differs={c.differs ? "true" : "false"}
                onClick={() => onPick(c, data.verseKey)}
              >
                <div className="qr-card-head">
                  <div>
                    <div className="qr-reader">{c.reader.en}</div>
                    <div className="qr-narr">{narratorLine(c)}</div>
                  </div>
                  <div className="qr-reader-ar" lang="ar">{c.reader.ar}</div>
                </div>
                <div className="qr-card-body">
                  <QiraatText segs={c.segs} size={c.segs.length > 45 ? "md" : "lg"} notes={false} />
                </div>
                <QiraatNotes segs={c.segs} className="qr-card-notes" />
                <div className="qr-card-foot">
                  <span className="qr-verdict">{c.differs ? "Differs from Ḥafṣ" : "As Ḥafṣ reads it"}</span>
                  {c.differs && c.audio && (
                    <button
                      type="button"
                      className="qr-listen"
                      data-playing={playing === i ? "true" : "false"}
                      onClick={(e) => { e.stopPropagation(); play(i, c.audio!); }}
                    >
                      {playing === i ? "Stop" : "Listen"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {data && (
          <div className="qr-dots" aria-hidden>
            {data.cards.map((c, i) => (
              <button key={i} type="button" tabIndex={-1} className="qr-dot" data-active={i === active ? "true" : "false"} data-differs={c.differs ? "true" : "false"} onClick={() => goTo(i)} />
            ))}
          </div>
        )}
        <p className="qr-credit">Readings from Quranpedia</p>
      </div>
    </div>,
    document.body,
  );
}
