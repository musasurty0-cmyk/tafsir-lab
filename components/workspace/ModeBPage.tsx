"use client";

/**
 * ModeBPage — Mushaf canvas mode (Phase 7 / Phase 9).
 *
 * Notes are now fully controlled: the parent (WorkspacePageView) owns
 * the notes array and passes update/delete callbacks down.
 *
 * Split-view additions (Phase 9):
 *   onAyahSelect   — fired whenever the user opens FocusAnnotation for a
 *                    word or ayah-end; lets Mode A highlight that verse.
 *   scrollToNoteId — when set, the canvas viewport animates to bring that
 *                    note into view (driven by Mode A note-card click).
 */

import {
  useCallback, useEffect, useLayoutEffect, useMemo,
  useRef, useState,
} from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Link2, Minus, Plus, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { pushWithSplash } from "@/lib/nav-splash";
import { useArabicWords, useMorph, usePageWords } from "./arabic/useArabicWords";
import WordAnalysis from "./arabic/WordAnalysis";
import { isTypingTarget } from "@/lib/is-typing";

const HINT_KEY        = "tl-word-tap-hint-dismissed";
/** Whether pressing into an ayah shows it in the page or alone. */
const AYAH_VIEW_KEY   = "tl-ayah-view";
const AYAH_ALONE_MAX_ZOOM = 2.5;
/** How much larger the Mushaf header's controls may be drawn (see --ui-boost). */
const MUSHAF_UI_BOOST_MAX = 1.4;
/* The English under the ayah alone, in canvas units. Must match .ayah-alone-text. */
const AYAH_ALONE_TEXT_WIDTH = 520;
const AYAH_ALONE_TEXT_GAP = 24;
/** The most the framing may enlarge the English to, in screen pixels. */
const AYAH_ALONE_TEXT_MAX_PX = 21;
const MUSHAF_PAGE_KEY = (pageId: string) => `tl-mushaf-page:${pageId}`;
/** Outside Study the page gets no Selections; one stable empty list keeps QCFMushafPage's memo. */
const NO_SEGMENTS: { id: string; name: string; startAyah: number; endAyah: number; color?: string | null }[] = [];
import type { Verse, Chapter, QCFVerse } from "@/lib/types";
import type { ProgressStatus } from "@/lib/services/progress.service";
import type { NoteData } from "./NoteCard";
import QCFMushafPage from "./QCFMushafPage";
import AnchoredNoteCard from "./AnchoredNoteCard";
import FreeTextBox, { CARET_OFFSET, TEXTBOX_DEFAULT_WIDTH } from "./FreeTextBox";
import { boardRoom } from "@/lib/collab/ink-client";
import { OpenSelectionPrompt, NameSelectionPrompt } from "./SelectionDialogs";
import SelectionList from "./SelectionList";
import ConnectionsPanel from "./ConnectionsPanel";
import { ayahKey, surahKey, selectionKey } from "@/lib/quran-objects";
import { textBoxOnPage } from "@/lib/canvas-scope";
import { plainTranslation } from "@/lib/quran-text";
export type Range = { start: number; end: number };
import DrawingCanvas, { type DrawTool, type DrawingCanvasHandle, type SaveState } from "./DrawingCanvas";
import CanvasToolRail, {
  DEFAULT_PEN_COLOR,
  DEFAULT_PEN_SIZE,
  DEFAULT_HIGHLIGHT_COLOR,
  DEFAULT_HIGHLIGHT_SIZE,
  DEFAULT_ERASER_SIZE,
  ERASER_SIZE_KEY,
  PEN_SIZE_KEY,
} from "./CanvasToolRail";

// ── Re-exported types ──────────────────────────────────────────────────────

export interface CanvasViewport { x: number; y: number; zoom: number; }

export interface PageUserPrefsData {
  pageId:         string;
  userId:         string;
  collapsedAyahs: number[];
  canvasViewport: CanvasViewport | null;
}

// ── Constants ─────────────────────────────────────────────────────────────

/* 0.3 was far too shallow to survey a page: a full study sheet never fitted on
   screen, which is the whole point of zooming out. 0.08 shows roughly a
   12x-wider area, enough for a large sheet to read as a thumbnail overview. */
const ZOOM_MIN             = 0.08;
const ZOOM_MAX             = 4;
const MUSHAF_CARD_WIDTH    = 720;
const VIEWPORT_DEBOUNCE_MS = 800;
const NOTE_GAP             = 40;

/* Wheel zoom. Zoom is exponential — each event multiplies by e^step — so a
   notch is a constant RATIO at any zoom level, and in/out are exact inverses.
   MAX_STEP caps a single event: a mouse reports deltaY≈100 per notch where a
   trackpad reports ~1-4, and without a cap one mouse notch crosses the entire
   zoom range in one go. */
const ZOOM_WHEEL_SENSITIVITY = 0.0015;
const ZOOM_WHEEL_MAX_STEP    = 0.18;
/** Ratio per click of the +/− buttons. */
const ZOOM_BUTTON_STEP       = 1.2;
/** How long the button/reset zoom glides for, in ms. */
const ZOOM_TWEEN_MS          = 180;
/** Study layer fade-out duration — must match --study-exit in globals.css. */
const STUDY_EXIT_MS          = 260;

/** Selection colours. Same family as the note palette, so Selections do not
 *  introduce a second colour language into the Mushaf. */
const SELECTION_COLORS = [
  "oklch(0.55 0.11 155)",
  "oklch(0.62 0.11 70)",
  "oklch(0.52 0.14 290)",
  "oklch(0.52 0.15 240)",
  "oklch(0.55 0.15 15)",
];

// ── Helpers ───────────────────────────────────────────────────────────────

function getOffsetRelativeTo(el: HTMLElement, ancestor: HTMLElement): { x: number; y: number } {
  let x = 0, y = 0;
  let cur: HTMLElement | null = el;
  while (cur && cur !== ancestor) { x += cur.offsetLeft; y += cur.offsetTop; cur = cur.offsetParent as HTMLElement | null; }
  return { x, y };
}

function clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }

// ── Keyboard → tool map ───────────────────────────────────────────────────

const TOOL_HOTKEYS: Record<string, DrawTool> = {
  h: "hand", p: "pen", l: "highlight", a: "arrow", e: "eraser", t: "text",
  s: "lasso",
};

// ── Props ──────────────────────────────────────────────────────────────────

interface Props {
  verses:           Verse[];
  pageId:           string;
  /** The sūrah's one Mushaf board (lib/services/mushaf-board): the page whose
   *  Mushaf ink and text boxes this channel shows and writes. Defaults to pageId. */
  mushafPageId?:    string;
  workspaceId:      string;
  surahNumber:      number;
  chapter:          Chapter;
  userPrefs:        PageUserPrefsData | null;
  personalProgress: Record<string, ProgressStatus>;
  groupProgress:    Record<string, { status: ProgressStatus; lastChangedBy: string }>;
  notes:            NoteData[];
  roomSocket?:      import("partysocket").default | null;
  onOpenTafsir:     (verseKey: string) => void;
  onNoteCreated?:   (note: NoteData) => void;
  onNoteUpdated:    (note: NoteData) => void;
  onNoteDeleted:    (noteId: string) => void;
  // Split-view sync
  onAyahSelect?:    (verseKey: string) => void;
  scrollToNoteId?:  string | null;
  /** Set only in an Arabic study workspace: words you know are coloured, an
   *  opened word's note space also shows its linguistic analysis, and the
   *  page can be practised. Absent everywhere else — Qurʾān study is as it was. */
  arabic?:          boolean;
  /** Private Mushaf boards (Workspace.privateBoards, the Youth Majlis cohort).
   *  Each member has their own board on this page, which only they write on;
   *  the shared board is the admins' to write on; admins can open anyone's.
   *  Absent in every other workspace, where the page has one board for all. */
  boards?:          BoardsInfo | null;
}

export interface BoardsInfo {
  me:       string;
  admin:    boolean;
  /** For admins: the members whose boards they can open. */
  students: { id: string; name: string }[];
}

// ── Component ─────────────────────────────────────────────────────────────

