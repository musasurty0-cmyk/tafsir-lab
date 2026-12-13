"use client";

/**
 * TourBubble — the in-app tour of a study workspace.
 *
 * Rebuilt 31 Oct 2026, when the workspace had changed so much that the old
 * tour pointed at a formatting ribbon, a font-size box and a "tap the sūrah
 * name" step that no longer described the app. Rebuilt again 28 Nov 2026 for
 * what came after: the labelled view switch, the page turner, an āyah's own
 * notes and the āyah alone, and the workspace home's grid of sūrahs. It walks
 * the sheet you write anywhere on, the slash menu, the pen on the notes, the
 * four views, the Mushaf and Study Mode, an āyah of its own, the tafāsīr, Lab
 * AI, studying together, pages, and the workspace home.
 *
 * Made hands-on the same day: most steps give the visitor something to do
 * (STEPS[n].tasks), spotlight the control for the task in hand, and tick it
 * off when they have done it, watching the page rather than being told. The
 * tasks run in order, so "Press In page" cannot count before "Press Āyah
 * alone". Next reads Skip until the step's tasks are done, so nobody is ever
 * stuck on a step they cannot or would rather not do.
 *
 * Step 0 runs on /home and builds the tutorial workspace; every later step
 * runs on the page it opens. Each step DECLARES the view and panels it needs
 * (STEPS[n].view), and moving to a step, forwards or back, asks
 * WorkspacePageView for exactly that state. The old tour emitted a mode on
 * the way forward and guessed on the way back, so Back could land on the
 * wrong view with the wrong drawer open.
 *
 * Rebuilt a third time 13 Dec 2026, because people opening it felt
 * overstimulated: the whole interface was on screen from the first second and
 * the tour was a card in a corner. Now it holds their hand:
 *   - Focus: while it runs, every control not yet taught is hidden (CHROME,
 *     applied as one <style> element, so no component needs to know). Each step
 *     reveals what it teaches, with a glow, and it stays. Ending the tour brings
 *     everything back at once.
 *   - One action at a time: the card shows the single instruction in hand.
 *   - Four parts, each opened by a centred card saying what comes next and how
 *     long it takes; between parts you can stop, and the dashboard carries on.
 *
 * Events, so nothing has to thread props through the workspace:
 *   tl-tour-mode   "editor" | "canvas" | "split"     → WorkspacePageView
 *   tl-tour-panels { tafsir, ai, formatting }         → WorkspacePageView
 *   tl-tour-action "study" | "leave-study"            → ModeBPage (Study Mode)
 *                  "unfocus"                           → ModeBPage (an āyah's notes)
 */

import { pushWithSplash } from "@/lib/nav-splash";
import { fatihaNotesDoc, DEMO_CONNECTIONS } from "@/lib/demo/fatiha-notes";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getTour, setTour, clearTour, pauseTour, type TourState } from "@/lib/tour";
import TourSpotlight, { useSpotlightTarget } from "./TourSpotlight";

// ── Route matchers ────────────────────────────────────────────────────────────
const onHome  = (p: string) => p.startsWith("/home");
const onSurah = (p: string) => /^\/workspaces\/[^/]+\/surahs/.test(p);
const onWorkspaceHome = (p: string) => /^\/workspaces\/[^/]+\/?$/.test(p);

type Mode = "editor" | "canvas" | "split";
interface View {
  mode: Mode; tafsir?: boolean; ai?: boolean; formatting?: boolean; study?: boolean;
  /** Close any open āyah and put the hand tool back, so a tap opens an āyah rather than drawing a dot.
      Only the step that asks for that tap: elsewhere it would undo the pen or close the āyah in use. */
  unfocus?: boolean;
}

/** Something the visitor does. `watch` calls `done` once they have, and
    returns its own cleanup. */
interface Task { label: string; target?: string; watch: (done: () => void) => () => void }

/** Done once `test` holds: polled, since what it reads (an open drawer, an
    active tool) has no event of its own to listen for. */
const seen = (test: () => boolean) => (done: () => void) => {
  const id = window.setInterval(() => { if (test()) done(); }, 250);
  return () => window.clearInterval(id);
};
const has = (sel: string) => () => !!document.querySelector(sel);

/** Done when they type inside `sel`. */
const typedIn = (sel: string) => (done: () => void) => {
  const h = (e: Event) => { if ((e.target as Element | null)?.closest?.(sel)) done(); };
  document.addEventListener("input", h, true);
  return () => document.removeEventListener("input", h, true);
};

