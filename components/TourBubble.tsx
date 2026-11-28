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
import { getTour, setTour, clearTour, type TourState } from "@/lib/tour";
import TourSpotlight, { useSpotlightTarget } from "./TourSpotlight";

// ── Route matchers ────────────────────────────────────────────────────────────
const onHome  = (p: string) => p.startsWith("/home");
const onSurah = (p: string) => /^\/workspaces\/[^/]+\/surahs/.test(p);
const onWorkspaceHome = (p: string) => /^\/workspaces\/[^/]+\/?$/.test(p);

type Mode = "editor" | "canvas" | "split";
interface View { mode: Mode; tafsir?: boolean; ai?: boolean; formatting?: boolean; study?: boolean }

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

const pressed = (label: string) =>
  has(`.mode-btn[aria-label="${label}"][data-active="true"]`);
const ayahViewPressed = (text: string) => () =>
  [...document.querySelectorAll('.anchor-session-view button[aria-pressed="true"]')]
    .some((b) => b.textContent?.trim() === text);

/* Every target is a selector that exists in the shipped UI; a tour that
   points at nothing is worse than no tour. A step whose target is not on
   screen is narrated without a spotlight. Copy follows the house rules: what
   the app really does, in plain words, no em dashes. */
const STEPS: readonly {
  title: string; body: string; target?: string; view?: View;
  /** What the visitor does here, in order. No tasks: just Next. */
  tasks?: readonly Task[];
  /** The card sits on the left, clear of a drawer that opens on the right. */
  left?: boolean;
}[] = [
  {
    title: "Welcome to TafsirLab.",
    body:  "We’ll open a tutorial workspace with real notes on al-Fātiḥah and show you round it. It takes about two minutes.",
  },
  {
    title: "Your study sheet.",
    body:  "These are real notes on the names of al-Fātiḥah. Click any empty spot and a text box opens right there, as in OneNote. Paste from OneNote or Word and it arrives tidy.",
    target: ".page-editor",
    view:  { mode: "editor" },
    tasks: [
      { label: "Click into the notes and type a few words.", watch: typedIn(".page-editor") },
    ],
  },
  {
    title: "Type / for anything.",
    body:  "/ayah 2:255 puts a verse into your notes, /tafsir a passage of commentary, and /link joins two passages.",
    target: ".page-editor",
    view:  { mode: "editor" },
    tasks: [
      { label: "Type / at the start of a new line.", watch: seen(has(".slash-palette")) },
      { label: "Pick anything from the menu, or press Esc.", target: ".slash-palette", watch: seen(() => !document.querySelector(".slash-palette")) },
    ],
  },
  {
    title: "Formatting, when you want it.",
    body:  "Headings, colour, highlight, lists and tables live here. Select any text and a small toolbar appears beside it as well.",
    view:  { mode: "editor" },
    tasks: [
      { label: "Press Formatting.", target: '.topbar-actions [title$="formatting"]',
        watch: seen(has('.topbar-actions [title$="formatting"][data-active="true"]')) },
    ],
  },
  {
    title: "Write with a pen.",
    body:  "On an iPad, the Apple Pencil writes straight onto your notes, with a pen, highlighter and eraser. Fingers still scroll and the keyboard still types.",
    target: ".page-editor",
    view:  { mode: "editor" },
  },
  {
    title: "Four ways to look.",
    body:  "Notes, the Mushaf, Split for both side by side, and Board, a blank whiteboard for working something out.",
    view:  { mode: "editor" },
    tasks: [
      { label: "Press Split.", target: ".mode-btn--split", watch: seen(pressed("Split")) },
    ],
  },
  {
    title: "The Mushaf.",
    body:  "Every page as it is printed. The arrows in the corner, or the arrow keys, turn the page.",
    view:  { mode: "split" },
    tasks: [
      { label: "Press Mushaf.", target: '.mode-btn[aria-label="Mushaf"]', watch: seen(pressed("Mushaf")) },
    ],
  },
  {
    title: "Study Mode.",
    body:  "Pen, highlighter, arrow, eraser and lasso, right on the page. Done takes you back to reading, and your ink stays where you left it.",
    view:  { mode: "canvas" },
    tasks: [
      { label: "Press Study, on the sūrah’s name.", target: ".qcf-plate--btn",
        watch: seen(has('.study-rail-wrap[data-visible="true"] .canvas-tool-rail')) },
      { label: "Choose the pen.", target: '.ctr-fold[data-open="true"] .ctr-btn[data-tool="pen"]',
        watch: seen(has('.ctr-btn[data-tool="pen"][data-active="true"]')) },
      { label: "Underline a word on the page.", target: ".qcf-page", watch: drewOnMushaf },
    ],
  },
  {
    title: "An āyah of its own.",
    body:  "An āyah, or a single word, can have notes of its own, kept with it; the rest of your ink steps back while you write.",
    view:  { mode: "canvas", study: true },
    tasks: [
      { label: "Tap a word, or an āyah’s number.", target: ".qcf-page", watch: seen(has(".anchor-session-chip")) },
      { label: "Press Āyah alone, to see just that āyah with its English.", target: ".anchor-session-view",
        watch: seen(ayahViewPressed("Āyah alone")) },
      { label: "Press In page to put it back.", target: ".anchor-session-view", watch: seen(ayahViewPressed("In page")) },
    ],
  },
  {
    title: "116 tafāsīr.",
    body:  "Classical commentary in 33 languages, word by word, and background on each sūrah. Highlight a line and embed just that into your notes, or the whole entry.",
    view:  { mode: "editor" },
    left:  true,
    tasks: [
      { label: "Press Tafsir.", target: '.tb-btn[title="Toggle Tafsīr drawer"]',
        watch: seen(has('.drawer-overlay[data-open="true"]')) },
    ],
  },
  {
    title: "Ask Lab AI.",
    body:  "It searches the tafāsīr and shows you where each part of its answer comes from.",
    view:  { mode: "editor" },
    left:  true,
    tasks: [
      { label: "Press Ask.", target: '[aria-label="Lab AI"]', watch: seen(has(".lab")) },
      { label: "Ask it something, or pick a suggestion.", target: ".lab", watch: seen(has(".lab-turn")) },
    ],
  },
  {
    title: "Study together.",
    body:  "Invite others to a workspace and you write on the same pages live, with each person’s name on their cursor.",
    target: ".live-pill",
    view:  { mode: "editor" },
  },
  {
    title: "A page for every part.",
    body:  "Give each part of your study its own page. They are listed here under the sūrah, and the search above finds one by its title.",
    view:  { mode: "editor" },
    tasks: [
      { label: "Press + at the top of the sidebar.", target: '.sidebar-head-btn[title="New page"]',
        watch: seen(has(".sidebar-new-page-input")) },
      { label: "Name it, say Reflections, and press Enter.", target: ".sidebar-new-page-form",
        watch: seen(() => {
          const m = location.pathname.match(/\/pages\/([^/]+)/);
          return !!m && m[1] !== getTour()?.pageId;
        }) },
    ],
  },
  {
    title: "All 114 sūrahs.",
    body:  "Workspace home lays out every sūrah. The ones with work in them are marked, and opening any other starts it.",
    view:  { mode: "editor" },
    tasks: [
      { label: "Press Workspace home.", target: ".sidebar-footer-link", watch: seen(() => onWorkspaceHome(location.pathname)) },
    ],
  },
];

