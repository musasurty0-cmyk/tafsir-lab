"use client";

/**
 * Onboarding — the three-screen explainer shown once, on first arrival.
 *
 * Each screen shows a miniature of the real one, built in HTML from the app's
 * own tokens rather than screenshotted: a screenshot of the app inside the app
 * is stale the moment either changes, and wrong for anyone on the other theme.
 * Rebuilt 28 Nov 2026: the earlier grey-box drawings with curved callouts read
 * as random, and the dashboard one still pointed at a Lab AI banner that had
 * been taken off the page. Keep the miniatures to what the real screens show.
 *
 * Shown when "tl-onboarding" is absent. Skippable from every screen, because a
 * tour you cannot leave is a wall. Re-openable from Settings, so skipping it is
 * not a one-way door.
 */

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight, ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Eraser, Hand, Highlighter,
  Home, Link2, PenLine, Pencil, PieChart, ScrollText, Sparkles, Trophy, Type, Users, X,
} from "lucide-react";

const KEY = "tl-onboarding";

export function markOnboarded()  { try { localStorage.setItem(KEY, "done"); } catch { /* ignore */ } }
export function clearOnboarded() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

// ── Screens in miniature ───────────────────────────────────────────────────
// Each screen is a small working-looking copy of the real one, in HTML with
// the app's own tokens and words, rather than grey boxes with callouts. The
// boxes-and-lines drawings read as random: nothing in them was recognisable
// once you were in the app, and the callout lines crossed each other. Sized
// in em off the figure's width (container query units in CSS), so a phone
// gets the same picture, smaller.

/* Al-Fātiḥah as text_qpc_hafs, the encoding the Uthmanic face is built for
   (memory: Amiri's marks are broken; all Arabic is this face). */
const FATIHAH = [
  "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ ١",
  "ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ ٢",
  "ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ ٣",
  "مَٰلِكِ يَوۡمِ ٱلدِّينِ ٤",
  "إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ ٥",
  "ٱهۡدِنَا ٱلصِّرَٰطَ ٱلۡمُسۡتَقِيمَ ٦",
  "صِرَٰطَ ٱلَّذِينَ أَنۡعَمۡتَ عَلَيۡهِمۡ غَيۡرِ ٱلۡمَغۡضُوبِ عَلَيۡهِمۡ وَلَا ٱلضَّآلِّينَ ٧",
];

/** A pen line under whatever it sits in, drawn as a slightly uneven stroke. */
function Underline() {
  return (
    <svg className="obm-ink obm-ink--under" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden>
      <path d="M 1 5 C 20 3, 45 6.5, 70 4.2 S 92 4, 99 5.5" />
    </svg>
  );
}
/** A loose pen ring around a word. */
function Ring() {
  return (
    <svg className="obm-ink obm-ink--ring" viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden>
      <path d="M 52 4 C 82 2, 98 14, 96 27 C 94 42, 64 48, 40 46 C 14 44, 2 34, 5 21 C 8 9, 30 3, 60 5" />
    </svg>
  );
}

function MushafPage({ study }: { study?: boolean }) {
  return (
    <div className="obm-page" data-study={study ? "true" : undefined}>
      <div className="obm-plate"><span lang="ar" dir="rtl">الفاتحة</span>{!study && <b><Pencil size={10} strokeWidth={2.4} aria-hidden /> Study</b>}</div>
      <div className="obm-ayat" lang="ar" dir="rtl">
        {FATIHAH.map((a, n) => (
          <p key={n} className="obm-ayah" data-on={study && n === 1 ? "true" : undefined}>
            {study && n === 3 ? (
              <>
                <span className="obm-ringed">مَٰلِكِ<Ring /></span>{" "}يَوۡمِ ٱلدِّينِ ٤
              </>
            ) : study && n === 4 ? (
              <span className="obm-under">{a}<Underline /></span>
            ) : a}
          </p>
        ))}
      </div>
    </div>
  );
}