/** Done when they draw a stroke on the Mushaf with the pen. */
const drewOnMushaf = (done: () => void) => {
  let from: { x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    const onPage = (e.target as Element | null)?.closest?.(".mode-b-canvas");
    const pen = document.querySelector('.ctr-btn[data-tool="pen"][data-active="true"]');
    from = onPage && pen ? { x: e.clientX, y: e.clientY } : null;
  };
  const up = (e: PointerEvent) => {
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 12) done();
    from = null;
  };
  document.addEventListener("pointerdown", down, true);
  document.addEventListener("pointerup", up, true);
  return () => {
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("pointerup", up, true);
  };
};

/** Done when they press something matching `sel`. */
const clicked = (sel: string) => (done: () => void) => {
  const h = (e: Event) => { if ((e.target as Element | null)?.closest?.(sel)) done(); };
  document.addEventListener("click", h, true);
  return () => document.removeEventListener("click", h, true);
};

/** Done when they drag across the Mushaf with `tool` chosen. */
const drewWith = (tool: string) => (done: () => void) => {
  let from: { x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    const onPage = (e.target as Element | null)?.closest?.(".mode-b-canvas");
    const on = document.querySelector(`.ctr-btn[data-tool="${tool}"][data-active="true"]`);
    from = onPage && on ? { x: e.clientX, y: e.clientY } : null;
  };
  const up = (e: PointerEvent) => {
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 12) done();
    from = null;
  };
  document.addEventListener("pointerdown", down, true);
  document.addEventListener("pointerup", up, true);
  return () => {
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("pointerup", up, true);
  };
};

const pressed = (label: string) =>
  has(`.mode-btn[aria-label="${label}"][data-active="true"]`);
const ayahViewPressed = (text: string) => () =>
  [...document.querySelectorAll('.anchor-session-view button[aria-pressed="true"]')]
    .some((b) => b.textContent?.trim() === text);

/* The interface a newcomer sees, piece by piece. While the tour runs, every
   piece not yet revealed by a step up to the current one is hidden; nothing
   else in the app needs to know. A stale selector only means a control shows
   early, never that something is stuck hidden: ending the tour removes it all. */
const CHROME: Record<string, string> = {
  rail:       "nav.rail",
  sidebar:    "aside.sidebar",
  crumbs:     ".topbar .crumbs",
  live:       ".topbar .live-pill",
  formatting: '.topbar-actions .tb-btn[title$="formatting"]',
  tafsir:     '.topbar-actions .tb-btn[title="Toggle Tafsīr drawer"]',
  library:    '.topbar-actions [aria-label="Library"]',
  ask:        '.topbar-actions [aria-label="Lab AI"]',
  download:   '.topbar-actions [aria-label="Download this page as Markdown"]',
  recitation: '.topbar-actions [aria-label="Recitation"]',
  bookmark:   '.topbar-actions [aria-label="Bookmark this place"]',
  views:      ".topbar .mode-toggle, .topbar .tb-divider--switch",
  hand:       '.ctr-btn[data-tool="hand"]',
  pen:        '.ctr-btn[data-tool="pen"]',
  highlight:  '.ctr-btn[data-tool="highlight"]',
  arrow:      '.ctr-btn[data-tool="arrow"]',
  text:       '.ctr-btn[data-tool="text"]',
  lasso:      '.ctr-btn[data-tool="lasso"]',
  eraser:     '.ctr-btn[data-tool="eraser"]',
  undo:       '.ctr-btn[title^="Undo"]',
  redo:       '.ctr-btn[title^="Redo"]',
};

const PARTS = [
  { title: "Writing notes",          minutes: 2, about: "Your study sheet: typing, headings, and the / menu." },
  { title: "The Mushaf",             minutes: 4, about: "Reading the Mushaf, and writing on it with a pen, colours, a highlighter and an eraser." },
  { title: "Sources",                minutes: 3, about: "The tafāsīr, whole books read aloud, the recitation, and Lab AI." },
  { title: "Organising and sharing", minutes: 2, about: "Pages, bookmarks, studying together, and every sūrah." },
] as const;

/* Every target is a selector that exists in the shipped UI; a tour that
   points at nothing is worse than no tour. A step whose target is not on
   screen is narrated without a spotlight. Copy follows the house rules: what
   the app really does, in plain words, no em dashes. One thing per step. */