const TOTAL_STEPS = STEPS.length;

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
    if (view.study) setTimeout(() => act("unfocus"), 750);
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
    setTour({ active: true, step: m?.[2] ? 1 : 0, workspaceId: m?.[1], pageId: m?.[2] });

    url.searchParams.delete("tour");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [pathname]);

  // ── Auto-advance when the visitor gets to the page on their own ──────────
  useEffect(() => {
    const t = getTour();
    if (!t?.active) return;
    if (onSurah(pathname) && t.step === 0) setTour({ ...t, step: 1 });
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
    }, 450);
    return () => { window.clearTimeout(start); stop?.(); };
  }, [current, stepNo, doneN]);

  /* Hooks must run unconditionally, so the target is resolved here rather
     than beside the render where the early returns live. The spotlight is
     on the control for the task in hand, then on what the step is about. */
  const spotRect = useSpotlightTarget(
    stepNo >= 0 && stepNo < TOTAL_STEPS ? current?.target ?? STEPS[stepNo]?.target : null,
  );

  const dismiss = useCallback(() => {
    setLeaving(true);
    setTimeout(() => { clearTour(); setLocal(null); setLeaving(false); }, 260);
  }, []);

  /** Move to a step, putting the workspace in the view that step explains. */
  const goTo = useCallback((t: TourState, step: number) => {
    setError(null);
    setTour({ ...t, step, done: 0 });
    setLocal({ ...t, step, done: 0 });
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
          setTour({ ...t, step: 1, ...existing });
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

        setTour({ ...t, step: 1, workspaceId: workspace.id, pageId: page.id });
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

  // ── A step ────────────────────────────────────────────────────────────────
  const s = STEPS[step];
  const last = step === TOTAL_STEPS - 1;
  const ready = doneN >= tasks.length;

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
          <span className="tr-count">{step === 0 ? "Tour" : `${step} of ${TOTAL_STEPS - 1}`}</span>
          <button className="tr-skip" onClick={dismiss}>{step === 0 ? "Not now" : "End tour"}</button>
        </div>

        {/* Keyed so each step's words arrive, rather than swapping in place. */}
        <div className="tr-step" key={step}>
          <h3 className="tr-title">{s.title}</h3>
          <p className="tr-body">{s.body}</p>
        </div>

        {tasks.length > 0 && (
          <ol className="tr-tasks" key={`tasks-${step}`}>
            {tasks.map((x, i) => (
              <li key={i} className="tr-task" data-state={i < doneN ? "done" : i === doneN ? "now" : "later"}>
                <span className="tr-task-mark" aria-hidden />
                <span className="tr-task-label">{x.label}</span>
                {i < doneN && <span className="tr-sr"> Done.</span>}
              </li>
            ))}
          </ol>
        )}

        {error && <p className="tr-error" role="alert">{error}</p>}

        <div className="tr-actions">
          {step > 1 && (
            <button className="tr-back-btn" onClick={back} disabled={loading}>Back</button>
          )}
          <button className="tr-next-btn" data-ready={ready ? "true" : "false"} onClick={next} disabled={loading}>
            {loading ? "Setting up…" : step === 0 ? "Show me round" : !ready ? "Skip" : last ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </>
  );
}