export default function ModeBPage({
  verses, pageId, mushafPageId: mushafPageIdProp, workspaceId, chapter,
  userPrefs,
  notes,
  roomSocket,
  onOpenTafsir,
  onNoteCreated,
  onNoteUpdated,
  onNoteDeleted,
  onAyahSelect,
  scrollToNoteId,
  arabic = false,
  boards = null,
}: Props) {

  /* ── Boards ─────────────────────────────────────────────────────────────
     "shared", or the id of whoever's own board is open. A student starts on
     their own board, the one they can write on; an organiser on the shared
     one. The ink of a person's board is its own room (boardRoom), with no
     live socket: strokes broadcast on the page's socket reach everyone on
     the page, and a private board's must not. */
  const [board, setBoard] = useState<string>(() => (boards && !boards.admin ? boards.me : "shared"));
  /* One Mushaf per sūrah: every channel reads and writes the board page's ink
     and Mushaf text boxes, so a new channel never opens on a blank Mushaf. */
  const mushafPageId = mushafPageIdProp ?? pageId;
  const inkRoom = !boards || board === "shared" ? mushafPageId : boardRoom(mushafPageId, board);
  const boardReadOnly = !!boards && (board === "shared" ? !boards.admin : board !== boards.me);
  // Text on the Mushaf belongs to the shared board, and only admins add it.
  const boardText = !boards || (board === "shared" && boards.admin);
  const showTextBoxes = !boards || board === "shared";
  /* What marks a word or āyah as written on. The Mushaf's text boxes are the
     shared board's: on anyone's own board they are not shown, so they must
     not colour its words, nor open a word as if it held something. Only that
     board's own ink does (strokeAnchors). */
  const boardNotes = useMemo(() => (showTextBoxes ? notes : []), [showTextBoxes, notes]);

  /* ── Segments ──────────────────────────────────────────────────────────
     A drag across ayat produces `range`; releasing it raises the contextual
     bar. Saved segments are fetched per surah and drawn as margin markers. */
  const [range,      setRange]      = useState<Range | null>(null);
  const [rangeBar,   setRangeBar]   = useState<{ x: number; y: number } | null>(null);
  const [segments,   setSegments]   = useState<{ id: string; name: string; startAyah: number; endAyah: number; color?: string | null }[]>([]);
  const [activeSegment, setActiveSegment] = useState<string | null>(null);
  const [segBusy,    setSegBusy]    = useState(false);
  /* The Selection currently open as a whiteboard. `unnamed` drives the naming
     step: it is set only for a Selection created in THIS session, so an
     existing one closes straight back to the Mushaf. */
  const [session,  setSession]  = useState<{ id: string; range: Range; unnamed: boolean } | null>(null);
  const [naming,   setNaming]   = useState(false);
  const [listOpen, setListOpen] = useState(false);
  /* Set when a tap lands on overlapping Selections: the tap alone does not
     say which one is meant, so the user picks. */
  /* A tap inside a saved Selection: which Selections cover it, and the word
     or āyah tapped, so the chooser can offer all of them. */
  const [chooser,  setChooser]  = useState<{ ids: string[]; at: { verseKey: string; wordPos: number | null } } | null>(null);
  /* The object whose Connections are on screen. A Connection is stored once,
     so this panel is how the SAME record becomes visible from whichever end
     the user happens to be studying. */
  const [connFor,  setConnFor]  = useState<string | null>(null);
  const [connCounts, setConnCounts] = useState<Record<string, number>>({});

  const surahNo = chapter.id;

  const loadSegments = useCallback(() => {
    fetch(`/api/workspaces/${workspaceId}/segments?surah=${surahNo}`)
      .then((r) => (r.ok ? r.json() : { segments: [] }))
      .then((d) => setSegments(d.segments ?? []))
      .catch(() => {});
  }, [workspaceId, surahNo]);

  useEffect(() => { loadSegments(); }, [loadSegments]);

  /* Committed on pointer-up: only then is the bar raised, so it does not
     chase the cursor mid-drag. Anchored to the pointer's last position. */
  const handleRangeChange = useCallback((sel: Range | null, committed: boolean) => {
    setRange(sel);
    if (!committed) { setRangeBar(null); return; }
    if (!sel) return;
    const el = ayahRefs.current.get(sel.end) ?? ayahRefs.current.get(sel.start);
    const r  = el?.getBoundingClientRect();
    setRangeBar(r ? { x: r.left + r.width / 2, y: r.bottom } : null);
  }, []);

  const dismissRange = useCallback(() => { setRange(null); setRangeBar(null); }, []);



  /** Leave a Selection's whiteboard. A brand-new one must be named first;
   *  one that already has a name simply closes, because the work is already
   *  identifiable and re-asking every time would be noise. */
  const closeSelection = useCallback(() => {
    if (session?.unnamed) { setNaming(true); return; }
    setSession(null);
    setNaming(false);
    setFocusAnchor(null);
  }, [session]);

  const renameSelection = useCallback((id: string, name: string) => {
    setSegBusy(true);
    fetch(`/api/workspaces/${workspaceId}/segments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        if (d.segment) {
          setSegments((prev) => prev.map((x) => (x.id === id ? { ...x, ...d.segment } : x)));
        }
        setNaming(false);
        setSession(null);
        setFocusAnchor(null);
      })
      .catch(() => {})
      .finally(() => setSegBusy(false));
  }, [workspaceId]);

  /** Rename from the browser. Unlike the naming screen this does not end a
   *  session — the user is managing a list, not finishing a piece of work. */
  const renameSelectionInPlace = useCallback((id: string, name: string) => {
    setSegments((prev) => prev.map((x) => (x.id === id ? { ...x, name } : x)));
    fetch(`/api/workspaces/${workspaceId}/segments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).catch(() => {});
  }, [workspaceId]);

  /** Delete from the browser. The server detaches any notes rather than
   *  cascading, so writing survives the grouping being removed. */
  const deleteSelection = useCallback((id: string) => {
    setSegments((prev) => prev.filter((x) => x.id !== id));
    if (activeSegment === id) setActiveSegment(null);
    if (session?.id === id) { setSession(null); setFocusAnchor(null); }
    fetch(`/api/workspaces/${workspaceId}/segments/${id}`, { method: "DELETE" })
      .catch(() => {});
  }, [workspaceId, activeSegment, session]);

  /** Explicit discard. Only reachable behind a confirmation, and only for a
   *  Selection that was never named — an established one is never destroyed
   *  by a close gesture. */
  const discardSelection = useCallback((id: string) => {
    setSegBusy(true);
    fetch(`/api/workspaces/${workspaceId}/segments/${id}`, { method: "DELETE" })
      .then(() => {
        setSegments((prev) => prev.filter((x) => x.id !== id));
        setNaming(false);
        setSession(null);
        setActiveSegment(null);
        setFocusAnchor(null);
      })
      .catch(() => {})
      .finally(() => setSegBusy(false));
  }, [workspaceId]);

  /** Change a Selection's colour from inside its session — the tint on the
   *  Mushaf updates as soon as the request lands. */
  const recolourSelection = useCallback((id: string, color: string) => {
    setSegments((prev) => prev.map((x) => (x.id === id ? { ...x, color } : x)));
    fetch(`/api/workspaces/${workspaceId}/segments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ color }),
    }).catch(() => {});
  }, [workspaceId]);



  /** Open a Segment's note layer. Segments are note targets in their own
   *  right, so this is the segment equivalent of tapping a word or ayah. */
  const openSegment = useCallback((seg: { id: string; name: string; startAyah: number; endAyah: number }) => {
    setSession({
      id: seg.id,
      range: { start: seg.startAyah, end: seg.endAyah },
      // Only a Selection with no name yet needs naming when it closes.
      unnamed: !(seg.name || "").trim(),
    });
    setListOpen(false);
    setActiveSegment(seg.id);
    setStudyMode((on) => {
      if (!on) requestAnimationFrame(() => requestAnimationFrame(() => setStudyVisible(true)));
      return true;
    });
    setFocusAnchor({
      // verseKey points at the segment's first ayah so the camera and any
      // ayah-scoped lookups still have somewhere concrete to go.
      verseKey:     `${surahNo}:${seg.startAyah}`,
      wordPos:      null,
      segmentId:    seg.id,
      segmentLabel: `${seg.name} · ${seg.startAyah}–${seg.endAyah}`,
    });
    dismissRange();
  }, [surahNo, dismissRange]);

  const createSegment = useCallback((
    input: { name: string; description?: string; color?: string },
    onDone?: (seg: { id: string; name: string; startAyah: number; endAyah: number }) => void,
  ) => {
    if (!range) return;
    setSegBusy(true);
    fetch(`/api/workspaces/${workspaceId}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        surahNumber: surahNo,
        startAyah:   range.start,
        endAyah:     range.end,
        ...input,
      }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        if (d.segment) {
          setSegments((prev) =>
            prev.some((s) => s.id === d.segment.id) ? prev : [...prev, d.segment]);
          setActiveSegment(d.segment.id);
          onDone?.(d.segment);
        }
        dismissRange();
      })
      .catch(() => {})
      .finally(() => setSegBusy(false));
  }, [range, workspaceId, surahNo, dismissRange]);

  // ── Focus annotation state ────────────────────────────────────────────
  /* The anchor a placed note attaches to. `segmentId` makes a Segment a
     first-class note target alongside word and ayah, rather than segment
     notes needing a parallel mechanism. */
  const [focusAnchor, setFocusAnchor] = useState<{
    verseKey:   string;
    wordPos:    number | null;
    segmentId?: string;
    segmentLabel?: string;
  } | null>(null);

  // ── Word-tap hint chip ────────────────────────────────────────────────
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    if (!localStorage.getItem(HINT_KEY)) setShowHint(true);
  }, []);
  function dismissHint() {
    setShowHint(false);
    localStorage.setItem(HINT_KEY, "1");
  }

  // ── Mushaf page navigation ────────────────────────────────────────────
  // availablePages contains only pages that have at least one verse from
  // THIS surah — so navigation never lands on a page with no surah content.
  const availablePages = useMemo(() => {
    const seen = new Set<number>();
    const pages: number[] = [];
    for (const v of verses) {
      if (v.page_number && !seen.has(v.page_number)) {
        seen.add(v.page_number);
        pages.push(v.page_number);
      }
    }
    return pages.sort((a, b) => a - b);
  }, [verses]);

  const [currentMushafahPage, setCurrentMushafahPage] = useState<number>(
    () => chapter.pages[0],
  );

  // Sync from localStorage once on mount, and validate against available pages
  useEffect(() => {
    const stored = localStorage.getItem(MUSHAF_PAGE_KEY(mushafPageId));
    if (stored) {
      const n = Number(stored);
      if (!isNaN(n)) { setCurrentMushafahPage(n); return; }
    }
    setCurrentMushafahPage(chapter.pages[0]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // If stored page is outside this chapter's range, fall back to first page
  useEffect(() => {
    if (availablePages.length > 0 && !availablePages.includes(currentMushafahPage)) {
      setCurrentMushafahPage(availablePages[0]);
    }
  }, [availablePages, currentMushafahPage]);

  const pageVerses = useMemo(
    () => verses.filter((v) => v.page_number === currentMushafahPage),
    [verses, currentMushafahPage],
  );

  const pageAyahSet = useMemo(
    () => new Set(pageVerses.map((v) => v.verse_number)),
    [pageVerses],
  );

  // Free text boxes live in canvas space, scoped to the Mushaf page they were
  // written on (see the render filter). anchorType "editor" boxes belong to the
  // Mode A freeform layer.
  // EXCLUSIVE layers: normal mode shows only page-level boxes; word/ayah
  // mode shows only that anchor's boxes (see textBoxVisible below).
  const canvasTextBoxes = useMemo(
    () => notes.filter((n) => n.noteType === "textbox" && n.anchorType !== "editor"),
    [notes],
  );

  // Show page-anchored notes only on the first page of the chapter
  // (free text boxes are rendered separately as FreeTextBox)
  const pageNotes = useMemo(
    () => notes.filter((n) => {
      if (n.noteType === "textbox") return false;
      if (n.anchorType === "page") return currentMushafahPage === availablePages[0];
      return n.ayahNumber != null && pageAyahSet.has(n.ayahNumber);
    }),
    [notes, pageAyahSet, currentMushafahPage, availablePages],
  );

  // ── Word highlight for notes (fix #7) ────────────────────────────────
  // Any word with at least one note gets a SOFT translucent highlight
  // (OneNote-style — no borders). Colours rotate in note-creation order
  // (first noted word yellow, next green, …) and are deterministic across
  // reloads. Only visibility-filtered notes reach this client, so the
  // highlight respects note visibility automatically.
  // Anchors that own at least one drawing stroke (reported by DrawingCanvas)
  const [strokeAnchors, setStrokeAnchors] = useState<Set<string>>(new Set());
  const [anchorCounts, setAnchorCounts] = useState<Map<string, number>>(new Map());

  const notedWordColors = useMemo<ReadonlyMap<string, string>>(() => {
    const PALETTE = [
      "oklch(0.9 0.15 95 / 0.5)",    // yellow
      "oklch(0.88 0.12 150 / 0.45)", // green
      "oklch(0.88 0.09 250 / 0.45)", // blue
      "oklch(0.88 0.1 310 / 0.4)",   // purple
      "oklch(0.9 0.12 60 / 0.45)",   // orange
    ];
    const map = new Map<string, string>();
    const add = (key: string) => {
      if (!map.has(key)) map.set(key, PALETTE[map.size % PALETTE.length]);
    };
    // Typed note cards anchored to words, in creation order
    boardNotes
      .filter((n) => n.anchorType === "word" && n.ayahNumber != null && n.wordPosition != null)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .forEach((n) => add(`${n.ayahNumber}:${n.wordPosition}`));
    // Drawing layers anchored to words ("w:{surah}:{ayah}:{pos}")
    for (const a of strokeAnchors) {
      const m = a.match(/^w:\d+:(\d+):(\d+)(?:\|alone)?$/);
      if (m) add(`${m[1]}:${m[2]}`);
    }
    return map;
  }, [boardNotes, strokeAnchors]);

  // Ayāt with annotation layers — the WHOLE ayah gets one soft blue wash
  // (every word + the end marker), so a noted ayah reads as a single unit.
  const notedEndColors = useMemo<ReadonlyMap<number, string>>(() => {
    const AYAH_WASH = "oklch(0.88 0.09 250 / 0.42)"; // soft blue
    const map = new Map<number, string>();
    for (const a of strokeAnchors) {
      const m = a.match(/^a:\d+:(\d+)(?:\|alone)?$/);
      if (m) {
        const ayah = Number(m[1]);
        if (!map.has(ayah)) map.set(ayah, AYAH_WASH);
      }
    }
    // Ayah-anchored textbox containers count too
    for (const n of boardNotes) {
      if (n.noteType === "textbox" && n.anchorType === "ayah" && n.ayahNumber != null && !map.has(n.ayahNumber)) {
        map.set(n.ayahNumber, AYAH_WASH);
      }
    }
    return map;
  }, [strokeAnchors, boardNotes]);

  /* Two ways into an ayah: in the page, with the rest of the surah around it
     (how it always opened), or the ayah alone. The choice is remembered, so
     whichever you use most is what the next press opens. */
  const [ayahView, setAyahView] = useState<"page" | "alone">("page");
  /** The remembered view, which every fresh opening starts from. */
  const prefViewRef = useRef<"page" | "alone">("page");
  useEffect(() => {
    try { if (localStorage.getItem(AYAH_VIEW_KEY) === "alone") { setAyahView("alone"); prefViewRef.current = "alone"; } } catch {}
  }, []);
  /* Set when an ayah or word is opened, until its view is settled: the
     visitor's own choice settles it, and so does finding writing. */
  const autoViewRef = useRef<string | null>(null);
  const chooseAyahView = useCallback((v: "page" | "alone") => {
    autoViewRef.current = null;
    prefViewRef.current = v;
    setAyahView(v);
    try { localStorage.setItem(AYAH_VIEW_KEY, v); } catch {}
  }, []);
  /* A Selection spans several ayāt, so "alone" applies to an ayah or a word's
     ayah, never to a Selection. */
  const isolateAyah = focusAnchor && !focusAnchor.segmentId && ayahView === "alone"
    ? Number(focusAnchor.verseKey.split(":")[1])
    : null;
  /* The English under the ayah alone: on the canvas, in canvas units, so it
     pans and zooms with the Arabic and ink put on it stays on the same words.
     The same size on every device for that reason, and about as wide as a
     line of the Mushaf. Its place comes from the glyphs, measured when the
     ayah is framed. */
  const aloneText = useMemo(() => {
    if (isolateAyah == null || !focusAnchor) return "";
    return plainTranslation(verses.find((v) => v.verse_key === focusAnchor.verseKey)?.translations?.[0]?.text);
  }, [isolateAyah, focusAnchor, verses]);
  const aloneTextRef = useRef<HTMLParagraphElement>(null);
  const [aloneTextAt, setAloneTextAt] = useState<{ left: number; top: number } | null>(null);

  // ── Annotation-layer session ───────────────────────────────────────────
  /* Anchor keys: "w:{verseKey}:{wordPos}" for words, "a:{verseKey}" for ayahs,
     "s:{id}" for a Selection. A Selection's whiteboard is therefore the SAME
     whiteboard system an ayah already uses — the anchor key is the canvas
     identity, so no separate document store or engine was needed. */
  const activeAnchorKey = focusAnchor
    ? (focusAnchor.segmentId
        ? `s:${focusAnchor.segmentId}`
        : focusAnchor.wordPos != null
        ? `w:${focusAnchor.verseKey}:${focusAnchor.wordPos}`
        : `a:${focusAnchor.verseKey}`)
      /* The ayah alone is its own writing space. With the rest of the page
         hidden and the camera zoomed in, ink put down there sits where the
         neighbouring ayat are, so sharing a layer with the page view laid it
         over them. "|alone" keeps the two apart. */
      + (isolateAyah != null ? "|alone" : "")
    : null;

  const [cameraAnim, setCameraAnim] = useState(false);

  const openFocus = useCallback((verseKey: string, wordPos: number | null) => {
    // Tapping a word from Reading Mode is a request to study it, so bring the
    // workspace up with it rather than opening a note into a hidden layer.
    setStudyMode((on) => {
      if (!on) requestAnimationFrame(() => requestAnimationFrame(() => setStudyVisible(true)));
      return true;
    });
    // INTERACTION LOCK: while a layer is open, every other word/ayah tap is
    // ignored — exit is only through Done.
    setFocusAnchor((cur) => {
      if (cur) return cur;
      return { verseKey, wordPos };
    });
    // Signal Mode A to highlight this verse when in split view
    onAyahSelect?.(verseKey);
  }, [onAyahSelect]);

  const closeFocus = useCallback(() => setFocusAnchor(null), []);
  /** True while the open layer is moving to the next ayah, not opening afresh. */
  const steppingRef = useRef(false);

  /* The two views of an ayah (or word) are separate writing spaces, and which
     one opens is remembered per browser. A reader who writes in "Ayah alone"
     on an iPad and opens the same ayah on a laptop, where the browser still
     remembers "In page", found it blank: her writing looked gone, and was
     written again in the other space (28 Nov 2026: 13 ayat of one reader's
     al-Baqarah held ink in both, e.g. 429 strokes alone and 1 in the page).
     So an opening shows the view that HAS writing when the remembered one is
     empty, without changing what is remembered, and the switch marks the
     other view when it holds writing as well.
     13 Dec 2026: the same reader again, with 26 ayat now written in both (2:255:
     1,807 strokes alone, 127 in the page). Opened in the smaller one, most of
     her writing looked gone. So when both hold writing, the opening shows the
     one with MORE of it (strokes, and a text box counted as 20). */
  const layerKey = useCallback((a: { verseKey: string; wordPos: number | null }) =>
    a.wordPos != null ? `w:${a.verseKey}:${a.wordPos}` : `a:${a.verseKey}`, []);
  const layerHasWork = useCallback((base: string, view: "page" | "alone") => {
    if (strokeAnchors.has(view === "alone" ? `${base}|alone` : base)) return true;
    return boardNotes.some((n) => {
      if (n.surahNumber == null || n.ayahNumber == null) return false;
      const key = n.anchorType === "ayah" ? `a:${n.surahNumber}:${n.ayahNumber}`
        : n.anchorType === "word" && n.wordPosition != null ? `w:${n.surahNumber}:${n.ayahNumber}:${n.wordPosition}`
        : null;
      return key === base && (n.layerView ?? null) === (view === "alone" ? "alone" : null);
    });
  }, [strokeAnchors, boardNotes]);
  const layerWeight = useCallback((base: string, view: "page" | "alone") => {
    const strokes = anchorCounts.get(view === "alone" ? `${base}|alone` : base) ?? 0;
    const boxes = boardNotes.filter((n) => {
      if (n.surahNumber == null || n.ayahNumber == null) return false;
      const key = n.anchorType === "ayah" ? `a:${n.surahNumber}:${n.ayahNumber}`
        : n.anchorType === "word" && n.wordPosition != null ? `w:${n.surahNumber}:${n.ayahNumber}:${n.wordPosition}`
        : null;
      return key === base && (n.layerView ?? null) === (view === "alone" ? "alone" : null);
    }).length;
    return strokes + boxes * 20;
  }, [anchorCounts, boardNotes]);

  const openedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!focusAnchor || focusAnchor.segmentId) { openedRef.current = null; autoViewRef.current = null; return; }
    const base = layerKey(focusAnchor);
    if (openedRef.current !== base) {
      openedRef.current = base;
      /* A fresh opening may choose its view; stepping ayah by ayah in the
         ayah alone keeps the reader where they are. */
      autoViewRef.current = steppingRef.current ? null : base;
      /* Each opening starts from the remembered view, not from wherever the
         last ayah was switched to because its writing was there. */
      if (autoViewRef.current && ayahView !== prefViewRef.current) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAyahView(prefViewRef.current);
        return;
      }
    }
    if (autoViewRef.current !== base) return;
    const other = ayahView === "alone" ? "page" : "alone";
    if (layerHasWork(base, ayahView)) {
      autoViewRef.current = null;
      // both hold writing: open where most of it is
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (layerWeight(base, other) > layerWeight(base, ayahView)) setAyahView(other);
      return;
    }
    /* Strokes arrive a moment after the layer opens, so this waits for them
       rather than deciding on an empty first look. */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (layerHasWork(base, other)) { autoViewRef.current = null; setAyahView(other); }
  }, [focusAnchor, ayahView, layerKey, layerHasWork, layerWeight]);
  const otherViewHasWork = (view: "page" | "alone") =>
    !!focusAnchor && !focusAnchor.segmentId && ayahView !== view && layerHasWork(layerKey(focusAnchor), view);


  // Entering a layer: smooth-animate the camera back to the centred page
  // (never restore old zoom/pan) and auto-activate the Pen.
  useEffect(() => {
    if (!focusAnchor || steppingRef.current) return;
    setTool("pen");
    const next: CanvasViewport = homeView();
    setCameraAnim(true);
    setViewport(next);
    patchViewport(next);
    const t = setTimeout(() => setCameraAnim(false), 380);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusAnchor]);

  // ── QCF page data (fetched client-side when the page changes) ─────────
  // Fix #1 — surah page filtering: the page API returns ALL verses on a
  // Mushaf page (potentially from multiple surahs). We filter to only the
  // current chapter so that border pages show only this surah's content.
  const [qcfVerses,  setQcfVerses]  = useState<QCFVerse[]>([]);
  const [qcfLoading, setQcfLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setQcfLoading(true);
    setQcfVerses([]);

    /* ?v=2: pages assembled from their own words (lib/mushaf-page). Browsers
       hold the old, mis-assembled responses for up to a day, so the URL moves
       rather than waiting them out. */
    fetch(`/api/quran/page/${currentMushafahPage}?v=2`)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      })
      .then((data: { verses?: QCFVerse[] }) => {
        if (!cancelled) {
          // Keep only verses that belong to this surah (fix #1)
          const surahPrefix = `${chapter.id}:`;
          const filtered = (data.verses ?? []).filter(
            (v) => v.verse_key.startsWith(surahPrefix),
          );
          setQcfVerses(filtered);
          setQcfLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setQcfLoading(false);
      });

    return () => { cancelled = true; };
  // chapter.id is stable per workspace page — safe to include
  }, [currentMushafahPage, chapter.id]);

  // ── Arabic study only ─────────────────────────────────────────────────
  const router = useRouter();
  const { byLemma, addWord } = useArabicWords(workspaceId, arabic);
  const morph = useMorph(chapter.id, arabic);
  const pageWords = usePageWords(qcfVerses, morph, byLemma);
  const [colourWords, setColourWords] = useState(true);
  useEffect(() => {
    if (!arabic) return;
    // A preference kept in this browser, so it can only be read here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { if (localStorage.getItem("tl-arabic-quran-colour") === "off") setColourWords(false); } catch { /* private mode */ }
  }, [arabic]);
  const toggleColourWords = () => setColourWords((v) => {
    try { localStorage.setItem("tl-arabic-quran-colour", v ? "off" : "on"); } catch { /* private mode */ }
    return !v;
  });

  // ── Viewport ──────────────────────────────────────────────────────────
  const [viewport, setViewport] = useState<CanvasViewport>(() => ({
    x:    userPrefs?.canvasViewport?.x    ?? 40,
    y:    userPrefs?.canvasViewport?.y    ?? 40,
    zoom: userPrefs?.canvasViewport?.zoom ?? 1,
  }));
  const viewportRef = useRef(viewport);
  useEffect(() => { viewportRef.current = viewport; }, [viewport]);

  // ── Centering helper (fix #2) ─────────────────────────────────────────
  // Returns the viewport x that centres the Mushaf card (720 px wide) in
  // the canvas container, with at least 20 px padding on each side.
  const centeredX = useCallback((zoom = 1) => {
    const el = containerRef.current;
    const containerW = el ? el.getBoundingClientRect().width : 800;
    return Math.max(20, Math.round((containerW - MUSHAF_CARD_WIDTH * zoom) / 2));
  }, []);

  /* The page, whole and centred: 100%, or as near it as the board's width
     allows. A phone's board is under 400px and the page is 720, so "100%,
     centred" left most of it off the right edge, and the reader had to find
     the zoom-out button before reading a word. Lower on a narrow screen, so
     the page clears the view switch and the study bar stacked in the corner,
     which take the full width there. */
  const homeView = useCallback((): CanvasViewport => {
    const el = containerRef.current;
    const w = el ? el.getBoundingClientRect().width : 800;
    const zoom = Math.min(1, Math.max(ZOOM_MIN, (w - 24) / MUSHAF_CARD_WIDTH));
    if (zoom === 1) return { x: centeredX(1), y: 40, zoom: 1 };
    return { x: Math.round((w - MUSHAF_CARD_WIDTH * zoom) / 2), y: w < 720 ? 128 : 60, zoom };
  }, [centeredX]);

  /** The home view last set without the reader asking (see the resize effect). */
  const homeSetRef = useRef<CanvasViewport | null>(null);

  // Centre the page on first load, unless there is a saved view that still
  // fits this screen. One saved on a desktop is per page, not per device, and
  // at 100% it would open a phone with the page hanging off the edge.
  useLayoutEffect(() => {
    const saved = userPrefs?.canvasViewport;
    const w = containerRef.current?.getBoundingClientRect().width ?? 800;
    if (saved && MUSHAF_CARD_WIDTH * saved.zoom <= w) return; // honour saved position
    const home = homeView();
    homeSetRef.current = home;
    setViewport(home);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run once after first paint

  /* The board's width can change under a view nobody has touched yet: Split
     opening with the sidebar still sliding away, a window resized, an iPad
     turned. A home view computed for the narrower board stayed at its small
     zoom, so it follows the width until the reader pans or zooms. */
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const was = homeSetRef.current, v = viewportRef.current;
      if (!was || v.x !== was.x || v.y !== was.y || v.zoom !== was.zoom) { homeSetRef.current = null; return; }
      const home = homeView();
      homeSetRef.current = home;
      setViewport(home);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [homeView]);

  // ── Drawing tool + per-tool colour/width settings ────────────────────
  const [tool,     setTool]     = useState<DrawTool>("hand");
  const [penColor, setPenColor] = useState(DEFAULT_PEN_COLOR);
  const [penSize,  setPenSizeState] = useState(DEFAULT_PEN_SIZE);
  const [hlColor,  setHlColor]  = useState(DEFAULT_HIGHLIGHT_COLOR);
  const [hlSize,   setHlSize]   = useState(DEFAULT_HIGHLIGHT_SIZE);
  const [canUndo, setCanUndo]   = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [canRedo, setCanRedo]   = useState(false);
  const drawingRef              = useRef<DrawingCanvasHandle>(null);

  // Native touch handlers are registered once — they read the tool via ref.
  const toolRef = useRef(tool);
  useEffect(() => { toolRef.current = tool; }, [tool]);

  /* Pen width — remembered across sessions, same contract as the eraser.
     Without this the size reset to the default on every mount, so a chosen
     width never survived a mode change or a page reload. A stored value is
     honoured; only a first-time user starts at DEFAULT_PEN_SIZE. */
  useEffect(() => {
    const v = Number(localStorage.getItem(PEN_SIZE_KEY));
    if (v >= 0.25 && v <= 14) setPenSizeState(v);
  }, []);
  const setPenSize = useCallback((s: number) => {
    setPenSizeState(s);
    try { localStorage.setItem(PEN_SIZE_KEY, String(s)); } catch { /* ignore */ }
  }, []);

  // Eraser radius (screen px) — remembered across sessions.
  const [eraserSize, setEraserSizeState] = useState(DEFAULT_ERASER_SIZE);
  useEffect(() => {
    const v = Number(localStorage.getItem(ERASER_SIZE_KEY));
    if (v >= 6 && v <= 60) setEraserSizeState(v);
  }, []);
  const setEraserSize = useCallback((s: number) => {
    setEraserSizeState(s);
    try { localStorage.setItem(ERASER_SIZE_KEY, String(s)); } catch { /* ignore */ }
  }, []);

  // Active stroke params forwarded to DrawingCanvas
  const strokeColor = tool === "highlight" ? hlColor : penColor;
  const strokeWidth = tool === "highlight" ? hlSize : penSize; // arrow inherits pen width

  /* ── Reading Mode ↔ Study Mode ────────────────────────────────────────────
     A surah always OPENS as a Mushaf: no rail, no ink, no note cards, nothing
     to click. The study layer is opt-in via the surah title and dismissed via
     Done. This is deliberately NOT persisted — "always open in Reading Mode"
     is the point, so a stale flag must never carry a workspace back in.

     `studyMode` drives interactivity; `studyVisible` drives the fade, and
     trails it by a frame on entry and by the animation length on exit, so the
     layer is mounted while it animates out. Nothing is unmounted early —
     annotations are only ever hidden, never destroyed. */
  const [studyMode,    setStudyMode]    = useState(false);
  const [studyVisible, setStudyVisible] = useState(false);

  const enterStudy = useCallback(() => {
    setStudyMode(true);
    // Mount inert, then flip to visible next frame so the CSS transition runs.
    requestAnimationFrame(() => requestAnimationFrame(() => setStudyVisible(true)));
  }, []);

  /* Ctrl+X opens the Selection list — but Ctrl+X is Cut, so it is only taken
     when the user is demonstrably NOT editing text. Anything editable keeps
     the shortcut: inputs, textareas, contenteditable (which covers every
     TipTap surface and canvas text container), and any live text selection
     the user may be about to cut. */
  useEffect(() => {
    if (!studyMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "x") return;

      const el = document.activeElement as HTMLElement | null;
      const editable =
        !!el && (
          el.isContentEditable ||
          el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          !!el.closest?.('[contenteditable="true"], input, textarea')
        );
      if (editable) return;                       // Cut, untouched

      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && String(sel).length > 0) return; // Cut, untouched

      e.preventDefault();
      setListOpen((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [studyMode]);

  const exitStudy = useCallback(() => {
    setStudyVisible(false);                     // fade out, still mounted
    setFocusAnchor(null);                       // close any open annotation layer
    setTool("hand");                            // no drawing tool armed on return
    window.setTimeout(() => setStudyMode(false), STUDY_EXIT_MS);
  }, []);

  /* The tour (TourBubble) opens Study Mode to show its tools, and leaves it
     when the visitor steps back to the plain Mushaf. */
  const studyModeRef = useRef(studyMode);
  useEffect(() => { studyModeRef.current = studyMode; }, [studyMode]);
  useEffect(() => {
    function onTourAction(e: Event) {
      const action = (e as CustomEvent<string>).detail;
      if (action === "study" && !studyModeRef.current) enterStudy();
      if (action === "leave-study" && studyModeRef.current) exitStudy();
      /* The tour asks the visitor to tap an āyah open, straight after asking
         them to draw. With the pen still out the tap would only draw a dot,
         so this step puts the hand back, and closes any āyah left open so
         the task can be done afresh on the way back. */
      if (action === "unfocus") { closeFocus(); setTool("hand"); }
    }
    window.addEventListener("tl-tour-action", onTourAction);
    return () => window.removeEventListener("tl-tour-action", onTourAction);
  }, [enterStudy, exitStudy, closeFocus]);

  /** The object currently being studied, as a Connection endpoint key. */
  const currentObjectKey = useCallback((): string => {
    if (focusAnchor?.segmentId) return selectionKey(focusAnchor.segmentId);
    if (focusAnchor) {
      const [sv, av] = focusAnchor.verseKey.split(":").map(Number);
      return ayahKey(sv, av);
    }
    return surahKey(surahNo);
  }, [focusAnchor, surahNo]);

  /* A quiet count, fetched for the open object only. Reading Mode never asks,
     so it can never show a Connection badge. */
  useEffect(() => {
    if (!studyMode) return;
    const key = currentObjectKey();
    if (connCounts[key] !== undefined) return;
    fetch(`/api/workspaces/${workspaceId}/connections?object=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : { connections: [] }))
      .then((d) => setConnCounts((prev) => ({ ...prev, [key]: (d.connections ?? []).length })))
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyMode, workspaceId, currentObjectKey]);

  // Leaving the page or switching surah always returns to a clean Mushaf.
  useEffect(() => {
    setStudyVisible(false);
    setStudyMode(false);
  }, [pageId]);

  // ── Free text box placement (text tool) ───────────────────────────────
  // Whiteboard-style OPTIMISTIC lifecycle: render a local temp container
  // instantly; the rich body persists it ON BLUR with its content via
  // onPersistTemp (keyAliasRef keeps the React key stable across the
  // temp→server swap so typed content is never lost). In word/ayah mode
  // the container belongs to the active annotation layer.
  const [freshTextBoxId, setFreshTextBoxId] = useState<string | null>(null);
  const keyAliasRef    = useRef<Map<string, string>>(new Map()); // serverId → tempId
  const tempAnchorsRef = useRef<Map<string, {
    anchorType: string; surahNumber?: number; ayahNumber?: number; wordPosition?: number;
  }>>(new Map());

  const placeTextBox = useCallback((wx: number, wy: number) => {
    const anchor = focusAnchor;
    const [surahStr, ayahStr] = (anchor?.verseKey ?? "").split(":");
    const anchorFields = anchor
      ? anchor.segmentId
        ? { anchorType: "segment", segmentId: anchor.segmentId }
        : anchor.wordPos != null
        ? { anchorType: "word", surahNumber: Number(surahStr), ayahNumber: Number(ayahStr), wordPosition: anchor.wordPos, ...(isolateAyah != null ? { layerView: "alone" } : {}) }
        : { anchorType: "ayah", surahNumber: Number(surahStr), ayahNumber: Number(ayahStr), ...(isolateAyah != null ? { layerView: "alone" } : {}) }
      /* A page-anchored box is anchored to the Page ROW — the whole surah — so
         it needs the Mushaf page recorded separately, or it shows up again on
         every other page of that surah. Anchored boxes (ayah/word/segment) are
         already scoped by their anchor, which lives on one page. */
      : { anchorType: "page", mushafPage: currentMushafahPage };

    const tempId = `temp-${crypto.randomUUID()}`;
    tempAnchorsRef.current.set(tempId, anchorFields);
    const temp: NoteData = {
      id: tempId,
      noteType: "textbox",
      anchorType: anchorFields.anchorType,
      surahNumber: (anchorFields as { surahNumber?: number }).surahNumber ?? null,
      ayahNumber:  (anchorFields as { ayahNumber?: number }).ayahNumber ?? null,
      wordPosition: (anchorFields as { wordPosition?: number }).wordPosition ?? null,
      /* Carried onto the OPTIMISTIC box, not just into tempAnchorsRef for the
         later POST. The layer filter matches on segmentId, so a temp without
         one was filtered out the instant it was created — the box was placed
         and then immediately hidden, which read as nothing happening. */
      segmentId: (anchorFields as { segmentId?: string }).segmentId ?? null,
      /* Same reason as segmentId above: the render filter matches on
         mushafPage, so a temp without one is hidden the moment it appears. */
      mushafPage: (anchorFields as { mushafPage?: number }).mushafPage ?? null,
      layerView: (anchorFields as { layerView?: string }).layerView ?? null,
      content: { type: "doc", content: [{ type: "paragraph" }] },
      color: null,
      offsetX: Math.round(wx - CARET_OFFSET.x), offsetY: Math.round(wy - CARET_OFFSET.y), // the caret, not the corner, at the click
      width: TEXTBOX_DEFAULT_WIDTH, height: null,
      isMinimized: false, zIndex: 1, isAdmin: false,
      createdAt: new Date().toISOString(),
      author: { id: "me", name: "You", avatarUrl: null },
    };
    onNoteCreated?.(temp);
    setFreshTextBoxId(tempId);
    setTool("hand"); // hand mode lets clicks reach the new box for editing
  }, [focusAnchor, isolateAyah, onNoteCreated]);

  // Persist a temp container (called by the rich body on blur, with content
  // and final position). Anchor fields were captured at placement time.
  const persistTextBoxTemp = useCallback((tempId: string, content: object, at: { x: number; y: number }) => {
    const anchorFields = tempAnchorsRef.current.get(tempId) ?? { anchorType: "page" };
    const post = () =>
      fetch(`/api/pages/${mushafPageId}/notes`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          noteType: "textbox",
          ...anchorFields,
          content,
          offsetX: Math.round(at.x),
          offsetY: Math.round(at.y),
          width:   TEXTBOX_DEFAULT_WIDTH,
        }),
      }).then((r) => (r.ok ? r.json() : null));

    const swap = (d: { note?: NoteData } | null) => {
      if (!d?.note) return false;
      keyAliasRef.current.set(d.note.id, tempId); // stable key across the swap
      tempAnchorsRef.current.delete(tempId);
      onNoteDeleted(tempId);
      onNoteCreated?.(d.note);
      setFreshTextBoxId((cur) => (cur === tempId ? d.note!.id : cur));
      return true;
    };

    post().then((d) => { if (!swap(d)) setTimeout(() => post().then(swap).catch(() => {}), 3000); })
          .catch(() => { /* temp stays visible */ });
  }, [mushafPageId, onNoteCreated, onNoteDeleted]);

  // Ref for the native touch handlers (stable effect) — a direct closure
  // would capture the mount-time focusAnchor and place boxes on the wrong
  // layer (same bug class as the stylus path in DrawingCanvas).
  const placeTextBoxRef = useRef(placeTextBox);
  useEffect(() => { placeTextBoxRef.current = placeTextBox; }, [placeTextBox]);

  const handleHistory = useCallback((u: boolean, r: boolean) => {
    setCanUndo(u);
    setCanRedo(r);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      /* Escape still works while typing — it exits the annotation layer — but
         nothing else may. The old check tested only INPUT and TEXTAREA, and
         every text container on this canvas is contenteditable, so typing a
         word containing h/p/l/a/e/t switched tools mid-sentence. */
      if (e.key === "Escape" && focusAnchor) { closeFocus(); return; }
      /* Save: ⌘/Ctrl + S. Checked before the typing guard so it also works
         from inside a text box, where the browser would otherwise offer to
         save the web page. */
      if (e.key === "s" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault(); void drawingRef.current?.saveNow(); return;
      }
      if (isTypingTarget(e)) return;
      // Tool shortcuts (no modifier)
      if (!e.metaKey && !e.ctrlKey) {
        const t = TOOL_HOTKEYS[e.key.toLowerCase()];
        if (t) { setTool(t); return; }
      }
      // Undo: ⌘/Ctrl + Z
      if (e.key === "z" && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        e.preventDefault(); drawingRef.current?.undo();
      }
      // Redo: ⌘/Ctrl + Shift + Z  or  ⌘/Ctrl + Y
      if ((e.key === "z" && (e.metaKey || e.ctrlKey) && e.shiftKey) ||
          (e.key === "y" && (e.metaKey || e.ctrlKey))) {
        e.preventDefault(); drawingRef.current?.redo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusAnchor, closeFocus]);

  // ── DOM refs for anchor engine ────────────────────────────────────────
  const innerRef      = useRef<HTMLDivElement>(null);
  const mushafCardRef = useRef<HTMLDivElement>(null);
  const ayahRefs      = useRef(new Map<number, HTMLElement>());
  const wordRefs      = useRef(new Map<string, HTMLElement>());

  const registerAyahRef = useCallback((ayahNum: number, el: HTMLElement | null) => {
    if (el) ayahRefs.current.set(ayahNum, el);
    else    ayahRefs.current.delete(ayahNum);
  }, []);

  const registerWordRef = useCallback((ayahNum: number, wordPos: number, el: HTMLElement | null) => {
    const key = `${ayahNum}:${wordPos}`;
    if (el) wordRefs.current.set(key, el);
    else    wordRefs.current.delete(key);
  }, []);

  // ── Note position resolution ──────────────────────────────────────────
  const [notePositions, setNotePositions] = useState<Map<string, { x: number; y: number }>>(new Map());

  function resolveNotePosition(note: NoteData): { x: number; y: number } | null {
    const inner = innerRef.current;
    if (!inner) return null;
    const cardW = mushafCardRef.current?.offsetWidth ?? MUSHAF_CARD_WIDTH;

    // Clamp offsetX: never behind Mushaf card, max 640 px to the right so
    // notes are reachable without extreme panning on initial load.
    const clampedOffsetX = clamp(note.offsetX ?? 0, 0, 640);
    const noteX = cardW + NOTE_GAP + clampedOffsetX;
    const oy    = note.offsetY ?? 0;

    if (note.anchorType === "page") return { x: noteX, y: Math.max(0, oy) };

    if (note.anchorType === "ayah" && note.ayahNumber != null) {
      const el = ayahRefs.current.get(note.ayahNumber);
      if (!el) return null;
      return { x: noteX, y: Math.max(0, getOffsetRelativeTo(el, inner).y + oy) };
    }

    if (note.anchorType === "word" && note.ayahNumber != null && note.wordPosition != null) {
      const wordEl = wordRefs.current.get(`${note.ayahNumber}:${note.wordPosition}`);
      if (!wordEl) return null;
      return { x: noteX, y: Math.max(0, getOffsetRelativeTo(wordEl, inner).y + oy) };
    }
    return null;
  }

  useLayoutEffect(() => {
    const positions = new Map<string, { x: number; y: number }>();
    for (const note of pageNotes) {
      const pos = resolveNotePosition(note);
      if (pos) positions.set(note.id, pos);
    }
    setNotePositions(positions);
     
  }, [pageNotes]);

  // ── Connector anchor points ───────────────────────────────────────────
  const anchorPoints = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const inner = innerRef.current;
    if (!inner) return map;
    const cardW = mushafCardRef.current?.offsetWidth ?? MUSHAF_CARD_WIDTH;

    for (const note of pageNotes) {
      if (!notePositions.has(note.id)) continue;
      if (note.anchorType === "page") { map.set(note.id, { x: cardW, y: (notePositions.get(note.id)?.y ?? 0) + 16 }); continue; }
      if (note.anchorType === "ayah" && note.ayahNumber != null) {
        const el = ayahRefs.current.get(note.ayahNumber);
        if (el) map.set(note.id, { x: cardW, y: getOffsetRelativeTo(el, inner).y + 8 });
      }
      if (note.anchorType === "word" && note.ayahNumber != null && note.wordPosition != null) {
        const wEl = wordRefs.current.get(`${note.ayahNumber}:${note.wordPosition}`);
        if (wEl) map.set(note.id, { x: cardW, y: getOffsetRelativeTo(wEl, inner).y + 8 });
      }
    }
    return map;
     
  }, [pageNotes, notePositions]);

  // ── Viewport persistence ──────────────────────────────────────────────
  const vDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const patchViewport = useCallback((vp: CanvasViewport) => {
    if (vDebounceRef.current) clearTimeout(vDebounceRef.current);
    vDebounceRef.current = setTimeout(() => {
      fetch(`/api/pages/${pageId}/prefs`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canvasViewport: vp }),
      }).catch(() => {});
    }, VIEWPORT_DEBOUNCE_MS);
  }, [pageId]);
  useEffect(() => () => { if (vDebounceRef.current) clearTimeout(vDebounceRef.current); }, []);

  /* Glide the viewport to a target instead of snapping. Used by the +/− and
     reset buttons; the wheel and pinch stay direct, because a tween on a
     continuous gesture reads as lag. */
  const tweenRef = useRef<number>(0);
  const tweenTo = useCallback((target: CanvasViewport, remember = true) => {
    if (tweenRef.current) cancelAnimationFrame(tweenRef.current);
    const from = viewportRef.current;
    const t0   = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ZOOM_TWEEN_MS);
      const e = 1 - Math.pow(1 - t, 3); // easeOutCubic
      setViewport({
        zoom: from.zoom + (target.zoom - from.zoom) * e,
        x:    from.x    + (target.x    - from.x)    * e,
        y:    from.y    + (target.y    - from.y)    * e,
      });
      if (t < 1) tweenRef.current = requestAnimationFrame(step);
      else { tweenRef.current = 0; if (remember) patchViewport(target); }
    };
    tweenRef.current = requestAnimationFrame(step);
  }, [patchViewport]);
  useEffect(() => () => { if (tweenRef.current) cancelAnimationFrame(tweenRef.current); }, []);

  /* Zoom by a ratio about the centre of the canvas, so the thing you are
     looking at stays put. Changing zoom alone pins the top-left corner and
     throws the content off to one side. */
  const zoomByStep = useCallback((ratio: number) => {
    const prev = viewportRef.current;
    const zoom = clamp(prev.zoom * ratio, ZOOM_MIN, ZOOM_MAX);
    const el   = containerRef.current;
    const cx   = el ? el.clientWidth  / 2 : 0;
    const cy   = el ? el.clientHeight / 2 : 0;
    const s    = zoom / prev.zoom;
    tweenTo({ zoom, x: cx - (cx - prev.x) * s, y: cy - (cy - prev.y) * s });
  }, [tweenTo]);

  // ── Page navigation callbacks (after patchViewport to avoid TDZ) ──────
  const goToPage = useCallback((p: number) => {
    setCurrentMushafahPage(p);
    localStorage.setItem(MUSHAF_PAGE_KEY(mushafPageId), String(p));
    setFocusAnchor(null);
    // Centre the new page (fix #2), at the reader's zoom. The ayah alone's zoom
    // is the framing's, and the next page would run off the screen at it.
    const z    = viewportRef.current.zoom;
    const next: CanvasViewport = isolateAyah != null ? homeView() : { x: centeredX(z), y: 40, zoom: z };
    setViewport(next);
    patchViewport(next);
  }, [pageId, patchViewport, centeredX, isolateAyah, homeView]);

  /* Frame the ayah when it is alone; put the page back when it is not. The
     ayah is measured from its own glyphs, so a two-word ayah and a
     half-page one both fill the view. Waits out the camera glide that
     opening a layer starts, or it would measure a page still in motion. */
  const prevIsolateRef = useRef<number | null>(null);
  const focusOpenedAtRef = useRef(0);
  /** The view last framed for the ayah alone, to tell whether the reader has moved. */
  const aloneFrameRef = useRef<CanvasViewport | null>(null);
  /** The ayah is on a page still loading; frame it when the page is laid out. */
  const aloneFramePendingRef = useRef(false);
  useEffect(() => {
    // A step has no opening glide to wait out.
    if (focusAnchor) focusOpenedAtRef.current = steppingRef.current ? 0 : performance.now();
    steppingRef.current = false;
  }, [focusAnchor]);
  const frameAlone = useCallback(() => {
    const ayah = prevIsolateRef.current;
    if (ayah == null) return;
    const el = containerRef.current;
    const card = mushafCardRef.current;
    if (!el || !card) return;
    const glyphs = card.querySelectorAll<HTMLElement>(`.qcf-glyph[data-ayah="${ayah}"]`);
    aloneFramePendingRef.current = !glyphs.length;
    if (!glyphs.length) return;
    const box = el.getBoundingClientRect();
    const vp  = viewportRef.current;
    let l = Infinity, tp = Infinity, r = -Infinity, b = -Infinity;
    glyphs.forEach((g) => {
      const q = g.getBoundingClientRect();
      l = Math.min(l, q.left); tp = Math.min(tp, q.top);
      r = Math.max(r, q.right); b = Math.max(b, q.bottom);
    });
    // Screen -> world, the same mapping the ink uses.
    const wl = (l - box.left - vp.x) / vp.zoom, wr = (r - box.left - vp.x) / vp.zoom;
    const wt = (tp - box.top - vp.y) / vp.zoom, wb = (b - box.top - vp.y) / vp.zoom;
    // Offset and client sizes ignore the camera, so these are canvas units.
    const text = aloneTextRef.current;
    const textW = text?.offsetWidth ?? 0, textH = text?.offsetHeight ?? 0;
    const gap = textH ? AYAH_ALONE_TEXT_GAP : 0;
    const ayahH = wb - wt, wholeH = ayahH + gap + textH;
    // Clear of the session chip above, and the turner and zoom below.
    const narrow = box.width < 720;
    const top = narrow ? 128 : 72, roomH = box.height - top - (narrow ? 150 : 96);
    const wholeW = Math.max(wr - wl, textW);
    const fitW = (box.width * 0.86) / wholeW;
    /* Capped at 2.5x: a two-word ayah would otherwise fill the screen at
       4x and leave no paper around it to write on. The English caps it too,
       or a short ayah's three words would come out as a headline. */
    const maxZoom = text ? Math.min(AYAH_ALONE_MAX_ZOOM, AYAH_ALONE_TEXT_MAX_PX / parseFloat(getComputedStyle(text).fontSize)) : AYAH_ALONE_MAX_ZOOM;
    let zoom = clamp(Math.min(fitW, roomH / wholeH), Math.min(0.7, fitW), maxZoom);
    /* The pen rail stands against the left edge: at mid-height when folded on
       a phone, from near the top in Split. Measured rather than assumed. If
       the ayah and its English would run under it, they shrink to fit beside
       it while they stay at reading size, and otherwise start from the top,
       which clears a phone's folded rail. */
    const rail = [...document.querySelectorAll<HTMLElement>(".canvas-tool-rail")].find((r) => r.offsetParent);
    const rq = rail?.getBoundingClientRect();
    const side = rq && rq.right > box.left && rq.left < box.left + box.width / 2 ? rq.right - box.left + 12 : 0;
    let fromTop = false;
    if (side && (box.width - wholeW * zoom) / 2 < side) {
      const beside = Math.min((box.width - 2 * side) / wholeW, roomH / wholeH, maxZoom);
      if (beside >= 1) zoom = beside;
      else fromTop = true;
    }
    if (text) setAloneTextAt({ left: (wl + wr) / 2 - AYAH_ALONE_TEXT_WIDTH / 2, top: wb + gap });
    const target: CanvasViewport = {
      zoom,
      x: box.width / 2 - ((wl + wr) / 2) * zoom,
      // Centred in the room there is, or from the top (see the rail above).
      // An ayah too long for the room also starts at the top, with the
      // English below for the reader to pan down to.
      y: top + (fromTop ? 0 : Math.max(0, (roomH - wholeH * zoom) / 2)) - wt * zoom,
    };
    aloneFrameRef.current = target;
    // Not remembered: this zoom is for the ayah, and the page opens at the reader's.
    tweenTo(target, false);
  }, [tweenTo]);
  useEffect(() => {
    const was = prevIsolateRef.current;
    prevIsolateRef.current = isolateAyah;
    if (isolateAyah == null) {
      setAloneTextAt(null);
      aloneFrameRef.current = null;
      /* Back to the page, however the view was left. The ayah's zoom was the
         framing's choice, not the reader's, and at that zoom the page runs off
         the screen. */
      if (was != null) tweenTo(homeView());
      return;
    }
    const sinceOpen = performance.now() - focusOpenedAtRef.current;
    const t = setTimeout(frameAlone, sinceOpen < 420 ? 420 - sinceOpen : 30);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isolateAyah]);
  /* The pane can change under the framed ayah: an iPad turned, a window
     resized, the sidebar closed. Reframe, unless the reader has moved it. */
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let t: ReturnType<typeof setTimeout>;
    const ro = new ResizeObserver(() => {
      const was = aloneFrameRef.current, v = viewportRef.current;
      if (!was || Math.abs(v.x - was.x) > 1 || Math.abs(v.y - was.y) > 1 || Math.abs(v.zoom - was.zoom) > 0.01) return;
      clearTimeout(t);
      t = setTimeout(frameAlone, 120);
    });
    ro.observe(el);
    return () => { clearTimeout(t); ro.disconnect(); };
  }, [frameAlone]);
  const onMushafLaidOut = useCallback(() => {
    if (aloneFramePendingRef.current) frameAlone();
  }, [frameAlone]);

  /* In the ayah alone the turner and the arrow keys go ayah by ayah, onto the
     next page when the ayah is there. The layer moves with them, so each ayah
     keeps its own ink, and the reader's tool and the open session carry on. */
  const stepAyah = useCallback((dir: 1 | -1) => {
    if (!focusAnchor || isolateAyah == null) return;
    const key = `${focusAnchor.verseKey.split(":")[0]}:${isolateAyah + dir}`;
    const verse = verses.find((v) => v.verse_key === key);
    if (!verse) return;
    steppingRef.current = true;
    setAloneTextAt(null);
    if (verse.page_number !== currentMushafahPage) {
      setCurrentMushafahPage(verse.page_number);
      localStorage.setItem(MUSHAF_PAGE_KEY(mushafPageId), String(verse.page_number));
    }
    setFocusAnchor({ verseKey: key, wordPos: null });
    onAyahSelect?.(key);
  }, [focusAnchor, isolateAyah, verses, currentMushafahPage, pageId, onAyahSelect]);

  /* Arabic study: arriving from a word's āyāt (?mpage=593&word=88:23:4) opens
     that page with the word's note space and analysis already open. Read once. */
  const deepLinked = useRef(false);
  useEffect(() => {
    if (!arabic || deepLinked.current || availablePages.length === 0) return;
    deepLinked.current = true;
    const q = new URLSearchParams(window.location.search);
    const p = Number(q.get("mpage"));
    // From the address bar, which only exists once the browser does.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p && availablePages.includes(p)) goToPage(p);
    const m = /^(\d+):(\d+):(\d+)$/.exec(q.get("word") ?? "");
    if (m && Number(m[1]) === chapter.id) openFocus(`${m[1]}:${m[2]}`, Number(m[3]));
  }, [arabic, availablePages, goToPage, openFocus, chapter.id]);

  const goToPrevPage = useCallback(() => {
    const idx = availablePages.indexOf(currentMushafahPage);
    if (idx > 0) goToPage(availablePages[idx - 1]);
  }, [availablePages, currentMushafahPage, goToPage]);

  const goToNextPage = useCallback(() => {
    const idx = availablePages.indexOf(currentMushafahPage);
    if (idx < availablePages.length - 1) goToPage(availablePages[idx + 1]);
  }, [availablePages, currentMushafahPage, goToPage]);

  /* ← and → turn the page, like a reader. Nothing else on the canvas uses
     them, and typing in a note or the editor keeps them for the caret. */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (isTypingTarget(e)) return;
      e.preventDefault();
      if (isolateAyah != null) stepAyah(e.key === "ArrowLeft" ? -1 : 1);
      else if (e.key === "ArrowLeft") goToPrevPage();
      else goToNextPage();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goToPrevPage, goToNextPage, isolateAyah, stepAyah]);

  // ── Scroll to note (split-view sync) ─────────────────────────────────
  const containerRef = useRef<HTMLDivElement>(null);

  /* The banner slot lives in TopBar, a sibling subtree, so it only exists
     after the first commit — hence state rather than a ref. */
  const [navSlot, setNavSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setNavSlot(document.getElementById("topbar-canvas-slot")); }, []);

  useEffect(() => {
    if (!scrollToNoteId) return;
    const pos = notePositions.get(scrollToNoteId);
    if (!pos) return;
    const container = containerRef.current;
    if (!container) return;
    const rect   = container.getBoundingClientRect();
    const z      = viewportRef.current.zoom;
    // Centre the note card (approx 140px half-width) in the canvas pane.
    const targetX = rect.width  / 2 - pos.x * z - 140;
    const targetY = rect.height / 2 - pos.y * z - 40;
    const next: CanvasViewport = { zoom: z, x: targetX, y: targetY };
    setViewport(next);
    patchViewport(next);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollToNoteId]);

  // ── Wheel zoom (hand tool only — prevents accidental zoom while drawing) ─
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    // Coalesce bursts of wheel events into one state update per frame. A
    // trackpad can emit events faster than React can render, and committing
    // each one turns a smooth gesture into a stutter.
    let raf = 0;
    let pending: CanvasViewport | null = null;

    function flush() {
      raf = 0;
      if (!pending) return;
      const next = pending;
      pending = null;
      setViewport(next);
      patchViewport(next);
    }

    /* Layer promotion, but only while the gesture is running. .qcf-page
       deliberately avoids will-change so glyphs re-render at native
       resolution — correct at rest, but it means every zoom frame
       re-rasterizes the whole page, which is what makes the gesture judder.
       Promoting for the duration and dropping it on idle buys smooth motion
       without leaving the text rasterized at a stale scale. */
    let idle = 0;
    function markZooming() {
      innerRef.current?.setAttribute("data-zooming", "true");
      window.clearTimeout(idle);
      idle = window.setTimeout(
        () => innerRef.current?.removeAttribute("data-zooming"),
        200,
      );
    }

    function onWheel(e: WheelEvent) {
      // Zoom is always available. It used to bail out whenever a drawing tool
      // was armed or a word layer was open — which is exactly when you most
      // want to zoom in, to place a highlight accurately. A wheel is not a
      // drawing gesture, so there is nothing to protect against here: the
      // pen only ever acts on pointer events.
      e.preventDefault();

      // deltaMode: 0 = pixels, 1 = lines, 2 = pages. Normalise to pixels so
      // one notch means the same thing across browsers.
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1;
      const step = clamp(
        e.deltaY * unit * ZOOM_WHEEL_SENSITIVITY,
        -ZOOM_WHEEL_MAX_STEP,
        ZOOM_WHEEL_MAX_STEP,
      );

      // Zoom from the pending value, not committed state — otherwise every
      // event in a burst computes off the same stale zoom and the gesture
      // stalls.
      const prev    = pending ?? viewportRef.current;
      const newZoom = clamp(prev.zoom * Math.exp(-step), ZOOM_MIN, ZOOM_MAX);

      // Keep the point under the cursor fixed.
      const rect  = el!.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const scale = newZoom / prev.zoom;
      pending = { zoom: newZoom, x: mx - (mx - prev.x) * scale, y: my - (my - prev.y) * scale };
      markZooming();
      if (!raf) raf = requestAnimationFrame(flush);
    }

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(idle);
      innerRef.current?.removeAttribute("data-zooming");
    };
    // No longer re-binds on tool/focus change — the handler reads neither.
  }, [patchViewport]);

  // ── Touch pan / pinch-zoom — native touch events ─────────────────────────
  //
  // DrawingCanvas calls touchstart.preventDefault() to block the iOS callout
  // and prevent browser gesture recognition from firing pointercancel mid-stroke.
  // That preventDefault also cancels pointer-event generation for touch input, so
  // we cannot use pointer events for touch panning — we use native touch events
  // instead, which still fire after preventDefault on a child element.

  useEffect(() => {
    const elOrNull = containerRef.current;
    if (!elOrNull) return;
    const el = elOrNull; // narrowed; closures below cannot see the earlier null-check

    // Local touch-point map (lives inside the effect, no stale-closure risk)
    const pts = new Map<number, { x: number; y: number }>();
    let panStart:   { tx: number; ty: number; vx: number; vy: number } | null = null;
    let pinchStart: { dist: number; zoom: number; worldX: number; worldY: number } | null = null;

    /* No momentum: the board stops the moment the finger lifts. A throw that
       coasted on (lib/glide, removed) kept the board moving after the reader
       had stopped, which they did not want. */

    function startPanFromPts() {
      if (pts.size !== 1) return;
      const [p] = pts.values();
      panStart = { tx: p.x, ty: p.y, vx: viewportRef.current.x, vy: viewportRef.current.y };
    }

    function startPinchFromPts() {
      if (pts.size < 2) return;
      const [a, b] = pts.values();
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const rect = el.getBoundingClientRect();
      const cx = (a.x + b.x) / 2 - rect.left;
      const cy = (a.y + b.y) / 2 - rect.top;
      const vp = viewportRef.current;
      pinchStart = { dist, zoom: vp.zoom, worldX: (cx - vp.x) / vp.zoom, worldY: (cy - vp.y) / vp.zoom };
    }

    // A touch on a button / role=button / link must NOT have preventDefault called —
    // that would kill the browser's click event and break tool-rail buttons and
    // Quran word taps.  We skip both preventDefault and pan-state setup for those.
    // Text containers and note cards handle their own touches too.
    function isInteractive(e: TouchEvent) {
      return !!(e.target as HTMLElement).closest(
        'button, a, input, select, textarea, [role="button"], .free-textbox, .anc-note',
      );
    }

    function ownsTouch(e: TouchEvent) {
      for (const t of e.changedTouches) if (pts.has(t.identifier)) return true;
      return false;
    }

    function onTouchStart(e: TouchEvent) {
      if (isInteractive(e)) return; // let click fire normally
      // A pen is drawing (flag set by DrawingCanvas's capture handlers) —
      // its Android compat-touches must never start a pan.
      if (el.dataset.penActive === "1") { e.preventDefault(); return; }
      // Apple Pencil on iOS 13+ fires touchType:"stylus" touch events alongside
      // its pointer events.  If we preventDefault here, the companion pointer
      // event (pointerType:"pen") is cancelled and DrawingCanvas never draws.
      // Skip the whole touch event for stylus — pointer events handle drawing.
      for (let i = 0; i < e.changedTouches.length; i++) {
        if ((e.changedTouches[i] as Touch & { touchType?: string }).touchType === "stylus") return;
      }
      e.preventDefault();
      for (const t of e.changedTouches) pts.set(t.identifier, { x: t.clientX, y: t.clientY });
      /* The lasso owns the single finger. Every other tool lets a finger
         move the paper while the stylus draws; a selection gesture has no
         such second input to fall back on, so with the lasso armed one
         finger draws the loop and the board holds still. Two fingers still
         pinch and pan, here as everywhere. */
      if (pts.size === 1) {
        pinchStart = null;
        if (toolRef.current !== "lasso") startPanFromPts();
      }
      else                { panStart  = null; startPinchFromPts(); }
    }

    function onTouchMove(e: TouchEvent) {
      /* A touch that began on a control is the control's. Cancelling its
         moves is what stopped the pen-size slider dragging on iPad: iOS
         moves a range input's thumb on touchmove, and this handler cancelled
         every touchmove on the board, the rail's included. */
      if (isInteractive(e) && !ownsTouch(e)) return;
      e.preventDefault();
      // Only update pts entries that were registered on touchstart (i.e. non-interactive)
      for (const t of e.changedTouches) {
        if (pts.has(t.identifier)) pts.set(t.identifier, { x: t.clientX, y: t.clientY });
      }

      if (pts.size >= 2 && pinchStart) {
        const [a, b] = pts.values();
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const rect = el.getBoundingClientRect();
        const cx = (a.x + b.x) / 2 - rect.left;
        const cy = (a.y + b.y) / 2 - rect.top;
        const { dist: bd, zoom: bz, worldX: wx, worldY: wy } = pinchStart;
        const newZoom = clamp(bz * (dist / bd), ZOOM_MIN, ZOOM_MAX);
        const next: CanvasViewport = { zoom: newZoom, x: cx - wx * newZoom, y: cy - wy * newZoom };
        // Same layer promotion as the wheel path — pinch judders identically.
        innerRef.current?.setAttribute("data-zooming", "true");
        setViewport(next); patchViewport(next);
      } else if (pts.size === 1 && panStart) {
        const [p] = pts.values();
        const next: CanvasViewport = {
          ...viewportRef.current,
          x: panStart.vx + (p.x - panStart.tx),
          y: panStart.vy + (p.y - panStart.ty),
        };
        setViewport(next); patchViewport(next);
      }
    }

    function onTouchEnd(e: TouchEvent) {
      // Don't preventDefault for interactive-element taps — the browser needs to
      // fire a click event for tool buttons and Quran word taps to work.
      if (!isInteractive(e)) e.preventDefault();
      // Text tool: a single-finger TAP (barely moved) drops a container —
      // works on the main canvas AND inside a word/ayah annotation layer
      // (placeTextBoxRef reads the live focusAnchor).
      if (toolRef.current === "text" && pts.size === 1 && panStart && !isInteractive(e)) {
        const t = e.changedTouches[0];
        if (t && Math.hypot(t.clientX - panStart.tx, t.clientY - panStart.ty) < 12) {
          const rect = el.getBoundingClientRect();
          const vp = viewportRef.current;
          placeTextBoxRef.current(
            (t.clientX - rect.left - vp.x) / vp.zoom,
            (t.clientY - rect.top  - vp.y) / vp.zoom,
          );
        }
      }
      for (const t of e.changedTouches) pts.delete(t.identifier);
      if (pts.size < 2) {
        pinchStart = null;
        // Drop the layer so the Mushaf re-rasterizes crisp at the new scale.
        innerRef.current?.removeAttribute("data-zooming");
      }
      if (pts.size === 1 && panStart === null && toolRef.current !== "lasso") startPanFromPts();
      if (pts.size === 0) {
        // The last finger has left: the board stays exactly where it is.
        panStart = null;
        el.removeAttribute("data-panning");
      }
    }

    el.addEventListener("touchstart",  onTouchStart,  { passive: false });
    el.addEventListener("touchmove",   onTouchMove,   { passive: false });
    el.addEventListener("touchend",    onTouchEnd,    { passive: false });
    el.addEventListener("touchcancel", onTouchEnd,    { passive: false });
    return () => {
      el.removeEventListener("touchstart",  onTouchStart);
      el.removeEventListener("touchmove",   onTouchMove);
      el.removeEventListener("touchend",    onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [patchViewport]); // setViewport + viewportRef are stable; patchViewport stable per pageId

  // ── Mouse / Apple Pencil pan (pointer events only — touch handled above) ──

  const isDragging = useRef(false);
  const dragStart  = useRef<{ mx: number; my: number; vx: number; vy: number } | null>(null);

  function onPointerDown(e: React.PointerEvent) {
    // Fix #3 — pen tool selection bug:
    // If the pointer lands on a button / link / interactive element, do NOT
    // call preventDefault or setPointerCapture. preventDefault on pen events
    // prevents the browser from generating click events, so tool-rail buttons
    // would never fire their onClick and the tool change would be lost.
    /* .free-textbox and .anc-note included, matching the TOUCH guard above.
       Without them a pointer drag starting inside a note was treated as a
       canvas pan, so dragging across a word moved the surface instead of
       selecting the text. The two guards must list the same things or the
       gesture behaves differently depending on the input device. */
    const isInteractiveTarget = !!(e.target as HTMLElement).closest(
      'button, a, input, select, textarea, [role="button"], .free-textbox, .anc-note',
    );
    if (isInteractiveTarget) return;

    if (e.pointerType === "touch") return;
    /* The board only: a press in a panel beside it (or one drawn through a
       portal) is that panel's, for selecting its text or dragging its scrollbar. */
    const on = e.target as Node;
    if (on !== containerRef.current && !innerRef.current?.contains(on)) return;
    // Prevent iOS long-press callout / compat mouse events for stylus
    if (e.pointerType === "pen") e.preventDefault();
    if (tool !== "hand" || e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    isDragging.current = true;
    containerRef.current?.setAttribute("data-panning", "true");
    dragStart.current = { mx: e.clientX, my: e.clientY, vx: viewportRef.current.x, vy: viewportRef.current.y };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (e.pointerType === "touch" || tool !== "hand" || !isDragging.current || !dragStart.current) return;
    const next: CanvasViewport = {
      ...viewportRef.current,
      x: dragStart.current.vx + (e.clientX - dragStart.current.mx),
      y: dragStart.current.vy + (e.clientY - dragStart.current.my),
    };
    setViewport(next); patchViewport(next);
  }

  function onPointerUp(e: React.PointerEvent) {
    // Don't preventDefault for interactive elements (tool-rail buttons, word spans,
    // links) — that would kill click synthesis and break onClick handlers.
    // Belt-and-suspenders: CanvasToolRail already stops pointer-up propagation,
    // but guard here too in case any interactive child bubbles through.
    /* .free-textbox and .anc-note included, matching the TOUCH guard above.
       Without them a pointer drag starting inside a note was treated as a
       canvas pan, so dragging across a word moved the surface instead of
       selecting the text. The two guards must list the same things or the
       gesture behaves differently depending on the input device. */
    const isInteractiveTarget = !!(e.target as HTMLElement).closest(
      'button, a, input, select, textarea, [role="button"], .free-textbox, .anc-note',
    );
    // Prevent mouseup / click compat events after each pen stroke,
    // but only when the pointer-up is on the canvas surface itself.
    if (!isInteractiveTarget && e.pointerType === "pen") e.preventDefault();
    if (e.pointerType === "touch") return;
    isDragging.current = false;
    dragStart.current  = null;
    containerRef.current?.removeAttribute("data-panning");
  }

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div
      ref={containerRef}
      className="mode-b-canvas"
      data-tool={tool}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onCopy={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        // Prevent iOS from showing copy/paste/translate popup when palm
        // rests on the canvas — even when DrawingCanvas passes events through
        WebkitTouchCallout: "none",
        WebkitUserSelect:   "none",
        userSelect:         "none",
      } as React.CSSProperties}
    >
      {/* ── Transformed inner layer ── */}
      <div
        ref={innerRef}
        className="mode-b-inner"
        style={{
          transform: `translate(${viewport.x}px,${viewport.y}px) scale(${viewport.zoom})`,
          transformOrigin: "0 0",
          width: MUSHAF_CARD_WIDTH,
          // Smooth camera glide when an annotation session begins
          transition: cameraAnim ? "transform 0.35s cubic-bezier(0.33, 0.1, 0.25, 1)" : undefined,
          /* The header's controls are drawn larger while the page is shown
             small (a phone frames it at about half size), so Study and the
             surah switcher stay a size a finger can find. Paint only, never
             layout: the page's coordinates, and the ink on them, must be the
             same on every screen. Capped where the controls would reach the
             basmala between them. */
          ["--ui-boost" as string]: Math.min(MUSHAF_UI_BOOST_MAX, Math.max(1, 0.82 / viewport.zoom)),
        } as React.CSSProperties}
      >
        <QCFMushafPage
          verses={qcfVerses}
          pageNumber={currentMushafahPage}
          chapter={chapter}
          loading={qcfLoading}
          cardRef={mushafCardRef}
          isolateAyah={isolateAyah}
          onLaidOut={onMushafLaidOut}
          onRegisterAyahRef={registerAyahRef}
          onRegisterWordRef={registerWordRef}
          onOpenFocus={openFocus}
          studyMode={studyMode}
          onEnterStudy={enterStudy}
          workspaceId={workspaceId}
          rangeSelection={range}
          onRangeChange={handleRangeChange}
          /* Selections tint the page only in Study, like note highlights:
             outside it the Mushaf is just the Mushaf, and a tap opens the
             word or āyah. */
          segments={studyVisible ? segments : NO_SEGMENTS}
          activeSegmentId={activeSegment}
          onSegmentClick={(ids, at) => setChooser({ ids, at })}
          wordStatus={arabic && colourWords ? pageWords.status : undefined}
          /* Note-derived highlights belong to the study layer, not the page */
          notedWordColors={studyVisible ? notedWordColors : undefined}
          notedAyahColors={studyVisible ? notedEndColors  : undefined}
          selectedWordKey={focusAnchor && focusAnchor.wordPos != null ? `${focusAnchor.verseKey}:${focusAnchor.wordPos}` : null}
          /* Only for a genuine single-ayah layer. A Selection also has a
             verseKey — its FIRST ayah, kept so the camera has somewhere to go
             — and passing that here painted that one ayah with the blue
             single-ayah wash while the rest of the range wore the Selection
             colour. The range is indicated by its tint, not by one member. */
          selectedEndKey={
            focusAnchor && !focusAnchor.segmentId && focusAnchor.wordPos == null
              ? focusAnchor.verseKey
              : null
          }
        />

        {aloneText && (
          <div
            className="ayah-alone-text"
            data-ready={aloneTextAt ? "true" : undefined}
            style={aloneTextAt ?? undefined}
          >
            <p ref={aloneTextRef} lang="en" dir="ltr" data-long={aloneText.length > 170 ? "true" : undefined}>{aloneText}</p>
          </div>
        )}

        {/* ── Study layer ──────────────────────────────────────────────────
            Connectors, note cards and text boxes. Mounted only in Study Mode
            and faded as a group, staggered so the workspace unfolds rather
            than appearing all at once. */}
        {studyMode && (
        <div
          className="study-layer"
          data-visible={studyVisible ? "true" : "false"}
        >
        {/* SVG connector lines (Main Notes chrome — hidden in a layer) */}
        {focusAnchor ? null : <svg className="mode-b-connectors" style={{ position: "absolute", top: 0, left: 0, width: 0, height: 0, overflow: "visible", pointerEvents: "none" }} aria-hidden="true">
          {pageNotes.map((note) => {
            const notePos  = notePositions.get(note.id);
            const anchorPt = anchorPoints.get(note.id);
            if (!notePos || !anchorPt) return null;
            return (
              <line key={`conn-${note.id}`} x1={anchorPt.x} y1={anchorPt.y} x2={notePos.x} y2={notePos.y + 16} className="mode-b-connector-line" />
            );
          })}
        </svg>}

        {/* Anchored note cards — part of the Main Notes; hidden while a
            word/ayah annotation layer is active */}
        {!focusAnchor && pageNotes.map((note) => {
          const pos = notePositions.get(note.id);
          if (!pos) return null;
          return (
            <AnchoredNoteCard
              key={note.id}
              note={note}
              x={pos.x}
              y={pos.y}
              onUpdated={onNoteUpdated}
              onDeleted={onNoteDeleted}
            />
          );
        })}

        {/* Free text boxes — EXCLUSIVE layers: normal mode shows page-level
            boxes; word/ayah mode shows only the active layer's boxes. With
            private boards they are the shared board's, read-only to a member. */}
        {showTextBoxes && <div className="board-text" data-locked={boards && !boards.admin ? "true" : undefined}>
        {canvasTextBoxes
          .filter((n) => {
            /* Scope to the Mushaf page it was written on — see canvas-scope.ts
               for why page-anchored is not the same as on-this-page. */
            if (!focusAnchor)
              return textBoxOnPage(n, currentMushafahPage, availablePages[0]);
            // A segment layer shows exactly its own notes.
            if (focusAnchor.segmentId) {
              return n.anchorType === "segment" && n.segmentId === focusAnchor.segmentId;
            }
            const [s, a] = focusAnchor.verseKey.split(":").map(Number);
            // The page view and the ayah alone are separate writing spaces.
            if ((n.layerView ?? null) !== (isolateAyah != null ? "alone" : null)) return false;
            if (focusAnchor.wordPos != null) {
              return n.anchorType === "word" && n.surahNumber === s &&
                     n.ayahNumber === a && n.wordPosition === focusAnchor.wordPos;
            }
            return n.anchorType === "ayah" && n.surahNumber === s && n.ayahNumber === a;
          })
          .map((note) => (
            <FreeTextBox
              key={keyAliasRef.current.get(note.id) ?? note.id}
              note={note}
              startEditing={note.id === freshTextBoxId}
              ayahInline   /* Mushaf canvas: /ayah drops inline verse text */
              onUpdated={onNoteUpdated}
              onDeleted={(id) => {
                if (id === freshTextBoxId) setFreshTextBoxId(null);
                onNoteDeleted(id);
              }}
              onPersistTemp={persistTextBoxTemp}
            />
          ))}
        </div>}
        </div>
        )}
      </div>

      {/* ── Drawing canvas overlay ── */}
      {/* mushafPage scopes drawings to the current Mushaf page (fix #8).
          Reading Mode unmounts it entirely: the ink is study-layer content,
          and with it gone the surface is inert without special-casing every
          pointer path. Strokes are untouched on the server. */}
      {studyMode && <DrawingCanvas
        ref={drawingRef}
        pageId={inkRoom}
        mushafPage={currentMushafahPage}
        tool={boardReadOnly ? "hand" : !boardText && tool === "text" ? "hand" : tool}
        strokeColor={strokeColor}
        strokeWidth={strokeWidth}
        viewport={viewport}
        roomSocket={inkRoom === pageId ? roomSocket ?? null : null}
        activeAnchor={activeAnchorKey}
        onHistoryChange={handleHistory}
        onSaveStateChange={setSaveState}
        onTextPlace={boardText ? placeTextBox : undefined}
        eraserRadius={eraserSize}
        onAnchorsChange={setStrokeAnchors}
        onAnchorCounts={setAnchorCounts}
      />}

      {/* Arabic study: the opened word's linguistic analysis, beside its note space. */}
      {arabic && focusAnchor && focusAnchor.wordPos != null && !focusAnchor.segmentId && (
        <WordAnalysis
          key={`${focusAnchor.verseKey}:${focusAnchor.wordPos}`}
          verseKey={focusAnchor.verseKey}
          word={morph?.[focusAnchor.verseKey.split(":")[1]]?.[focusAnchor.wordPos - 1] ?? null}
          mine={(() => {
            const lemma = morph?.[focusAnchor.verseKey.split(":")[1]]?.[focusAnchor.wordPos - 1]?.[1];
            return lemma ? byLemma.get(lemma) ?? null : null;
          })()}
          onAdd={addWord}
        />
      )}

      {/* Arabic study: practise the words on this page, and the colour switch. */}
      {arabic && !focusAnchor && (
        <div className="ab-bar" onPointerDown={(e) => e.stopPropagation()}>
          {pageWords.cardIds.length > 0 && (
            <button
              type="button"
              className="ab-practise"
              onClick={() => pushWithSplash(router,
                `/workspaces/${workspaceId}/arabic/practice?scope=cards&ids=${pageWords.cardIds.join(",")}&surah=${chapter.id}&page=${currentMushafahPage}`)}
            >
              Practise this page · {pageWords.cardIds.length}
            </button>
          )}
          <button type="button" className="ab-colour" role="switch" aria-checked={colourWords} onClick={toggleColourWords}
                  title="Red learning, amber almost there, green learnt">
            <span className="ab-dots" aria-hidden><i data-s="learning" /><i data-s="almost" /><i data-s="learnt" /></span>
            {colourWords ? "Colours on" : "Colours off"}
          </button>
        </div>
      )}

      {/* ── Annotation session chip — the ONLY exit is Done ── */}
      {focusAnchor && (
        <div className="anchor-session-chip">
          <span className="anchor-session-label">
            {/* What, then where, the "where" set as the study bar sets its
                sūrah: "Word notes 1:2", the reference in the ink colour. */}
            {focusAnchor.segmentId
              ? <><span className="anchor-session-kind">Selection </span><b>{focusAnchor.segmentLabel ?? ""}</b></>
              : focusAnchor.wordPos != null
              ? <><span className="anchor-session-kind">Word notes </span><b>{focusAnchor.verseKey}</b></>
              : <><span className="anchor-session-kind">Āyah notes </span><b>{focusAnchor.verseKey}</b></>}
          </span>

          {!focusAnchor.segmentId && (
            <span className="anchor-session-view" role="group" aria-label="How to show the ayah">
              <button
                aria-pressed={ayahView === "page"}
                onClick={() => chooseAyahView("page")}
                title={otherViewHasWork("page") ? "Your writing in the page is here" : "Show the āyah in the page, with the rest of the sūrah"}
              >
                In page
                {otherViewHasWork("page") && <><i className="anchor-session-has" aria-hidden /><span className="sr-only"> (has writing)</span></>}
              </button>
              <button
                aria-pressed={ayahView === "alone"}
                onClick={() => chooseAyahView("alone")}
                title={otherViewHasWork("alone") ? "Your writing on this āyah alone is here" : "Show just this āyah"}
              >
                Āyah alone
                {otherViewHasWork("alone") && <><i className="anchor-session-has" aria-hidden /><span className="sr-only"> (has writing)</span></>}
              </button>
            </span>
          )}

          {/* Colour lives INSIDE the session: it identifies the Selection on
              the Mushaf, so it is chosen while looking at the work it labels
              rather than guessed before that work exists. */}
          {session && (
            <span className="anchor-session-colors" role="group" aria-label="Selection colour">
              {SELECTION_COLORS.map((c) => (
                <button
                  key={c}
                  className="anchor-session-color"
                  style={{ background: c }}
                  data-active={segments.find((x) => x.id === session.id)?.color === c ? "true" : "false"}
                  onClick={() => recolourSelection(session.id, c)}
                  title="Selection colour"
                />
              ))}
            </span>
          )}

          <button
            className="anchor-session-conn"
            onClick={() => setConnFor(currentObjectKey())}
            title="Connections involving this passage"
            aria-label={`Connections involving this passage: ${connCounts[currentObjectKey()] ?? 0}`}
          >
            <Link2 size={14} aria-hidden /> {connCounts[currentObjectKey()] ?? 0}
          </button>

          <button
            className="anchor-session-done"
            onClick={session ? closeSelection : closeFocus}
          >
            {session ? "Close" : "Done"}
          </button>
        </div>
      )}

      {/* ── Selection lifecycle ────────────────────────────────────────────
          Commit a range → asked whether to open it. Opening creates an
          UNNAMED Selection and hands over to its whiteboard; naming happens
          when that whiteboard is first closed. */}
      {studyMode && range && rangeBar && !session && (
        <OpenSelectionPrompt
          range={range}
          surahName={chapter.name_simple}
          busy={segBusy}
          onCancel={dismissRange}
          onOpen={() => createSegment({ name: "" }, (seg) => openSegment(seg))}
        />
      )}

      {naming && session && (
        <NameSelectionPrompt
          range={session.range}
          surahName={chapter.name_simple}
          busy={segBusy}
          onBack={() => setNaming(false)}
          onSave={(name) => renameSelection(session.id, name)}
          onDiscard={() => discardSelection(session.id)}
        />
      )}

      {chooser && (
        <SelectionList
          rows={segments.filter((s) => chooser.ids.includes(s.id))}
          surahName={chapter.name_simple}
          title="Open which?"
          search={false}
          extras={[
            ...(chooser.at.wordPos != null ? [{ id: "__word", label: "This word", detail: `Word ${chooser.at.wordPos} of the āyah` }] : []),
            { id: "__ayah", label: `Āyah ${chooser.at.verseKey.split(":")[1]}`, detail: "The whole āyah" },
          ]}
          onOpen={(id) => {
            const at = chooser.at;
            setChooser(null);
            if (id === "__word") { openFocus(at.verseKey, at.wordPos); return; }
            if (id === "__ayah") { openFocus(at.verseKey, null); return; }
            const sg = segments.find((x) => x.id === id);
            if (sg) openSegment(sg);
          }}
          onClose={() => setChooser(null)}
        />
      )}

      {listOpen && (
        <SelectionList
          workspaceId={workspaceId}
          rows={segments}
          surahName={chapter.name_simple}
          onOpen={(id) => {
            const sg = segments.find((x) => x.id === id);
            if (sg) openSegment(sg);
          }}
          onClose={() => setListOpen(false)}
          onRename={(id, name) => renameSelectionInPlace(id, name)}
          onRecolour={(id, color) => recolourSelection(id, color)}
          onDelete={(id) => deleteSelection(id)}
        />
      )}

      {connFor && (
        <ConnectionsPanel
          workspaceId={workspaceId}
          objectKey={connFor}
          surahName={(n) => (n === surahNo ? chapter.name_simple : `Sūrah ${n}`)}
          selectionName={(id) => segments.find((x) => x.id === id)?.name}
          onClose={() => setConnFor(null)}
          onOpenObject={(key, type) => {
            /* Navigate within this surah where we can. Another surah needs a
               page change, which belongs to the caller, so those are left to
               the catalogue rather than half-working here. */
            if (type === "selection") {
              const sg = segments.find((x) => selectionKey(x.id) === key);
              if (sg) { setConnFor(null); openSegment(sg); }
              return;
            }
            if (type === "ayah") {
              const [, sv, av] = key.split(":");
              if (Number(sv) === surahNo) {
                setConnFor(null);
                openFocus(`${sv}:${av}`, null);
              }
            }
          }}
        />
      )}

      {/* ── Study Mode bar — the discoverable way back to reading ── */}
      {studyMode && (
        <div className="study-bar" data-visible={studyVisible ? "true" : "false"}>
          <span className="study-bar-label">
            Studying <b>{chapter?.name_simple ?? ""}</b>
          </span>
          {boards && (
            <BoardSwitch boards={boards} board={board} onChange={(b) => { setBoard(b); setTool("hand"); }} />
          )}
          <button className="study-bar-done" onClick={exitStudy} title="Back to reading">
            Done
          </button>
        </div>
      )}

      {/* ── Vertical tool rail (left side) ── */}
      {studyMode && (
      <div className="study-rail-wrap" data-visible={studyVisible ? "true" : "false"}>
      {!boardReadOnly && <CanvasToolRail
        omitTools={boardText ? undefined : ["text"]}
        activeTool={tool}
        onToolChange={setTool}
        penColor={penColor}
        onPenColorChange={setPenColor}
        highlightColor={hlColor}
        onHighlightColorChange={setHlColor}
        strokeSize={tool === "highlight" ? hlSize : penSize}
        onStrokeSizeChange={tool === "highlight" ? setHlSize : setPenSize}
        eraserSize={eraserSize}
        onEraserSizeChange={setEraserSize}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => drawingRef.current?.undo()}
        onRedo={() => drawingRef.current?.redo()}
        saveState={saveState}
        onSave={() => { void drawingRef.current?.saveNow(); }}
      />}
      {boardReadOnly && (
        <p className="board-readonly-note">
          {board === "shared" ? "Only organisers write on the shared board." : "You’re looking at a student’s own board. Only they can write on it."}
        </p>
      )}
      </div>
      )}

      {/* ── Zoom HUD ── */}
      <div className="mode-b-zoom-controls">
        <button className="mode-b-zoom-btn" title="Zoom out" aria-label="Zoom out" onClick={() => zoomByStep(1 / ZOOM_BUTTON_STEP)}><Minus size={13} /></button>
        <span className="mode-b-zoom-label">{Math.round(viewport.zoom * 100)}%</span>
        <button className="mode-b-zoom-btn" title="Zoom in" aria-label="Zoom in" onClick={() => zoomByStep(ZOOM_BUTTON_STEP)}><Plus size={13} /></button>
        <button className="mode-b-zoom-btn mode-b-zoom-reset" title="Reset view" aria-label="Reset view" onClick={() => tweenTo(homeView())}><RotateCw size={12} /></button>
      </div>

      {/* ── Page turner, bottom centre of the canvas ──
          The top-bar navigator stays as the seeker; this is the one within
          reach while reading. In the ayah alone it turns ayah by ayah, and
          shows on a one-page surah too. */}
      {(availablePages.length > 1 || (isolateAyah != null && chapter.verses_count > 1)) && (() => {
        const alone = isolateAyah != null;
        const idx = availablePages.indexOf(currentMushafahPage);
        const unit = alone ? "āyah" : "page";
        return (
          <div className="mode-b-pager" onPointerDown={(e) => e.stopPropagation()}>
            <button
              className="mode-b-pager-btn"
              disabled={alone ? isolateAyah <= 1 : idx <= 0}
              onClick={alone ? () => stepAyah(-1) : goToPrevPage}
              title={`Previous ${unit} (←)`}
              aria-label={`Previous ${unit}`}
            >
              <ChevronLeft size={22} strokeWidth={2.2} />
            </button>
            <span className="mode-b-pager-label" aria-live="polite">
              {alone ? `Āyah ${focusAnchor?.verseKey}` : `Page ${currentMushafahPage}`}
              <span className="mode-b-pager-of">
                {alone ? `${isolateAyah} of ${chapter.verses_count}` : `${idx + 1} of ${availablePages.length}`}
              </span>
            </span>
            <button
              className="mode-b-pager-btn"
              disabled={alone ? isolateAyah >= chapter.verses_count : idx >= availablePages.length - 1}
              onClick={alone ? () => stepAyah(1) : goToNextPage}
              title={`Next ${unit} (→)`}
              aria-label={`Next ${unit}`}
            >
              <ChevronRight size={22} strokeWidth={2.2} />
            </button>
          </div>
        );
      })()}

      {/* ── Mushaf page navigator — rendered into the TOP BANNER ──────────
          Portalled rather than lifted: the page state belongs to the canvas,
          and hoisting it into WorkspacePageView would drag the note and
          collaboration plumbing along with it. The banner slot owns placement;
          this owns behaviour. There is now exactly one page navigator. */}
      {availablePages.length > 1 && navSlot && createPortal((
        <div className="tb-page-nav" onPointerDown={(e) => e.stopPropagation()}>
          <button
            className="tb-page-nav-btn"
            disabled={availablePages.indexOf(currentMushafahPage) <= 0}
            onClick={goToPrevPage}
            title="Previous Mushaf page"
            aria-label="Previous page"
          >
            <ChevronLeft size={18} strokeWidth={2.2} />
          </button>
          <div className="tb-page-nav-info">
            <span className="tb-page-nav-page">Page {currentMushafahPage}</span>
            {pageVerses.length > 0 && (
              <>
                <span className="tb-page-nav-sep">·</span>
                <span className="tb-page-nav-surah">{chapter.name_simple}</span>
              </>
            )}
          </div>
          <button
            className="tb-page-nav-btn"
            disabled={availablePages.indexOf(currentMushafahPage) >= availablePages.length - 1}
            onClick={goToNextPage}
            title="Next Mushaf page"
            aria-label="Next page"
          >
            <ChevronRight size={18} strokeWidth={2.2} />
          </button>
        </div>
      ), navSlot)}

      {/* ── Word-tap hint chip — study-only; it describes a study action ── */}
      {studyMode && showHint && !focusAnchor && (
        <div className="mode-b-word-hint">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>
          </svg>
          Tap any Arabic word to open a note space for it
          <button className="mode-b-word-hint-dismiss" onClick={dismissHint} title="Dismiss">×</button>
        </div>
      )}

      {/* Word/ayah annotation now happens IN PLACE on this same canvas
          (exclusive anchor layers) — no separate screen/panel. */}
    </div>
  );
}

/**
 * Which Mushaf board is open, in a workspace with private boards: the
 * shared one, your own, or (for organisers) any student's.
 */
function BoardSwitch({ boards, board, onChange }: { boards: BoardsInfo; board: string; onChange: (b: string) => void }) {
  if (!boards.admin) {
    return (
      <span className="board-switch" role="group" aria-label="Which board">
        <button type="button" aria-pressed={board === boards.me} onClick={() => onChange(boards.me)}>My board</button>
        <button type="button" aria-pressed={board === "shared"} onClick={() => onChange("shared")}>Shared</button>
      </span>
    );
  }
  return (
    <span className="board-switch" role="group" aria-label="Which board">
      <button type="button" aria-pressed={board === "shared"} onClick={() => onChange("shared")}>Shared</button>
      <select
        className="board-switch-select"
        data-active={board !== "shared" ? "true" : undefined}
        value={board === "shared" ? "" : board}
        onChange={(e) => onChange(e.target.value || "shared")}
        aria-label="Open a student’s board"
      >
        <option value="">{boards.students.length ? "A student’s board…" : "No students yet"}</option>
        {boards.students.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
      </select>
    </span>
  );
}