const STEPS: readonly {
  title: string; body: string; target?: string; view?: View;
  /** Which part of the tour (PARTS) the step belongs to; 0 for the welcome on /home. */
  part: number;
  /** Interface pieces (CHROME keys) this step brings back, and which stay from now on. */
  reveal?: readonly string[];
  /** What the visitor does here, in order. No tasks: just Next. */
  tasks?: readonly Task[];
  /** The card sits on the left, clear of a drawer that opens on the right. */
  left?: boolean;
}[] = [
  {
    part: 0,
    title: "Welcome to TafsirLab.",
    body:  "We’ll open a tutorial workspace with real notes on al-Fātiḥah and take you through it one thing at a time.",
  },
  // ── Part 1: writing notes ─────────────────────────────────────────────────
  {
    part: 1, title: "Your study sheet.",
    body:  "These are real notes on the names of al-Fātiḥah. Write anywhere on the page; it saves itself as you go.",
    target: ".page-editor", view: { mode: "editor" },
    tasks: [{ label: "Click into the notes and type a few words.", watch: typedIn(".page-editor") }],
  },
  {
    part: 1, title: "Headings and colour.",
    body:  "Headings, colour, highlight, lists and tables live under Formatting. Selecting text also shows a small toolbar beside it.",
    view: { mode: "editor" }, reveal: ["formatting"],
    tasks: [{ label: "Press Formatting.", target: CHROME.formatting,
      watch: seen(has('.topbar-actions [title$="formatting"][data-active="true"]')) }],
  },
  {
    part: 1, title: "Type / for anything.",
    body:  "/ayah 2:255 puts an āyah into your notes, /tafsir a passage of commentary, and /link joins two passages.",
    target: ".page-editor", view: { mode: "editor" },
    tasks: [
      { label: "Start a new line and type /", watch: seen(has(".slash-palette")) },
      { label: "Pick anything from the menu, or press Esc.", target: ".slash-palette", watch: seen(() => !document.querySelector(".slash-palette")) },
    ],
  },
  {
    part: 1, title: "Or write by hand.",
    body:  "On an iPad, the Apple Pencil writes straight onto these notes. Your finger still scrolls and the keyboard still types.",
    target: ".page-editor", view: { mode: "editor" },
  },
  // ── Part 2: the Mushaf ────────────────────────────────────────────────────
  {
    part: 2, title: "Four ways to look.",
    body:  "Notes, the Mushaf, Split for both side by side, and Board, a blank whiteboard.",
    view: { mode: "editor" }, reveal: ["views"],
    tasks: [{ label: "Press Split.", target: ".mode-btn--split", watch: seen(pressed("Split")) }],
  },
  {
    part: 2, title: "The Mushaf.",
    body:  "Every page as it is printed.",
    view: { mode: "split" },
    tasks: [{ label: "Press Mushaf.", target: '.mode-btn[aria-label="Mushaf"]', watch: seen(pressed("Mushaf")) }],
  },
  {
    part: 2, title: "Zoom in close.",
    body:  "Zoom in to read or write small, and the round arrow puts the page back. On a longer sūrah, arrows under the page turn it, and so do the arrow keys.",
    view: { mode: "canvas" },
    tasks: [{ label: "Press + to zoom in.", target: ".mode-b-zoom-controls", watch: clicked('.mode-b-zoom-btn[aria-label="Zoom in"]') }],
  },
  {
    part: 2, title: "Study Mode.",
    body:  "Reading Mode keeps the page still. Study Mode lets you write on it.",
    view: { mode: "canvas" }, reveal: ["hand"],
    tasks: [{ label: "Press Study, on the sūrah’s name.", target: ".qcf-plate--btn",
      watch: seen(has('.study-rail-wrap[data-visible="true"] .canvas-tool-rail')) }],
  },
  {
    part: 2, title: "The pen.",
    body:  "Write between the lines, circle a word, underline a phrase. It stays exactly where you put it.",
    view: { mode: "canvas", study: true }, reveal: ["pen", "undo"],
    tasks: [
      { label: "Choose the pen.", target: '.ctr-fold[data-open="true"] .ctr-btn[data-tool="pen"]', watch: seen(has('.ctr-btn[data-tool="pen"][data-active="true"]')) },
      { label: "Underline a word on the page.", target: ".qcf-page", watch: drewWith("pen") },
    ],
  },
  {
    part: 2, title: "Colours.",
    body:  "Tap the pen once more and its colours and sizes open beside it.",
    view: { mode: "canvas", study: true },
    tasks: [
      { label: "Tap the pen again to open its colours.", target: '.ctr-fold[data-open="true"] .ctr-btn[data-tool="pen"]',
        watch: seen(has('.ctr-popover[data-open="true"] .ctr-swatches')) },
      { label: "Pick blue.", target: '.ctr-popover[data-open="true"] .ctr-swatches', watch: seen(has('.ctr-swatch[title="Blue"][data-active="true"]')) },
      { label: "Write something in blue.", target: ".qcf-page", watch: drewWith("pen") },
    ],
  },
  {
    part: 2, title: "Undo.",
    body:  "Undo takes back the last thing you did, and Redo puts it back. ⌘Z and ⌘⇧Z work too.",
    view: { mode: "canvas", study: true }, reveal: ["redo"],
    tasks: [{ label: "Press Undo.", target: '.ctr-fold[data-open="true"] .ctr-btn[title^="Undo"]', watch: clicked(CHROME.undo) }],
  },
  {
    part: 2, title: "The highlighter.",
    body:  "A see-through marker for the words that matter.",
    view: { mode: "canvas", study: true }, reveal: ["highlight"],
    tasks: [
      { label: "Choose the highlighter.", target: '.ctr-fold[data-open="true"] .ctr-btn[data-tool="highlight"]', watch: seen(has('.ctr-btn[data-tool="highlight"][data-active="true"]')) },
      { label: "Highlight a word.", target: ".qcf-page", watch: drewWith("highlight") },
    ],
  },
  {
    part: 2, title: "The eraser.",
    body:  "Rub out any line. Nothing is lost for good: erased writing is kept for 30 days and can be brought back.",
    view: { mode: "canvas", study: true }, reveal: ["eraser"],
    tasks: [
      { label: "Choose the eraser.", target: '.ctr-fold[data-open="true"] .ctr-btn[data-tool="eraser"]', watch: seen(has('.ctr-btn[data-tool="eraser"][data-active="true"]')) },
      { label: "Rub out your highlight.", target: ".qcf-page", watch: drewWith("eraser") },
    ],
  },
  {
    part: 2, title: "Three more tools.",
    body:  "The arrow joins one word to another, the text box types on the page, and Select ink lets you move what you wrote. The hand moves the page around.",
    target: ".canvas-tool-rail", view: { mode: "canvas", study: true }, reveal: ["arrow", "text", "lasso"],
  },
  {
    part: 2, title: "An āyah of its own.",
    body:  "Every āyah, and every word, can hold notes of its own. The rest of your writing steps back while you work on it.",
    view: { mode: "canvas", study: true, unfocus: true },
    tasks: [{ label: "Tap an āyah’s number.", target: ".qcf-page", watch: seen(has(".anchor-session-chip")) }],
  },
  {
    part: 2, title: "Two places to write.",
    body:  "Each āyah has two separate spaces: In page, beside the printed text, and Āyah alone, with its English. What you write in one does not show in the other. A dot on the switch tells you the other one has writing.",
    view: { mode: "canvas", study: true },
    tasks: [
      { label: "Press Āyah alone.", target: ".anchor-session-view", watch: seen(ayahViewPressed("Āyah alone")) },
      { label: "Press In page to go back.", target: ".anchor-session-view", watch: seen(ayahViewPressed("In page")) },
    ],
  },
  {
    part: 2, title: "Back to reading.",
    body:  "Done puts the tools away. Your writing stays on the page.",
    view: { mode: "canvas", study: true },
    tasks: [{ label: "Press Done.", target: ".study-bar-done", watch: seen(() => !document.querySelector('.study-rail-wrap[data-visible="true"]')) }],
  },
  // ── Part 3: sources ───────────────────────────────────────────────────────
  {
    part: 3, title: "116 tafāsīr.",
    body:  "Classical commentary in 33 languages for every āyah. Highlight a line and embed just that into your notes, or the whole entry.",
    view: { mode: "editor" }, left: true, reveal: ["tafsir"],
    tasks: [
      { label: "Press Tafsir.", target: CHROME.tafsir, watch: seen(has('.drawer-overlay[data-open="true"]')) },
      { label: "Have a look, then close it.", watch: seen(() => !document.querySelector('.drawer-overlay[data-open="true"]')) },
    ],
  },
  {
    part: 3, title: "Whole books.",
    body:  "The Library holds whole tafsīr books, sūrah by sūrah. Some are read aloud, with the words lit as they are said. Tap any word for its meaning.",
    view: { mode: "editor" }, reveal: ["library"],
    tasks: [
      { label: "Press Library.", target: CHROME.library, watch: seen(has(".libp")) },
      { label: "Have a look, then close it.", watch: seen(() => !document.querySelector(".libp")) },
    ],
  },
  {
    part: 3, title: "The recitation.",
    body:  "Listen to the sūrah while you read or write.",
    view: { mode: "editor" }, reveal: ["recitation"],
    tasks: [
      { label: "Press the speaker.", target: CHROME.recitation, watch: seen(has(".rec")) },
      { label: "Press it again to close the player.", target: CHROME.recitation, watch: seen(() => !document.querySelector(".rec")) },
    ],
  },
  {
    part: 3, title: "Ask Lab AI.",
    body:  "It searches the tafāsīr and shows you where each part of its answer comes from.",
    view: { mode: "editor" }, left: true, reveal: ["ask"],
    tasks: [
      { label: "Press Ask.", target: CHROME.ask, watch: seen(has(".lab")) },
      { label: "Ask it something, or pick a suggestion.", target: ".lab", watch: seen(has(".lab-turn")) },
    ],
  },
  // ── Part 4: organising and sharing ────────────────────────────────────────
  {
    part: 4, title: "Your pages.",
    body:  "Give each part of your study its own page. They are listed here under the sūrah, and the search finds one by its title.",
    view: { mode: "editor" }, reveal: ["sidebar", "crumbs"],
    tasks: [
      { label: "Press + at the top of the list.", target: '.sidebar-head-btn[title="New page"]', watch: seen(has(".sidebar-new-page-input")) },
      { label: "Name it, say Reflections, and press Enter.", target: ".sidebar-new-page-form",
        watch: seen(() => {
          const m = location.pathname.match(/\/pages\/([^/]+)/);
          return !!m && m[1] !== getTour()?.pageId;
        }) },
    ],
  },
  {
    part: 4, title: "Bookmarks.",
    body:  "Mark the place you are at, and it waits for you on your dashboard.",
    view: { mode: "editor" }, reveal: ["bookmark"],
    tasks: [{ label: "Press the bookmark.", target: CHROME.bookmark, watch: clicked(CHROME.bookmark) }],
  },
  {
    part: 4, title: "Take it with you.",
    body:  "Download any page as a text file, to keep or to share.",
    target: CHROME.download, view: { mode: "editor" }, reveal: ["download"],
  },
  {
    part: 4, title: "Study together.",
    body:  "Invite others to a workspace and you write on the same pages live, each person’s name on their cursor. This shows whether you are connected.",
    target: CHROME.live, view: { mode: "editor" }, reveal: ["live"],
  },
  {
    part: 4, title: "All 114 sūrahs.",
    body:  "Workspace home lays out every sūrah. The ones with work in them are marked, and opening any other starts it.",
    view: { mode: "editor" }, reveal: ["rail"],
    tasks: [{ label: "Press Workspace home, at the bottom of the list.", target: ".sidebar-footer-link", watch: seen(() => onWorkspaceHome(location.pathname)) }],
  },
];

