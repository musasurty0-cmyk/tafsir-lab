"use client";

/**
 * TopBar — workspace page header.
 *
 * Two behaviours by mode. On the drawing surfaces (canvas, board) it is
 * auto-hidden, Windows-taskbar style: out of view, sliding in while the
 * pointer is at the top edge (or focus is inside it) — the drawing gets the
 * full height, and the edge itself is the control. In the text modes
 * (editor, split, read) it is an ordinary always-visible header. Either way
 * the bar stays MOUNTED, deliberately: the canvas mode portals its page
 * navigator into #topbar-canvas-slot, and unmounting the bar (as the old
 * button-collapse did) silently destroyed that slot.
 *
 * Breadcrumbs are clickable Links.
 * View switch: Notes | Mushaf | Split | Board (ModeSwitch, below).
 */

import { FlaskConical } from "lucide-react";
import Link from "next/link";
import SurahCrumbMenu from "./SurahCrumbMenu";
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { Chapter } from "@/lib/types";
import PresenceBar from "./PresenceBar";
import BookmarkButton from "@/components/BookmarkButton";
import Recitation from "./Recitation";
import type { PresenceData } from "@/lib/collab/usePresence";
import { useT } from "@/lib/i18n/LocaleProvider";

// ── Icons ──────────────────────────────────────────────────────────────────