function DashboardMock() {
  const nav: [typeof Home, string][] = [[Home, "Home"], [Users, "Friends"], [PieChart, "Analytics"], [Trophy, "Leaderboard"]];
  return (
    <div className="obm obm--dash">
      <aside className="obm-side">
        <div className="obm-brand"><span>T</span>TafsirLab</div>
        {nav.map(([Icon, label], n) => (
          <div key={label} className="obm-row" data-on={n === 0 ? "true" : undefined}><Icon size="1.1em" aria-hidden />{label}</div>
        ))}
      </aside>
      <div className="obm-main">
        <h3 className="obm-h">Welcome back</h3>
        <p className="obm-muted">Studying Al-Fatihah · Qur’an study</p>
        <div className="obm-resume">
          <div className="obm-resume-body">
            <span className="obm-label">Continue studying</span>
            <p className="obm-resume-surah">Al-Fatihah <span lang="ar" dir="rtl">الفاتحة</span></p>
            <p className="obm-muted">The Names of al-Fātiḥah</p>
          </div>
          <span className="obm-btn">Resume Study <ArrowRight size="1em" aria-hidden /></span>
        </div>
        <div className="obm-ws-head"><b>Your workspaces</b><span className="obm-chip">+ New</span></div>
        <div className="obm-ws">
          {[
            ["QS", "Qur’an study", "Private · 3 sūrahs", "Al-Fatihah", "Today"],
            ["FH", "Forty Ḥadīth", "Group · 12 ḥadīth", "Ḥadīth 12", "Tuesday"],
            ["AR", "Arabic", "Private · 48 words", "Lesson 4", "Sunday"],
          ].map(([i, name, meta, last, when], n) => (
            <div key={name} className="obm-card" data-tone={n}>
              <span className="obm-avatar">{i}</span>
              <b>{name}</b>
              <span className="obm-muted">{meta}</span>
              <span className="obm-card-last"><span>{last}</span><span>{when}</span></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SplitMock() {
  return (
    <div className="obm obm--split">
      <div className="obm-top">
        <span className="obm-crumb">Al-Fatihah / The Names of al-Fātiḥah</span>
        <span className="obm-seg">
          {["Notes", "Mushaf", "Split", "Board"].map((m) => <i key={m} data-on={m === "Split" ? "true" : undefined}>{m}</i>)}
        </span>
        <span className="obm-crumb obm-tools"><BookOpen size="1em" aria-hidden /> Tafsir <Sparkles size="1em" aria-hidden /> Ask</span>
      </div>
      <div className="obm-panes">
        <div className="obm-notes">
          <h4>The Names of Sūrat al-Fātiḥah</h4>
          <p>Seven names, each naming something different the sūrah does.</p>
          <h5>1. Umm al-Kitāb</h5>
          <blockquote lang="ar" dir="rtl">ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ ٢</blockquote>
          <p className="obm-cite">Tafsīr Ibn Kathīr</p>
          <p className="obm-typing">/ta<span className="obm-caret" /></p>
          <div className="obm-slash">
            <div data-on="true"><ScrollText size="1em" aria-hidden /><span><b>Tafsir block</b>Commentary on a verse</span></div>
            <div><BookOpen size="1em" aria-hidden /><span><b>Ayah block</b>A verse or a range</span></div>
            <div><Link2 size="1em" aria-hidden /><span><b>Link passage</b>Join two passages</span></div>
          </div>
        </div>
        <div className="obm-mushaf"><MushafPage /></div>
      </div>
    </div>
  );
}

function StudyMock() {
  const tools = [Hand, PenLine, Highlighter, ArrowUpRight, Type, Eraser];
  return (
    <div className="obm obm--study">
      <div className="obm-session">
        <span>Āyah notes <b>1:2</b></span>
        <span className="obm-seg obm-seg--small"><i data-on="true">In page</i><i>Āyah alone</i></span>
        <span className="obm-done">Done</span>
      </div>
      <div className="obm-rail">
        {tools.map((Icon, n) => <span key={n} data-on={n === 1 ? "true" : undefined}><Icon size="1.15em" aria-hidden /></span>)}
      </div>
      <div className="obm-stage">
        <MushafPage study />
        <div className="obm-note">
          <span className="obm-label">1:2</span>
          <p>Praise comes before any asking. The sūrah teaches the order of a duʿāʾ.</p>
        </div>
      </div>
    </div>
  );
}

// ── Screens ────────────────────────────────────────────────────────────────

const SCREENS = [
  {
    title:    "Your dashboard.",
    subtitle: "Pick up where you left off, or open a workspace for the Qur’an, a book, ḥadīth or Arabic.",
    cta:      "Next",
    Mock:     DashboardMock,
  },
  {
    title:    "Notes beside the Mushaf.",
    subtitle: "Write your notes with the page they are about open next to them. Type / to bring in an āyah, a tafsīr or a link.",
    cta:      "Next",
    Mock:     SplitMock,
  },
  {
    title:    "Write on the page itself.",
    subtitle: "Study Mode puts a pen, highlighter and arrows on the Mushaf. Tap a word or an āyah and it gets notes of its own.",
    cta:      "Get started",
    Mock:     StudyMock,
  },
];

interface Props {
  /** Force it open regardless of storage — how Settings replays it. */
  open?:     boolean;
  onClose?:  () => void;
}

export default function Onboarding({ open, onClose }: Props) {
  const [show, setShow] = useState(false);
  const [i, setI]       = useState(0);

  // Checked after hydration; reading storage during render would make the
  // server's HTML and the first client paint disagree.
  useEffect(() => {
    if (open) { setShow(true); return; }
    try { setShow(localStorage.getItem(KEY) !== "done"); }
    catch { setShow(false); }
  }, [open]);

  const finish = useCallback(() => {
    markOnboarded();
    setShow(false);
    setI(0);
    onClose?.();
  }, [onClose]);

  const next = useCallback(() => {
    setI((n) => (n >= SCREENS.length - 1 ? (finish(), n) : n + 1));
  }, [finish]);
  const prev = useCallback(() => setI((n) => Math.max(0, n - 1)), []);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape")     finish();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft")  prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show, finish, next, prev]);

  if (!show) return null;

  const s = SCREENS[i];
  const Mock = s.Mock;

  return (
    <div className="ob" role="dialog" aria-modal="true" aria-label="Welcome to Tafsir Lab">
      <div className="ob-progress" aria-hidden>
        <span className="ob-progress-fill" style={{ width: `${((i + 1) / SCREENS.length) * 100}%` }} />
      </div>

      <button className="ob-nav ob-nav--prev" onClick={prev} disabled={i === 0} aria-label="Previous">
        <ChevronLeft size={22} />
      </button>
      <button className="ob-nav ob-nav--next" onClick={next} aria-label="Next">
        <ChevronRight size={22} />
      </button>
      <button className="ob-skip" onClick={finish}>
        Skip <X size={14} aria-hidden />
      </button>

      {/* Keyed so each screen animates in rather than swapping text in place. */}
      <div className="ob-screen" key={i}>
        <h1 className="ob-title">{s.title}</h1>
        <p className="ob-sub">{s.subtitle}</p>
        <div className="ob-figure" aria-hidden><Mock /></div>
        <button className="ob-cta" onClick={next}>{s.cta}</button>
      </div>

      <div className="ob-dots" role="tablist" aria-label="Screens">
        {SCREENS.map((sc, n) => (
          <button
            key={sc.title} role="tab" aria-selected={n === i}
            aria-label={sc.title}
            className="ob-dot" data-active={n === i ? "true" : "false"}
            onClick={() => setI(n)}
          />
        ))}
      </div>
    </div>
  );
}