const TOTAL_STEPS = STEPS.length;

/** The <style> that hides what the tour has not reached, and makes what it just reached glow. */
function applyFocus(step: number | null) {
  const id = "tl-tour-focus";
  let el = document.getElementById(id) as HTMLStyleElement | null;
  if (step == null || step < 1 || step >= TOTAL_STEPS) { el?.remove(); return; }
  const shown = new Set(STEPS.slice(0, step + 1).flatMap((x) => x.reveal ?? []));
  const now = new Set(STEPS[step].reveal ?? []);
  const hiddenKeys = Object.keys(CHROME).filter((k) => !shown.has(k));
  // the tool rail closes up around what it holds back; the top bar keeps its places, so nothing jumps
  const hidden = hiddenKeys.filter((k) => !CHROME[k].startsWith(".ctr-btn")).map((k) => CHROME[k]);
  const gone = hiddenKeys.filter((k) => CHROME[k].startsWith(".ctr-btn")).map((k) => CHROME[k]);
  const fresh = [...now].map((k) => CHROME[k]).filter(Boolean);
  const css =
    (hidden.length ? `:is(${hidden.join(", ")}) { visibility: hidden !important; pointer-events: none !important; }\n` : "") +
    (gone.length ? `:is(${gone.join(", ")}) { display: none !important; }\n` : "") +
    (fresh.length ? `:is(${fresh.join(", ")}) { animation: tr-reveal 1.8s cubic-bezier(0.2, 0.8, 0.2, 1) both; }\n` : "");
  if (!el) { el = document.createElement("style"); el.id = id; document.head.appendChild(el); }
  el.textContent = css;
}