/* Editor = typing, so a keyboard. The pen moved to Canvas, where you draw. */
const KeyboardIcon = ({ size = 17 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="6" width="20" height="12" rx="2"/>
    <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>
  </svg>
);

const PenIcon = ({ size = 17 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20h9"/>
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
  </svg>
);

const SplitIcon = ({ size = 17 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3"  y="3" width="8" height="18" rx="1"/>
    <rect x="13" y="3" width="8" height="18" rx="1"/>
  </svg>
);

const BookOpenIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
  </svg>
);

const FormattingIcon = ({ size = 13 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 7V4h16v3"/>
    <path d="M9 20h6"/>
    <path d="M12 4v16"/>
  </svg>
);

// ── Types ──────────────────────────────────────────────────────────────────

export type ViewMode = "editor" | "canvas" | "split" | "board" | "read";

const DownloadIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
       stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
       strokeLinejoin="round" aria-hidden>
    <path d="M12 3v12" />
    <path d="m7 11 5 5 5-5" />
    <path d="M4 20h16" />
  </svg>
);

const SparkleIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" />
    <path d="M18 15l.8 2L21 17.8l-2.2.8L18 21l-.8-2.4L15 17.8l2.2-.8z" />
  </svg>
);

const BoardIcon = ({ size = 17 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="14" rx="2"/>
    <path d="M7 21l2-3M17 21l-2-3"/>
  </svg>
);

interface Props {
  workspaceId:        string;
  surahNumber:        number;
  workspaceName:      string;
  chapter:            Chapter;
  activePageTitle:    string | null;
  mode:               ViewMode;
  onSetMode:          (mode: ViewMode) => void;
  progressLoading?:   boolean;
  tafsirOpen:         boolean;
  onToggleTafsir:     () => void;
  /** The Library panel (experimental): whole tafsīr books, some read aloud. */
  libraryOpen?:       boolean;
  onToggleLibrary?:   () => void;
  formattingOpen:     boolean;
  onToggleFormatting: () => void;
  /** Live collaborators — provided by WorkspacePageView via usePresence */
  presenceOthers?:    PresenceData[];
  /** Realtime room connection state — drives the Live indicator */
  liveStatus?:        "connecting" | "connected" | "disconnected" | "paused";
  /** The page being viewed, so it can be bookmarked. Absent = no page open,
   *  and the control is not rendered rather than rendered inert. */
  activePageId?:      string | null;
  aiOpen?:            boolean;
  onToggleAi?:        () => void;
  /** Download this page as Markdown. Absent = nothing to export yet, and the
   *  control is not rendered rather than rendered inert. */
  onExport?:          () => void;
  /** Arabic study workspaces have no blank board. */
  hideBoard?:         boolean;
}

// ── Component ─────────────────────────────────────────────────────────────

export default function TopBar({
  workspaceId,
  surahNumber,
  workspaceName,
  chapter,
  activePageTitle,
  activePageId,
  aiOpen,
  onToggleAi,
  onExport,
  mode,
  onSetMode,
  progressLoading,
  tafsirOpen,
  libraryOpen,
  onToggleLibrary,
  onToggleTafsir,
  formattingOpen,
  onToggleFormatting,
  presenceOthers = [],
  liveStatus,
  hideBoard = false,
}: Props) {
  const t = useT();

  /* Auto-hide only where the full height is worth taking: the surfaces you
     draw on. The editor keeps its header — text work wants stable chrome. */
  const autoHide = mode === "canvas" || mode === "board";

  /* A finger cannot hover, so on a touch screen a tap on the floating switch
     (or on the top edge) opens the whole bar instead of switching. The
     floating switch sits exactly where the bar's own switch is (below), so
     the bar slides in over it with the buttons in the same place, and the
     next tap switches. A tap anywhere outside the bar puts it away again.
     With a mouse, a trackpad or a hovering Pencil, hovering does it (CSS). */
  const [peek, setPeek] = useState(false);
  const zoneRef  = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const swallowClick = useRef(false);
  useEffect(() => { setPeek(false); }, [mode]);

  /* Line the floating switch up with the bar's switch: same right edge, same
     height from the top. Re-measured whenever the bar's contents move it
     (the crumbs load, the page navigator mounts, the window resizes). On a
     phone the floating switch drops its labels, so it keeps its corner. The
     right-hand panels (Tafsīr drawer, assistant) still push it aside: their
     rules set `right` outright and win over the variable. */
  useLayoutEffect(() => {
    if (!autoHide) return;
    const zone = zoneRef.current, float = floatRef.current;
    const bar = zone?.querySelector<HTMLElement>(".topbar");
    if (!zone || !float || !bar) return;
    const phone = window.matchMedia("(max-width: 720px)");
    let raf = 0, first = true;
    const place = () => {
      raf = 0;
      const barSw = bar.querySelector<HTMLElement>(".mode-toggle");
      const sw = float.querySelector<HTMLElement>(".mode-toggle");
      if (!barSw || !sw || phone.matches) {
        float.style.removeProperty("--mf-right");
        float.style.removeProperty("--mf-top");
        delete float.dataset.compact;
        return;
      }
      /* The bar drops the other views' names when it is narrow; the floating
         switch copies it, so the two are the same size. */
      const label = barSw.querySelector<HTMLElement>(".mode-btn:not([data-active='true']) .mode-btn-label");
      const compact = !!label && getComputedStyle(label).display === "none";
      if (compact) float.dataset.compact = "true"; else delete float.dataset.compact;
      const z = zone.getBoundingClientRect(), b = bar.getBoundingClientRect(), bs = barSw.getBoundingClientRect();
      const f = float.getBoundingClientRect(), s = sw.getBoundingClientRect();
      const right = z.right - bs.right - (f.right - s.right);
      const top   = (bs.top - b.top) - (s.top - f.top);
      if (first) float.style.transition = "none";      // no slide in from the old corner
      float.style.setProperty("--mf-right", `${Math.round(right)}px`);
      float.style.setProperty("--mf-top", `${Math.round(top)}px`);
      if (first) { void float.offsetWidth; float.style.transition = ""; first = false; }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(place); };
    place();
    const ro = new ResizeObserver(schedule);
    ro.observe(zone); ro.observe(bar);
    const mo = new MutationObserver(schedule);
    mo.observe(bar, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", schedule);
    // narrow bars put the actions on a row of their own that scrolls sideways
    const row = bar.querySelector<HTMLElement>(".topbar-actions");
    row?.addEventListener("scroll", schedule, { passive: true });
    phone.addEventListener("change", schedule);
    float.addEventListener("animationend", schedule);
    document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect();
      window.removeEventListener("resize", schedule);
      row?.removeEventListener("scroll", schedule);
      phone.removeEventListener("change", schedule);
      float.removeEventListener("animationend", schedule);
    };
  }, [autoHide]);
  useEffect(() => {
    if (!peek) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (zoneRef.current?.contains(t)) return;
      if ((t as Element).closest?.(".mode-float")) return;
      setPeek(false);
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [peek]);
  const onFloatPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    swallowClick.current = true;          // this tap opens the bar; it does not switch
    setPeek(true);
  };
  const onFloatClickCapture = (e: ReactMouseEvent) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.stopPropagation(); e.preventDefault();
  };
  const onEdgePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") setPeek(true);
  };

  return (
    <>
    <div ref={zoneRef} className={`topbar-zone${autoHide ? " topbar-zone--float" : ""}`} data-peek={autoHide && peek ? "true" : undefined}>
      {/* The strip that stands in for the bar while it is hidden — a few
          pixels of the top edge that stay under the pointer at all times.
          Hovering it (or anything in the bar, once revealed) is what holds
          the bar open; there is nothing to click. Display: none outside
          float mode, so it never steals a click from a visible header. */}
      <div className="topbar-hotzone" aria-hidden onPointerDown={onEdgePointerDown} />

      <div className="topbar">

      {/* ── Breadcrumbs — every crumb is a real link ── */}
      <div className="crumbs">
        <Link href={`/workspaces/${workspaceId}`} className="crumb crumb--link">
          {workspaceName}
        </Link>

        <span className="crumb-sep crumb-sep--ws">/</span>

        <Link
          href={`/workspaces/${workspaceId}/surahs/${surahNumber}`}
          className="crumb crumb--link"
        >
          {chapter.name_simple}
        </Link>
        {/* The crumb names where you are; the arrow makes it where you change
            it from. Going back to the grid to move one sūrah is three
            navigations for one decision. */}
        <SurahCrumbMenu workspaceId={workspaceId} current={surahNumber} />

        {activePageTitle && (
          <>
            <span className="crumb-sep crumb-sep--page">/</span>
            <span className="crumb" data-current="true">{activePageTitle}</span>
          </>
        )}

        {progressLoading && (
          <span className="topbar-loading" aria-label="Loading progress…">
            <span className="topbar-loading-dot" />
          </span>
        )}
      </div>

      {/* Canvas page navigation portals in here (see ModeBPage). It sits
          directly right of the breadcrumb because it names WHERE you are —
          the same job as the crumbs — rather than what you are doing, which
          is the actions cluster's role. The slot collapses to nothing when
          empty, so other modes get no gap. State stays owned by the canvas. */}
      <div className="tb-canvas-slot" id="topbar-canvas-slot" />

      {/* ── Live status + presence ── */}
      {liveStatus && (
        <span className="live-pill" data-status={liveStatus} title={
          liveStatus === "connected"  ? "Real-time sync active"
        : liveStatus === "connecting" ? "Connecting to live session…"
        : liveStatus === "paused"     ? "Paused while you are away. Live sync resumes as soon as you come back."
        :                               "Can’t reach the live session yet. Your changes still save, and this keeps trying to reconnect."
        }>
          <span className="live-pill-dot" />
          {liveStatus === "connected" ? "Live" : liveStatus === "connecting" ? "Connecting" : liveStatus === "paused" ? "Paused" : "Offline"}
        </span>
      )}
      <PresenceBar others={presenceOthers} />

      {/* ── Actions ── */}
      <div className="topbar-actions">
        {/* Formatting toggle — only in editor / split mode */}
        {mode !== "canvas" && mode !== "board" && mode !== "read" && (
          <>
            <button
              className="tb-btn"
              data-active={formattingOpen ? "true" : "false"}
              onClick={onToggleFormatting}
              title={formattingOpen ? "Hide formatting" : "Show formatting"}
            >
              <FormattingIcon /> {t("topbar.formatting")}
            </button>
            <div className="tb-divider" />
          </>
        )}

        {/* Tafsīr drawer */}
        <button
          className="tb-btn"
          data-active={tafsirOpen ? "true" : "false"}
          onClick={onToggleTafsir}
          title="Toggle Tafsīr drawer"
        >
          <BookOpenIcon /> {t("topbar.tafsir")}
        </button>

        {/* Library (experimental): whole books of tafsīr, al-Muyassar read aloud. */}
        {onToggleLibrary && (
          <button
            className="tb-btn"
            data-active={libraryOpen ? "true" : "false"}
            onClick={onToggleLibrary}
            title="Library (experimental): whole tafsīr books, read aloud"
            aria-label="Library"
          >
            <FlaskConical size={16} strokeWidth={1.9} aria-hidden /> Library
          </button>
        )}

        {onToggleAi && (
          <button
            className="tb-btn"
            data-active={aiOpen ? "true" : "false"}
            onClick={onToggleAi}
            title="Lab AI"
            aria-label="Lab AI"
          >
            <SparkleIcon /> Ask
          </button>
        )}

        {onExport && (
          <button
            className="tb-btn tb-btn--icon"
            onClick={onExport}
            title="Download this page as Markdown"
            aria-label="Download this page as Markdown"
          >
            <DownloadIcon /> Export
          </button>
        )}

        <Recitation surah={surahNumber} surahName={chapter.name_simple} />

        {activePageId && (
          <BookmarkButton
            pageId={activePageId}
            label={activePageTitle ?? chapter.name_simple}
            surahNumber={surahNumber}
            className="tb-btn tb-btn--icon"
          />
        )}

        {/* Tweaks, Export and the language switcher used to sit here. They
            crowded the bar with things that are not per-page actions; language
            and appearance now live in dashboard settings. The trailing
            divider went with them so the bar does not end on a separator. */}
      </div>

      {/* The view switch closes the bar, on the far right (the owner's call).
          Outside .topbar-actions on purpose: when the bar is narrow the
          actions drop to a row of their own that scrolls sideways, and the
          switch must not scroll off with them. It stays on the top row. */}
      <div className="tb-divider tb-divider--switch" />
      <ModeSwitch mode={mode} onSetMode={onSetMode} hideBoard={hideBoard} />
      </div>
    </div>

    {/* On the drawing surfaces the bar hides, and with it the only way back to
        the notes: a 10px strip at the top edge that a finger cannot hover. The
        switch stays on the board instead, under the bar, so the bar covers it
        when it slides in and the two never show at once. */}
    {autoHide && (
      <div className="mode-float" ref={floatRef} onPointerDown={onFloatPointerDown} onClickCapture={onFloatClickCapture}>
        <ModeSwitch mode={mode} onSetMode={onSetMode} hideBoard={hideBoard} />
      </div>
    )}
    </>
  );
}