/** Ask the workspace for exactly what a step shows. */
function show(view: View | undefined) {
  if (!view) return;
  window.dispatchEvent(new CustomEvent("tl-tour-mode", { detail: view.mode }));
  window.dispatchEvent(new CustomEvent("tl-tour-panels", {
    detail: { tafsir: !!view.tafsir, ai: !!view.ai, formatting: !!view.formatting },
  }));
  /* Study Mode belongs to the Mushaf, which mounts after the mode switch;
     give it a moment to be there to hear the request. An āyah's notes, opened
     by the visitor's own tap, close when they step back into Study Mode. */
  if (view.mode === "canvas") {
    const act = (detail: string) => window.dispatchEvent(new CustomEvent("tl-tour-action", { detail }));
    setTimeout(() => act(view.study ? "study" : "leave-study"), 350);
    if (view.study && view.unfocus) setTimeout(() => act("unfocus"), 750);
  }
}

const TUTORIAL_WORKSPACE = "Tutorial Workspace";
const TUTORIAL_PAGE      = "The Names of al-Fātiḥah";

/** The visitor's existing tutorial page, if they have one. */
async function findTutorialPage(): Promise<{ workspaceId: string; pageId: string } | null> {
  try {
    const res = await fetch("/api/workspaces");
    if (!res.ok) return null;
    const { workspaces = [] } = await res.json() as { workspaces?: { id: string; name: string }[] };
    for (const ws of workspaces.filter((w) => w.name === TUTORIAL_WORKSPACE)) {
      const pr = await fetch(`/api/workspaces/${ws.id}/surahs/1/pages`);
      if (!pr.ok) continue;
      const { pages = [] } = await pr.json() as { pages?: { id: string; title: string }[] };
      const page = pages.find((p) => p.title === TUTORIAL_PAGE);
      if (page) return { workspaceId: ws.id, pageId: page.id };
    }
  } catch { /* fall through and build a fresh one */ }
  return null;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function TourBubble() {
  const [tour,    setLocal]   = useState<TourState | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState<string | null>(null);
  const pathname = usePathname();
  const router   = useRouter();
  const busy     = useRef(false);

  // ── Sync from localStorage ────────────────────────────────────────────────
  useEffect(() => {
    function sync() { setLocal(getTour()); }
    sync();
    window.addEventListener("tl-tour-update", sync);
    window.addEventListener("storage",         sync);
    return () => {
      window.removeEventListener("tl-tour-update", sync);
      window.removeEventListener("storage",         sync);
    };
  }, []);

  /* ── Arriving from /beta ──────────────────────────────────────────────────
     /api/beta/start has already built the workspace, the seeded page and the
     Connections that step 0 would otherwise create from the browser, so the
     tour joins at step 1 with those ids taken from the URL it landed on.
     Starting at 0 here would build a SECOND workspace and leave the visitor
     looking at the wrong one. The flag leaves the address bar at once, or
     the tour would restart on every reload. */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("tour") !== "1") return;

    const m = pathname.match(/^\/workspaces\/([^/]+)(?:\/surahs\/\d+\/pages\/([^/]+))?/);
    // Replaying is the point of following this link, so a finished tour must not suppress it.
    localStorage.removeItem("tl-tutorial-done");
    setTour({ active: true, step: m?.[2] ? 1 : 0, intro: !!m?.[2], workspaceId: m?.[1], pageId: m?.[2] });

    url.searchParams.delete("tour");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [pathname]);

  // ── Auto-advance when the visitor gets to the page on their own ──────────
  useEffect(() => {
    const t = getTour();
    if (!t?.active) return;
    if (onSurah(pathname) && t.step === 0) setTour({ ...t, step: 1, intro: true });
  }, [pathname]);

  /* Arriving on the page at a step (a reload, or straight from step 0): put
     the workspace in that step's view once it has had a moment to mount. */
  useEffect(() => {
    const t = getTour();
    if (!t?.active || !onSurah(pathname) || t.step < 1 || t.step >= TOTAL_STEPS) return;
    const id = setTimeout(() => show(STEPS[t.step].view), 600);
    return () => clearTimeout(id);
  }, [pathname]);

  const stepNo  = tour?.active ? tour.step : -1;
  const tasks   = stepNo >= 1 && stepNo < TOTAL_STEPS ? STEPS[stepNo].tasks ?? [] : [];
  /* Tasks are done in order; the count lives in the tour's saved state
     (lib/tour) so it survives the page change a task can cause. */
  const doneN   = tour?.done ?? 0;
  const current = tasks[doneN];

  /* Watch for the task in hand, and only that one. A short wait first, so
     the state a step sets up (Back to "Press Split" leaves Split for Notes)
     is in place before anything is read. */
  useEffect(() => {
    if (!current) return;
    let stop: (() => void) | undefined;
    let fired = false;
    const start = window.setTimeout(() => {
      stop = current.watch(() => {
        if (fired) return;
        fired = true;
        const t = getTour();
        if (t?.active && t.step === stepNo) setTour({ ...t, done: doneN + 1 });
      });
    }, doneN === 0 ? 450 : 0);      // only a step's first task waits; the next is watched at once, or a quick stroke is missed
    return () => { window.clearTimeout(start); stop?.(); };
  }, [current, stepNo, doneN]);

  /* Hooks must run unconditionally, so the target is resolved here rather
     than beside the render where the early returns live. The spotlight is
     on the control for the task in hand, then on what the step is about. */
  const spotRect = useSpotlightTarget(
    stepNo >= 0 && stepNo < TOTAL_STEPS ? current?.target ?? STEPS[stepNo]?.target : null,
  );

  /* Focus: hide what the tour has not reached yet. Only on the tutorial pages,
     and gone the moment the tour ends, pauses, or the step is the finale. */
  const focusStep = tour?.active && (onSurah(pathname) || onWorkspaceHome(pathname)) ? tour.step : null;
  useEffect(() => {
    applyFocus(focusStep);
  }, [focusStep]);
  useEffect(() => () => applyFocus(null), []);

  const dismiss = useCallback(() => {
    setLeaving(true);
    setTimeout(() => { clearTour(); setLocal(null); setLeaving(false); }, 260);
  }, []);

  /** Move to a step, putting the workspace in the view that step explains. */
  const goTo = useCallback((t: TourState, step: number) => {
    setError(null);
    setTour({ ...t, step, done: 0, intro: false });
    setLocal({ ...t, step, done: 0, intro: false });
    if (step < TOTAL_STEPS) show(STEPS[step].view);
  }, []);

  /* Back never undoes anything: no step after the first creates data. Step
     0 builds the workspace, so the tour never goes back to it. */
  const back = useCallback(() => {
    const t = getTour();
    if (!t || busy.current || t.step <= 1) return;
    goTo(t, t.step - 1);
  }, [goTo]);

  // ── Next ──────────────────────────────────────────────────────────────────
  const next = useCallback(async () => {
    const t = getTour();
    if (!t || busy.current) return;
    setError(null);

    if (t.step === 0) {
      busy.current = true;
      setLoading(true);
      try {
        /* Replaying the tour, or a demo account that was seeded with one,
           goes back to the tutorial workspace it already has rather than
           building another beside it every time. */
        const existing = await findTutorialPage();
        if (existing) {
          setTour({ ...t, step: 1, intro: true, ...existing });
          pushWithSplash(router, `/workspaces/${existing.workspaceId}/surahs/1/pages/${existing.pageId}`);
          return;
        }

        const wsRes = await fetch("/api/workspaces", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ name: TUTORIAL_WORKSPACE, type: "private" }),
        });
        if (!wsRes.ok) throw new Error("Couldn’t make the tutorial workspace. Try again.");
        const wsBody = await wsRes.json();
        const workspace = wsBody.workspace ?? wsBody;

        await fetch(`/api/workspaces/${workspace.id}/surahs`, {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ surahNumber: 1 }),
        });

        /* The page has real notes in it: walking actual study notes shows
           what each feature is for, where an empty page could only describe it. */
        const pgRes = await fetch(`/api/workspaces/${workspace.id}/surahs/1/pages`, {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ title: TUTORIAL_PAGE, tiptapContent: fatihaNotesDoc() }),
        });
        if (!pgRes.ok) throw new Error("Couldn’t open the tutorial page. Try again.");
        const pgBody = await pgRes.json();
        const page = pgBody.page ?? pgBody;

        /* Two Connections, so /link has something to show. A missing demo
           Connection is not worth stopping the tour for. */
        await Promise.allSettled(DEMO_CONNECTIONS.map((c) =>
          fetch(`/api/workspaces/${workspace.id}/connections`, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({ ...c, tags: [...c.tags] }),
          })));

        setTour({ ...t, step: 1, intro: true, workspaceId: workspace.id, pageId: page.id });
        pushWithSplash(router, `/workspaces/${workspace.id}/surahs/1/pages/${page.id}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Setting up didn’t work. Try again.");
      } finally {
        setLoading(false);
        /* eslint-disable-next-line require-atomic-updates --
           `busy` is a re-entrancy mutex, not derived state: the guard at the
           top of next() and the `busy.current = true` above sit in the same
           tick, so two clicks cannot both get past it. Releasing it here is
           the only correct place, or the tour would wedge. */
        busy.current = false;
      }
    } else if (t.intro) {
      setTour({ ...t, intro: false });
    } else if (t.step + 1 < TOTAL_STEPS && STEPS[t.step + 1].part !== STEPS[t.step].part) {
      // a new part: its card first, over the view its first step needs
      setTour({ ...t, step: t.step + 1, done: 0, intro: true });
      show(STEPS[t.step + 1].view);
    } else if (t.step < TOTAL_STEPS) {
      goTo(t, t.step + 1);
    } else {
      dismiss();
    }
  }, [router, dismiss, goTo]);

  if (!tour?.active) return null;
  const step = tour.step;

  // ── Visibility guard ──────────────────────────────────────────────────────
  /* The last step's task is to open the workspace home, so it is shown
     there as well. */
  const wrongPage =
    (step === 0 && !onHome(pathname)) ||
    (step >= 1 && step < TOTAL_STEPS && !onSurah(pathname) &&
      !(step === TOTAL_STEPS - 1 && onWorkspaceHome(pathname)));
  if (wrongPage && step < TOTAL_STEPS) return null;

  // ── Finale ────────────────────────────────────────────────────────────────
  if (step >= TOTAL_STEPS) {
    return (
      <div className={`tr-finale${leaving ? " tr-out" : " tr-in"}`} role="dialog" aria-label="Tour finished">
        <div className="tr-finale-card">
          <p className="tr-bismillah-ar" lang="ar" dir="rtl">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</p>
          <h2 className="tr-finale-title">You’re ready.</h2>
          <p className="tr-finale-msg">
            Your tutorial workspace stays on your dashboard, where you can also start book study, the Forty Ḥadīth, boards and Arabic. May your study be of benefit.
          </p>
          <button className="tr-begin-btn" onClick={dismiss} autoFocus>Begin studying</button>
        </div>
      </div>
    );
  }

  // ── A part's opening card ─────────────────────────────────────────────
  const s = STEPS[Math.min(step, TOTAL_STEPS - 1)];
  if (step >= 1 && tour.intro) {
    const part = PARTS[s.part - 1];
    const first = s.part === 1;
    return (
      <div className={`tr-part${leaving ? " tr-out" : " tr-in"}`} role="dialog" aria-label={`Part ${s.part}: ${part.title}`}>
        <div className="tr-part-card">
          {first ? (
            <>
              <h2 className="tr-part-title">One thing at a time.</h2>
              <p className="tr-part-about">
                The rest of the app stays out of the way until we get to it. Four short parts, about {PARTS.reduce((n, p) => n + p.minutes, 0)} minutes, and you can stop between any two.
              </p>
              <ol className="tr-part-list">
                {PARTS.map((p) => (
                  <li key={p.title}><b>{p.title}</b><span>{p.about}</span></li>
                ))}
              </ol>
            </>
          ) : (
            <>
              <p className="tr-part-kicker">Part {s.part} of {PARTS.length}, about {part.minutes} minutes</p>
              <h2 className="tr-part-title">{part.title}.</h2>
              <p className="tr-part-about">{part.about}</p>
            </>
          )}
          <div className="tr-part-actions">
            <button className="tr-begin-btn" onClick={next} autoFocus>{first ? "Start" : `Start part ${s.part}`}</button>
            {first
              ? <button className="tr-part-quiet" onClick={dismiss}>I know my way around</button>
              : <button className="tr-part-quiet" onClick={() => { pauseTour(); setLocal(getTour()); }}>Stop here for now</button>}
          </div>
          {!first && <p className="tr-part-note">Stopping keeps your place. Carry on from your dashboard whenever you like.</p>}
        </div>
      </div>
    );
  }

  // ── A step ────────────────────────────────────────────────────────────────
  const last = step === TOTAL_STEPS - 1;
  const ready = doneN >= tasks.length;
  const inPart = step === 0 ? [] : STEPS.map((x, i) => [x, i] as const).filter(([x]) => x.part === s.part);
  const at = inPart.findIndex(([, i]) => i === step);

  return (
    <>
      {/* Dims the page and cuts a hole around what this step is about. It
          draws nothing when the step has no target or the target is off
          screen, so the card always works even if a selector goes stale. */}
      <TourSpotlight rect={spotRect} />
      <div
        className={`tr-bubble${s.left ? " tr-bubble--left" : ""}${leaving ? " tr-out" : " tr-in"}`}
        role="dialog" aria-live="polite" aria-label="Tour"
      >
        <div className="tr-bubble-top">
          <span className="tr-count">{step === 0 ? "Tour" : PARTS[s.part - 1].title}</span>
          <button className="tr-skip" onClick={dismiss}>{step === 0 ? "Not now" : "End tour"}</button>
        </div>
        {step > 0 && (
          <div className="tr-dots" aria-label={`Step ${at + 1} of ${inPart.length}`}>
            {inPart.map(([, i], k) => <i key={i} data-state={k < at ? "done" : k === at ? "now" : "later"} />)}
          </div>
        )}

        {/* Keyed so each step's words arrive, rather than swapping in place. */}
        <div className="tr-step" key={step}>
          <h3 className="tr-title">{s.title}</h3>
          <p className="tr-body">{s.body}</p>
        </div>

        {/* One instruction at a time: the one in hand, then a tick. */}
        {tasks.length > 0 && (
          <div className="tr-do" key={`do-${step}-${doneN}`} data-state={ready ? "done" : "now"}>
            <span className="tr-do-mark" aria-hidden />
            <span className="tr-do-label">{ready ? "Done. Well done." : current?.label}</span>
            {!ready && tasks.length > 1 && <span className="tr-do-n">{doneN + 1} of {tasks.length}</span>}
          </div>
        )}

        {error && <p className="tr-error" role="alert">{error}</p>}

        <div className="tr-actions">
          {step > 1 && (
            <button className="tr-back-btn" onClick={back} disabled={loading}>Back</button>
          )}
          <button className="tr-next-btn" data-ready={ready ? "true" : "false"} onClick={next} disabled={loading}>
            {loading ? "Setting up…" : step === 0 ? "Show me round" : !ready ? "Skip this" : last ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </>
  );
}