/* Labelled, because four bare glyphs read as decoration: "the buttons to
   switch between board and editor are too small" was the owner's report. A
   filled tray with the current view raised on it, as in a segmented control. */
const MODES: { id: ViewMode; label: string; title: string; Icon: (p: { size?: number }) => ReactElement; className?: string }[] = [
  { id: "editor", label: "Notes",  title: "Notes: the typed document",            Icon: KeyboardIcon },
  { id: "canvas", label: "Mushaf", title: "Mushaf: write on the page itself",     Icon: PenIcon },
  { id: "split",  label: "Split",  title: "Split: notes beside the Mushaf",       Icon: SplitIcon, className: "mode-btn--split" },
  { id: "board",  label: "Board",  title: "Board: a blank whiteboard",            Icon: BoardIcon },
];

function ModeSwitch({ mode, onSetMode, hideBoard }: { mode: ViewMode; onSetMode: (m: ViewMode) => void; hideBoard: boolean }) {
  return (
    <div className="mode-toggle" role="group" aria-label="View">
      {MODES.filter((m) => !(hideBoard && m.id === "board")).map(({ id, label, title, Icon, className }) => (
        <button
          key={id}
          className={`mode-btn${className ? " " + className : ""}`}
          data-active={mode === id ? "true" : "false"}
          aria-pressed={mode === id}
          onClick={() => mode !== id && onSetMode(id)}
          title={title}
          aria-label={label}
        >
          <Icon />
          <span className="mode-btn-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
