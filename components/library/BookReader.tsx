"use client";

/**
 * Reading a Library book: one sūrah at a time, the āyāt grouped as the
 * commentary groups them, the commentary once after each group.
 *
 * A book with a recording (al-Muyassar, al-Mukhtaṣar) has a player at the foot. The
 * recording of a sūrah can be several files; the player treats them as one
 * timeline and runs on into the next sūrah when one ends, like an audiobook.
 * The files stream from archive.org straight to the browser.
 *
 * Follow-along: once a sūrah's timings exist (made offline from the
 * recording, served from R2 by the realtime worker), the group being read is
 * lit and kept in view, and tapping a group plays from it. Without them the
 * recording still plays; nothing pretends to follow.
 *
 * Used by the /library page and by the Library panel in a workspace
 * (components/library/LibraryPanel). In the panel each passage can be
 * embedded in the note, the same way the Tafsīr drawer embeds: a
 * "tl:embed-tafsir" event the page editor answers.
 */

import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  ChevronDown, ChevronLeft, ChevronRight, Pause, Play, Plus, Check, RotateCcw, RotateCw, Search, X, Captions, BookOpen,
} from "lucide-react";
import { bookById, inEnglish } from "@/lib/library/books";
import { readPlace, writePlace } from "@/lib/library/place";
import type { LibraryGroup, LibrarySurah } from "@/lib/library/text";
import { chunkParas, forTranslation, headingInEnglish, needsEnglish, splitBlocks, unvowelled, wrapWords } from "@/lib/library/wrap";
import { PARTYKIT_HOST } from "@/lib/collab/config";

export interface ChapterLite { id: number; name: string; arabic: string; meaning: string; ayat: number }

/** The sūrah list, fetched once per visit when the caller has none to give. */
let chaptersCache: Promise<ChapterLite[]> | null = null;
export function loadChapters(): Promise<ChapterLite[]> {
  chaptersCache ??= fetch("/api/library/chapters").then((r) => (r.ok ? r.json() : [])).catch(() => { chaptersCache = null; return []; });
  return chaptersCache;
}

/** Which sūrahs of a book have timings (or subtitles) yet: one small index file per book and kind. */
const indexCache = new Map<string, Promise<Set<number>>>();
function readySurahs(book: string, kind: "times" | "captions" | "words"): Promise<Set<number>> {
  const k = `${book}/${kind}`;
  let p = indexCache.get(k);
  if (!p) {
    // The index grows as sūrahs are done: ask past the day-long browser cache every ten minutes.
    p = fetch(`${mediaUrl(book, kind, "index")}?t=${Math.floor(Date.now() / 600_000)}`)
      .then((r) => (r.ok ? r.json() : { surahs: [] }))
      .then((j: { surahs?: number[] }) => new Set(j.surahs ?? []))
      .catch(() => new Set<number>());
    indexCache.set(k, p);
  }
  return p;
}
const timedSurahs = (book: string) => readySurahs(book, "times");

/** When each word of the commentary is said: per group (keyed by its first āyah), seconds per word (-1: not said), with the parts' real lengths. */
interface WordTimes { v: 1; durs: number[]; groups: Record<string, number[]> }

/** Subtitles of a sūrah: the commentary line by line ([part, start, end, Arabic, English]) and the āyāt in English. */
interface Subtitles { v: 1; lines: [number, number, number, string, string][]; ayahEn: (string | null)[] }

/** Per-sūrah timings: for each āyah, the [part, second] its reading starts at. */
interface Times { v: 1; ayah: (readonly [number, number] | null)[] }

const RATES = [1, 1.25, 1.5, 0.75] as const;
const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`;
};
function mediaUrl(book: string, kind: "times" | "captions" | "words", surah: number | "index") {
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(PARTYKIT_HOST);
  const name = surah === "index" ? "index" : String(surah).padStart(3, "0");
  return `${local ? "http" : "https"}://${PARTYKIT_HOST}/media/library/${book}/${kind}/${name}.json`;
}
const timesUrl = (book: string, surah: number | "index") => mediaUrl(book, "times", surah);

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default function BookReader({ bookId, chapters: given, initialSurah, initialAyah = null, onBack, backLabel = "Library", actions, embed = false, syncUrl = false }: {
  bookId: string;
  chapters?: ChapterLite[];
  initialSurah: number | null;
  /** The āyah to open at, in a sūrah that comes in parts. */
  initialAyah?: number | null;
  onBack: () => void;
  backLabel?: string;
  /** Extra controls at the end of the bar (the panel's size and close). */
  actions?: ReactNode;
  /** Offer "Embed" on each passage (in a workspace, where a note can take it). */
  embed?: boolean;
  /** Keep ?s= in the address in step with the sūrah (the /library page). */
  syncUrl?: boolean;
}) {
  const book = bookById(bookId)!;
  const [loaded, setLoaded] = useState<ChapterLite[]>(given ?? []);
  useEffect(() => { if (!given) loadChapters().then(setLoaded); }, [given]);
  const chapters = given ?? loaded;
  const [surah, setSurahRaw] = useState<number>(initialSurah ?? 1);
  /* A long sūrah of a stored book comes a part at a time. `piece` is the one on screen; `want` is an āyah
     asked for before the parts are known, which the first answer turns into its part. */
  const [piece, setPiece] = useState(0);
  const want = useRef<number | null>(initialSurah ? initialAyah : null);
  const setSurah = useCallback((s: number, ayah: number | null = null) => { want.current = ayah; setPiece(0); setSurahRaw(s); }, []);
  const [data, setData]   = useState<LibrarySurah | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [picker, setPicker] = useState(false);
  const [ayahPicker, setAyahPicker] = useState(false);
  const chapter = chapters.find((c) => c.id === surah);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Where this book was left, when no sūrah was asked for.
  useEffect(() => {
    if (initialSurah) return;
    const p = readPlace(bookId);
    if (p) setSurah(p.surah, p.ayah ?? null);
  }, [bookId, initialSurah, setSurah]);

  // The sūrah's text.
  useEffect(() => {
    let live = true;
    setData(null); setError(null);
    fetch(`/api/library/${bookId}/${surah}?${new URLSearchParams({ ...(piece ? { p: String(piece) } : {}), ...(book.rev ? { v: String(book.rev) } : {}) })}`)
      .then((r) => r.ok ? r.json() : r.json().then((j) => Promise.reject(new Error(j.error ?? "Could not load this sūrah."))))
      .then((d: LibrarySurah) => {
        if (!live) return;
        if (want.current && d.parts) {
          const a = want.current; want.current = null;
          const p = d.parts.reduce((k, x, i) => (x.from <= a ? i : k), 0);
          if (p !== d.part) { setPiece(p); return; }
        }
        // a stored book sends its HTML bare: number its words here, as TimedParas would
        const groups = d.groups.map((g) => {
          if (!g.html) return g;
          const w = wrapWords(g.html);
          return { ...g, html: w.html, paras: w.words.length ? [w.words.join(" ")] : [] };
        });
        setData({ ...d, groups });
      })
      .catch((e) => { if (live) setError(e instanceof Error ? e.message : "Could not load this sūrah."); });
    bodyRef.current?.scrollTo({ top: 0 });
    if (syncUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("s", String(surah));
      if (!piece) url.searchParams.delete("a");
      window.history.replaceState(null, "", url);
    }
    return () => { live = false; };
  }, [bookId, book.rev, surah, piece, retry, syncUrl]);

  // Where a sūrah in parts was left, and the address of that part.
  const partFrom = data?.parts?.[data.part ?? 0]?.from ?? null;
  useEffect(() => {
    if (!data || !book.stored) return;
    writePlace(bookId, { surah, ...(partFrom ? { ayah: partFrom } : {}) });
    if (syncUrl && partFrom && partFrom > 1) {
      const url = new URL(window.location.href);
      url.searchParams.set("a", String(partFrom));
      window.history.replaceState(null, "", url);
    }
  }, [data, book, bookId, surah, partFrom, syncUrl]);

  // ── The recording ─────────────────────────────────────────────────────
  const parts = useMemo(() => book.audio?.parts[surah] ?? [], [book, surah]);
  const offsets = useMemo(() => {
    const o: number[] = []; let t = 0;
    for (const p of parts) { o.push(t); t += p.secs; }
    return o;
  }, [parts]);
  const total = parts.reduce((n, p) => n + p.secs, 0);

  const audioRef = useRef<HTMLAudioElement>(null);
  const [part, setPart]       = useState(0);
  const [playing, setPlaying] = useState(false);
  const [now, setNow]         = useState(0);   // seconds into the sūrah
  const [rate, setRate]       = useState<number>(1);
  const pendingSeek = useRef<{ t: number; play: boolean } | null>(null);
  const autoplayNext = useRef(false);

  useEffect(() => {
    try { const r = Number(localStorage.getItem("tl-library-rate")); if (RATES.includes(r as typeof RATES[number])) setRate(r); } catch { /* none */ }
  }, []);
  useEffect(() => { if (audioRef.current) audioRef.current.playbackRate = rate; }, [rate, part]);

  // A new sūrah: first part, from where it was left if it was this one.
  useEffect(() => {
    setPart(0); setNow(0); setPlaying(false);
    const p = readPlace(bookId);
    pendingSeek.current = p && p.surah === surah && p.t ? { t: p.t, play: false } : null;
    if (autoplayNext.current) { autoplayNext.current = false; pendingSeek.current = { t: 0, play: true }; }
  }, [bookId, surah]);

  // Follow-along timings, when this sūrah has them.
  const [times, setTimes] = useState<Times | null>(null);
  useEffect(() => {
    let live = true;
    setTimes(null);
    if (!book.audio || !parts.length) return;
    timedSurahs(bookId)
      .then((done) => (done.has(surah) ? fetch(timesUrl(bookId, surah)).then((r) => (r.ok ? r.json() : null)) : null))
      .then((t: Times | null) => { if (live && t && Array.isArray(t.ayah)) setTimes(t); })
      .catch(() => {});
    return () => { live = false; };
  }, [book, bookId, surah, parts.length]);

  const [subs, setSubs] = useState<Subtitles | null>(null);
  /* A book with no recording (so no subtitles) can show a machine translation under each paragraph. */
  const [english, setEnglish] = useState(true);
  useEffect(() => { try { setEnglish(localStorage.getItem("tl-library-english") !== "off"); } catch { /* default on */ } }, []);
  const toggleEnglish = () => {
    const on = !english; setEnglish(on);
    try { localStorage.setItem("tl-library-english", on ? "on" : "off"); } catch { /* none */ }
  };

  const [capsOn, setCapsOn] = useState(true);
  useEffect(() => { try { setCapsOn(localStorage.getItem("tl-library-captions") !== "off"); } catch { /* default on */ } }, []);
  useEffect(() => {
    let live = true;
    setSubs(null);
    if (!book.audio || !parts.length) return;
    readySurahs(bookId, "captions")
      .then((done) => (done.has(surah) ? fetch(mediaUrl(bookId, "captions", surah)).then((r) => (r.ok ? r.json() : null)) : null))
      .then((c: Subtitles | null) => { if (live && c && Array.isArray(c.lines)) setSubs(c); })
      .catch(() => {});
    return () => { live = false; };
  }, [book, bookId, surah, parts.length]);

  const [wordData, setWordData] = useState<WordTimes | null>(null);
  useEffect(() => {
    let live = true;
    setWordData(null);
    if (!book.audio || !parts.length) return;
    readySurahs(bookId, "words")
      .then((done) => (done.has(surah) ? fetch(mediaUrl(bookId, "words", surah)).then((r) => (r.ok ? r.json() : null)) : null))
      .then((w: WordTimes | null) => { if (live && w && w.groups) setWordData(w); })
      .catch(() => {});
    return () => { live = false; };
  }, [book, bookId, surah, parts.length]);
  /* The word times on the player's own timeline: the pipeline measured each
     part's real length, the player counts by the manifest's, so a time is
     moved to its part first. */
  const wordTimes = useMemo(() => {
    if (!wordData) return null;
    const m = new Map<number, number[]>();
    for (const [from, secs] of Object.entries(wordData.groups)) {
      m.set(Number(from), secs.map((t) => {
        if (t < 0) return -1;
        let p = 0, b = 0;
        while (p < wordData.durs.length - 1 && t >= b + wordData.durs[p]) { b += wordData.durs[p]; p++; }
        return (offsets[p] ?? 0) + (t - b);
      }));
    }
    return m;
  }, [wordData, offsets]);

  const startOf = useCallback((ayah: number): number | null => {
    const at = times?.ayah[ayah];
    return at ? (offsets[at[0]] ?? 0) + at[1] : null;
  }, [times, offsets]);

  /** Move to a point in the sūrah (seconds across its parts). */
  const seek = useCallback((t: number, play: boolean) => {
    if (!parts.length) return;
    t = Math.max(0, Math.min(t, total - 0.5));
    let i = offsets.length - 1;
    while (i > 0 && offsets[i] > t) i--;
    const a = audioRef.current;
    if (i !== part || !a) { pendingSeek.current = { t, play }; setPart(i); return; }
    a.currentTime = t - offsets[i];
    setNow(t);
    if (play) a.play().catch(() => {});
  }, [parts.length, total, offsets, part]);

  const onLoaded = () => {
    const a = audioRef.current; if (!a) return;
    a.playbackRate = rate;
    const s = pendingSeek.current; pendingSeek.current = null;
    if (s) {
      a.currentTime = Math.max(0, s.t - offsets[part]);
      setNow(s.t);
      if (s.play) a.play().catch(() => {});
    }
  };
  const onTime = () => {
    const a = audioRef.current; if (!a) return;
    const t = offsets[part] + a.currentTime;
    setNow(t);
  };
  const onEnded = () => {
    if (part < parts.length - 1) { pendingSeek.current = { t: offsets[part + 1], play: true }; setPart(part + 1); return; }
    // The sūrah is done: on into the next one that has a recording.
    for (let s = surah + 1; s <= 114; s++) {
      if (book.audio?.parts[s]?.length) { autoplayNext.current = true; setSurah(s); return; }
    }
  };

  // Remember the place while listening (and the sūrah while reading).
  useEffect(() => {
    writePlace(bookId, { surah, t: Math.floor(now) });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, surah, Math.floor(now / 5)]);

  const toggle = () => {
    const a = audioRef.current; if (!a) return;
    if (a.paused) a.play().catch(() => {}); else a.pause();
  };

  // The group being read, from the timings.
  const activeAyah = useMemo(() => {
    if (!times) return null;
    let best: number | null = null;
    for (let a = 1; a < times.ayah.length; a++) {
      const s = startOf(a);
      if (s !== null && s <= now + 0.25) best = a;
    }
    return best;
  }, [times, now, startOf]);
  const activeGroup = data && activeAyah ? data.groups.findIndex((g) => activeAyah >= g.from && activeAyah <= g.to) : -1;

  /* The subtitle: the commentary line being read, or, while the āyah itself
     is recited (no commentary line yet), the āyah with its English. */
  const lineStarts = useMemo(() => subs?.lines.map((l) => (offsets[l[0]] ?? 0) + l[1]) ?? [], [subs, offsets]);
  const caption = useMemo(() => {
    if (!subs || !capsOn || now <= 0.5) return null;
    let i = -1;
    for (let k = 0; k < lineStarts.length && lineStarts[k] <= now; k++) i = k;
    if (i >= 0) {
      const l = subs.lines[i];
      const end = (offsets[l[0]] ?? 0) + l[2];
      const ayahStart = activeAyah ? startOf(activeAyah) : null;
      /* The āyah takes over only once this line is finished: a new āyah began after it ended (al-Muyassar
         recites, then explains). Al-Jalālayn and al-Saʿdī read the āyah inside the commentary sentence, so a line
         often starts a moment before its āyah does; it stays up, and through short pauses, until the next line. */
      const ayahAfterLine = ayahStart !== null && ayahStart >= end - 0.5;
      if (!ayahAfterLine && now <= end + 6) {
        return { key: `l${i}`, ar: l[3], en: l[4], kind: "commentary" as const };
      }
    }
    if (activeAyah && data?.ayat[activeAyah] && subs.ayahEn[activeAyah]) {
      return { key: `a${activeAyah}`, ar: data.ayat[activeAyah], en: subs.ayahEn[activeAyah]!, kind: "ayah" as const, ref: `${surah}:${activeAyah}` };
    }
    return null;
  }, [subs, capsOn, now, lineStarts, offsets, activeAyah, startOf, data, surah]);

  const touchedAt = useRef(0);
  /** The lowest point of the reading area not covered by the subtitle card or the player. */
  const visibleBottom = () => {
    const root = bodyRef.current?.parentElement;
    const cover = root?.querySelector(".lr-caption") ?? root?.querySelector(".lr-player");
    return cover ? cover.getBoundingClientRect().top : (bodyRef.current?.getBoundingClientRect().bottom ?? 0);
  };
  /* The word being said. The audio's own clock ticks about four times a
     second, slower than speech, so while playing this reads the position on
     every frame and re-renders only when the word changes. */
  const [activeWord, setActiveWord] = useState(-1);
  const activeGroupRef = useRef(activeGroup);
  activeGroupRef.current = activeGroup;
  useEffect(() => {
    if (!playing || !wordTimes || !data) { if (!playing) return; setActiveWord(-1); return; }
    let raf = 0, last = -2;
    const tick = () => {
      const a = audioRef.current;
      const gi = activeGroupRef.current;
      const g = gi >= 0 ? data.groups[gi] : null;
      const times = g ? wordTimes.get(g.from) : undefined;
      let w = -1;
      if (a && times) {
        const t = offsets[part] + a.currentTime;
        // Last word started; and not after the commentary has ended (the next āyah's recitation).
        for (let k = 0; k < times.length; k++) if (times[k] >= 0 && times[k] <= t + 0.05) w = k;
        if (w >= 0) {
          let nextT = -1;
          for (let k = w + 1; k < times.length; k++) if (times[k] >= 0) { nextT = times[k]; break; }
          if (nextT < 0 && t - times[w] > 2.5) w = -1;   // the last word was a while ago
        }
      }
      if (w !== last) { last = w; setActiveWord(w); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, wordTimes, data, offsets, part]);

  // Keep the word being said on screen in a long passage.
  useEffect(() => {
    if (activeWord < 0 || activeGroup < 0 || !playing || Date.now() - touchedAt.current < 6000) return;
    const body = bodyRef.current;
    const el = body?.querySelector(`[data-group="${activeGroup}"] [data-w="${activeWord}"]`);
    if (!body || !el) return;
    const box = body.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    // The subtitle card and the player float over the bottom: the word must stay above them.
    if (r.top < box.top + box.height * 0.1 || r.bottom > visibleBottom() - 24) {
      body.scrollBy({ top: r.top - (box.top + box.height * 0.28), behavior: "smooth" });
    }
  }, [activeWord, activeGroup, playing]);

  // Keep it in view, unless the reader has just scrolled away themselves.
  useEffect(() => {
    if (activeGroup < 0 || !playing || Date.now() - touchedAt.current < 6000) return;
    // A new passage comes in near the top, so the card and player below cover none of it.
    const body = bodyRef.current;
    const el = body?.querySelector(`[data-group="${activeGroup}"]`);
    if (body && el) body.scrollBy({ top: el.getBoundingClientRect().top - (body.getBoundingClientRect().top + 24), behavior: "smooth" });
  }, [activeGroup, playing]);

  const step = (dir: 1 | -1) => {
    if (!data) return;
    const i = activeGroup < 0 ? 0 : activeGroup + dir;
    const g = data.groups[Math.max(0, Math.min(data.groups.length - 1, i))];
    const t = g && startOf(g.from);
    if (t !== null && t !== undefined) seek(t, true);
  };

  // Lock-screen and keyboard-media controls.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !parts.length) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: chapter ? `${chapter.name} · ${chapter.arabic}` : `Sūrah ${surah}`,
      artist: book.title, album: "Tafsir Lab Library",
    });
    const h = navigator.mediaSession;
    h.setActionHandler("play", () => audioRef.current?.play());
    h.setActionHandler("pause", () => audioRef.current?.pause());
    h.setActionHandler("seekbackward", () => seek(now - 15, !audioRef.current?.paused));
    h.setActionHandler("seekforward", () => seek(now + 15, !audioRef.current?.paused));
  }, [parts.length, chapter, surah, book.title, seek, now]);

  // Space plays and pauses, outside fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !parts.length || picker) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, button, [contenteditable]")) return;
      e.preventDefault(); toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const [embedded, setEmbedded] = useState<number | null>(null);
  const embedGroup = (i: number) => {
    const g = data?.groups[i]; if (!g) return;
    const sel = window.getSelection();
    const host = bodyRef.current?.querySelector(`[data-group="${i}"] .lr-comm`);
    const picked = sel && !sel.isCollapsed && host && sel.anchorNode && host.contains(sel.anchorNode) ? sel.toString().trim() : "";
    const paras = picked ? picked.split(/\n+/).filter(Boolean) : g.paras;
    // a stored book embeds its own markup (headings, quoted āyāt), without the word spans
    const whole = !picked && g.html ? g.html.replace(/<span class="lr-w" data-w="\d+">([^<]*)<\/span>/g, "$1").replace(/<p>/g, '<p dir="rtl">') : null;
    window.dispatchEvent(new CustomEvent("tl:embed-tafsir", {
      detail: {
        verseKey:    `${surah}:${g.from}`,
        sourceName:  book.title,
        sourceSlug:  book.edition,
        contentHtml: whole ?? paras.map((p) => `<p dir="rtl">${esc(p)}</p>`).join(""),
        partial:     !!picked,
      },
    }));
    setEmbedded(i);
    window.setTimeout(() => setEmbedded((e) => (e === i ? null : e)), 2200);
  };

  /* Each passage re-renders only when something about IT changes. The audio
     clock ticks about four times a second; re-rendering every passage of
     al-Baqarah on each tick is what made scrolling stutter while listening. */
  const starts = useMemo(() => data?.groups.map((g) => startOf(g.from)) ?? [], [data, startOf]);
  const seekRef = useRef(seek);
  const embedRef = useRef(embedGroup);
  useEffect(() => { seekRef.current = seek; embedRef.current = embedGroup; });
  const onSeekStable  = useCallback((t: number) => seekRef.current(t, true), []);
  const onEmbedStable = useCallback((i: number) => embedRef.current(i), []);

  /* ── Tap a word for its meaning ──
     A commentary word: its meaning in the sentence being read (machine
     translation, asked once per word-in-sentence and kept by the CDN), the
     English of that sentence from the subtitles, and a way to play from that
     exact word. An āyah word: quran.com's published word by word, never a
     machine translation. The recording keeps playing underneath. */
  const [picked, setPicked] = useState<PickedWord | null>(null);
  const pickedEl = useRef<HTMLElement | null>(null);
  const mark = (el: HTMLElement | null) => {
    pickedEl.current?.removeAttribute("data-picked");
    pickedEl.current = el; el?.setAttribute("data-picked", "true");
  };
  const closeWord = useCallback(() => { mark(null); setPicked(null); }, []);
  useEffect(() => { closeWord(); }, [surah, bookId, closeWord]);
  useEffect(() => {
    if (!picked) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") closeWord(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [picked, closeWord]);

  const onWord = useCallback((el: HTMLElement) => {
    const d = dataRef.current; if (!d) return;
    const sec = el.closest<HTMLElement>("[data-group]"); const gi = Number(sec?.dataset.group);
    const g = d.groups[gi]; if (!g) return;
    mark(el);
    if (el.classList.contains("lr-aw")) {
      const ayah = Number(el.dataset.a), k = Number(el.dataset.k);
      setPicked({ kind: "ayah", text: el.textContent?.trim() ?? "", ayah, k, key: `${surah}:${ayah}:${k}` });
      return;
    }
    const n = Number(el.dataset.w);
    const words = g.paras.flatMap((p) => p.split(/\s+/));     // numbered exactly as TimedParas numbers them
    const text = (words[n] ?? el.textContent ?? "").trim();
    // the sentence around the word: the subtitle line being read at the word's time, else the
    // stretch between full stops in the book text
    const t = wordTimesRef.current?.get(g.from)?.[n];
    let ar = "", en = "";
    const sb = subsRef.current;
    if (sb && t !== undefined && t >= 0) {
      for (const l of sb.lines) {
        const a = (offsetsRef.current[l[0]] ?? 0) + l[1], b = (offsetsRef.current[l[0]] ?? 0) + l[2];
        if (t >= a - 0.3 && t <= b + 0.3) { ar = l[3]; en = l[4]; break; }
      }
    }
    if (!ar) {
      let a = n, b = n;
      while (a > 0 && !/[.،؛:!؟]$/.test(words[a - 1] ?? "")) a--;
      while (b < words.length - 1 && !/[.؛:!؟]$/.test(words[b] ?? "") && b - a < 40) b++;
      ar = words.slice(Math.max(a, n - 25), Math.min(b, n + 25) + 1).join(" ");
    }
    setPicked({ kind: "comm", text, ar, en, time: t !== undefined && t >= 0 ? t : null, key: `${bookId}:${surah}:${g.from}:${n}` });
  }, [surah, bookId]);
  const dataRef = useRef(data); const subsRef = useRef(subs); const wordTimesRef = useRef(wordTimes); const offsetsRef = useRef(offsets);
  useEffect(() => { dataRef.current = data; subsRef.current = subs; wordTimesRef.current = wordTimes; offsetsRef.current = offsets; });

  const prevSurah = surah > 1 ? chapters.find((c) => c.id === surah - 1) : null;
  const nextSurah = surah < 114 ? chapters.find((c) => c.id === surah + 1) : null;

  return (
    <div className="lr" data-has-player={parts.length ? "true" : "false"} data-captions={caption ? "true" : "false"}>
      <header className="lr-bar">
        <button type="button" className="lr-back" onClick={onBack}><ChevronLeft size={18} strokeWidth={2.2} aria-hidden /> {backLabel}</button>
        <div className="lr-book">{book.title}</div>
        <div className="lr-bar-end">
          <button type="button" className="lr-surah-btn" onClick={() => setPicker(true)} aria-haspopup="dialog">
            <span>{chapter ? `${surah}. ${chapter.name}` : `Sūrah ${surah}`}</span>
            <ChevronDown size={16} strokeWidth={2.2} aria-hidden />
          </button>
          {data?.parts && (
            <button type="button" className="lr-surah-btn lr-part-btn" onClick={() => setAyahPicker(true)} aria-haspopup="dialog" aria-label="Choose the āyāt">
              <span>{range(data.parts[data.part ?? 0])}</span>
              <ChevronDown size={16} strokeWidth={2.2} aria-hidden />
            </button>
          )}
          {book.stored && (
            <button type="button" className="lr-en-toggle" aria-pressed={english} onClick={toggleEnglish}
              title={english ? "Hide the English" : "Show a machine translation under each paragraph"}>
              English
            </button>
          )}
          {actions}
        </div>
      </header>

      <div
        className="lr-body"
        ref={bodyRef}
        onWheel={() => { touchedAt.current = Date.now(); }}
        onTouchMove={() => { touchedAt.current = Date.now(); }}
      >
        <article className="lr-page">
          <header className="lr-title">
            <div className="lr-title-ar" lang="ar">{chapter?.arabic}</div>
            <h1>{chapter ? chapter.name : `Sūrah ${surah}`}</h1>
            <p>{chapter ? `${chapter.meaning} · ${chapter.ayat} āyāt` : ""}</p>
          </header>

          {error && (
            <div className="lr-state">
              <p>{error}</p>
              <button type="button" className="lr-retry" onClick={() => setRetry((r) => r + 1)}>Try again</button>
            </div>
          )}
          {!error && !data && (
            <div className="lr-loading" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="lr-ghost" />)}
            </div>
          )}

          {data && english && book.ownEnglish && !inEnglish(book, surah) && (
            <p className="lr-reaches">This sūrah is in Arabic only for now. Its English is still being written.</p>
          )}

          {data?.groups.map((g, i) => (
            <Passage
              key={g.from}
              g={g}
              i={i}
              surah={surah}
              ayat={data.ayat}
              active={i === activeGroup}
              timed={!!wordTimes?.has(g.from)}
              word={i === activeGroup ? activeWord : -1}
              start={starts[i] ?? null}
              embed={embed}
              done={embedded === i}
              onSeek={onSeekStable}
              onEmbed={onEmbedStable}
              onWord={onWord}
              english={english && inEnglish(book, surah) ? bookId : null}
            />
          ))}

          {data && (
            <nav className="lr-turn">
              {data.parts && piece > 0 ? (
                <button type="button" onClick={() => setPiece(piece - 1)}><ChevronLeft size={16} strokeWidth={2.2} aria-hidden /> Āyāt {range(data.parts[piece - 1])}</button>
              ) : prevSurah ? (
                <button type="button" onClick={() => setSurah(surah - 1)}><ChevronLeft size={16} strokeWidth={2.2} aria-hidden /> {prevSurah.name}</button>
              ) : <span />}
              {data.parts && piece < data.parts.length - 1 ? (
                <button type="button" onClick={() => setPiece(piece + 1)}>Āyāt {range(data.parts[piece + 1])} <ChevronRight size={16} strokeWidth={2.2} aria-hidden /></button>
              ) : nextSurah && (
                <button type="button" onClick={() => setSurah(surah + 1)}>{nextSurah.name} <ChevronRight size={16} strokeWidth={2.2} aria-hidden /></button>
              )}
            </nav>
          )}
          {book.publisher && (
            <p className="lr-credit">
              Published by <a href={book.publisher.url} target="_blank" rel="noreferrer">{book.publisher.name}</a>, {book.publisher.licence.toLowerCase()}. Text taken from the printed edition; a quoted āyah that could not be read back shows as ﴿…﴾. The English under each paragraph is a machine translation; the āyāt are left in Arabic.
            </p>
          )}
          {book.audio && (
            <p className="lr-credit">
              {book.audio.reader}. <a href={book.audio.source} target="_blank" rel="noreferrer">Recording</a>, {book.audio.licence.toLowerCase()}.
            </p>
          )}
        </article>
      </div>

      {picked && (
        <WordCard key={picked.key} w={picked} book={book.title} bookId={bookId} surah={surah} ayahEn={picked.kind === "ayah" ? subs?.ayahEn[picked.ayah] ?? null : null}
          onPlay={picked.kind === "comm" && picked.time !== null && parts.length > 0 ? () => { seek(picked.time!, true); } : null}
          onClose={closeWord} />
      )}

      {!picked && caption && parts.length > 0 && (
        <div className="lr-caption" key={caption.key} data-kind={caption.kind} aria-live="polite">
          <div className="lr-caption-ar" lang="ar" dir="rtl">{caption.ar}</div>
          <div className="lr-caption-en">{caption.en}</div>
          <div className="lr-caption-src">
            {caption.kind === "ayah" ? `${caption.ref} · Saheeh International` : `Machine translation of ${book.title}`}
          </div>
        </div>
      )}

      {book.audio && parts.length === 0 && (
        <div className="lr-player lr-player--none">No recording of this sūrah was published.</div>
      )}

      {parts.length > 0 && (
        <div className="lr-player" role="region" aria-label="Recording">
          <audio
            ref={audioRef}
            src={parts[part]?.url}
            preload="metadata"
            onLoadedMetadata={onLoaded}
            onTimeUpdate={onTime}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={onEnded}
          />
          <div className="lr-controls">
            <button type="button" className="lr-ctl" onClick={() => (times ? step(-1) : seek(now - 15, playing))} aria-label={times ? "Previous āyah" : "Back 15 seconds"}>
              <RotateCcw size={19} strokeWidth={2} aria-hidden />
            </button>
            <button type="button" className="lr-play" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
              {playing ? <Pause size={22} strokeWidth={2.2} aria-hidden /> : <Play size={22} strokeWidth={2.2} aria-hidden />}
            </button>
            <button type="button" className="lr-ctl" onClick={() => (times ? step(1) : seek(now + 15, playing))} aria-label={times ? "Next āyah" : "Forward 15 seconds"}>
              <RotateCw size={19} strokeWidth={2} aria-hidden />
            </button>
          </div>
          <div className="lr-track">
            <div className="lr-now">
              <span className="lr-now-what">{activeAyah ? `${surah}:${activeAyah}` : chapter?.name}</span>
              <span className="lr-now-follow">{times ? (subs ? "Following along, with English" : "Following along") : "Follow-along for this sūrah is on its way"}</span>
            </div>
            <input
              className="lr-scrub"
              type="range" min={0} max={Math.max(1, Math.floor(total))} step={1}
              value={Math.floor(now)}
              onChange={(e) => seek(Number(e.target.value), playing)}
              aria-label="Position"
              style={{ ["--p" as string]: `${total ? (now / total) * 100 : 0}%` }}
            />
            <div className="lr-times"><span>{fmt(now)}</span><span>-{fmt(total - now)}</span></div>
          </div>
          {subs && (
            <button
              type="button" className="lr-cc" aria-pressed={capsOn}
              onClick={() => {
                const on = !capsOn; setCapsOn(on);
                try { localStorage.setItem("tl-library-captions", on ? "on" : "off"); } catch { /* none */ }
              }}
              aria-label={capsOn ? "Hide English subtitles" : "Show English subtitles"} title={capsOn ? "Hide English subtitles" : "Show English subtitles"}
            >
              <Captions size={18} strokeWidth={2} aria-hidden />
            </button>
          )}
          <button
            type="button" className="lr-rate"
            onClick={() => {
              const r = RATES[(RATES.indexOf(rate as typeof RATES[number]) + 1) % RATES.length];
              setRate(r);
              try { localStorage.setItem("tl-library-rate", String(r)); } catch { /* none */ }
            }}
            aria-label={`Speed ${rate}×`}
          >
            {rate}×
          </button>
        </div>
      )}

      {picker && <SurahPicker chapters={chapters} current={surah} onPick={(s) => { setSurah(s); setPicker(false); }} onClose={() => setPicker(false)} hasAudio={(s) => !!book.audio?.parts[s]?.length} audioBook={!!book.audio} />}
      {ayahPicker && data?.parts && (
        <AyahPicker parts={data.parts} current={data.part ?? 0} last={chapter?.ayat ?? data.ayat.length - 1}
          onPick={(p) => { setPiece(p); setAyahPicker(false); }} onClose={() => setAyahPicker(false)} />
      )}
    </div>
  );
}

function SurahPicker({ chapters, current, onPick, onClose, hasAudio, audioBook }: {
  chapters: ChapterLite[]; current: number; onPick: (s: number) => void; onClose: () => void;
  hasAudio: (s: number) => boolean; audioBook: boolean;
}) {
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
    listRef.current?.querySelector('[data-current="true"]')?.scrollIntoView({ block: "center" });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ'ʿʾ\-\s]/g, "");
  const shown = chapters.filter((c) => {
    if (!q.trim()) return true;
    if (/^\d+$/.test(q.trim())) return String(c.id).startsWith(q.trim());
    const n = norm(q);
    return norm(c.name).includes(n) || norm(c.meaning).includes(n) || c.arabic.includes(q.trim());
  });
  return (
    <div className="lr-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lr-picker" role="dialog" aria-modal="true" aria-label="Choose a sūrah">
        <div className="lr-picker-head">
          <label className="lr-picker-search">
            <Search size={16} strokeWidth={2.2} aria-hidden />
            <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sūrah name or number" aria-label="Find a sūrah"
              onKeyDown={(e) => { if (e.key === "Enter" && shown[0]) onPick(shown[0].id); }} />
          </label>
          <button type="button" className="lr-picker-close" onClick={onClose} aria-label="Close"><X size={18} strokeWidth={2.2} /></button>
        </div>
        <div className="lr-picker-list" ref={listRef}>
          {shown.map((c) => (
            <button key={c.id} type="button" className="lr-picker-row" data-current={c.id === current ? "true" : "false"} onClick={() => onPick(c.id)}>
              <span className="lr-picker-n">{c.id}</span>
              <span className="lr-picker-name">{c.name}<small>{c.meaning}</small></span>
              {audioBook && !hasAudio(c.id) && <span className="lr-picker-note">No recording</span>}
              <span className="lr-picker-ar" lang="ar">{c.arabic}</span>
            </button>
          ))}
          {shown.length === 0 && <p className="lr-picker-empty">No sūrah matches “{q}”.</p>}
        </div>
      </div>
    </div>
  );
}

const range = (p: { from: number; to: number }) => (p.from === p.to ? String(p.from) : `${p.from}–${p.to}`);

/** Going to an āyah of a sūrah that comes in parts: type its number, or take a part from the list. */
function AyahPicker({ parts, current, last, onPick, onClose }: {
  parts: { from: number; to: number }[]; current: number; last: number; onPick: (part: number) => void; onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.querySelector('[data-current="true"]')?.scrollIntoView({ block: "center" });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const n = /^\d+$/.test(q.trim()) ? Number(q.trim()) : null;
  const hit = n !== null && n >= 1 && n <= last ? parts.reduce((k, x, i) => (x.from <= n ? i : k), 0) : null;
  const shown = parts.map((p, i) => ({ ...p, i })).filter((p) => !q.trim() || p.i === hit);
  return (
    <div className="lr-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lr-picker" role="dialog" aria-modal="true" aria-label="Choose the āyāt">
        <div className="lr-picker-head">
          <label className="lr-picker-search">
            <Search size={16} strokeWidth={2.2} aria-hidden />
            <input autoFocus inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Āyah number, 1 to ${last}`} aria-label="Go to an āyah"
              onKeyDown={(e) => { if (e.key === "Enter" && shown[0]) onPick(shown[0].i); }} />
          </label>
          <button type="button" className="lr-picker-close" onClick={onClose} aria-label="Close"><X size={18} strokeWidth={2.2} /></button>
        </div>
        <div className="lr-picker-list lr-picker-list--parts" ref={listRef}>
          {shown.map((p) => (
            <button key={p.i} type="button" className="lr-picker-part" data-current={p.i === current ? "true" : "false"} onClick={() => onPick(p.i)}>{range(p)}</button>
          ))}
          {shown.length === 0 && <p className="lr-picker-empty">This sūrah has {last} āyāt.</p>}
        </div>
      </div>
    </div>
  );
}

/** One passage: its āyāt, its reference (and Embed), its commentary. */
const Passage = memo(function Passage({ g, i, surah, ayat, active, timed, word, start, embed, done, onSeek, onEmbed, onWord, english }: {
  g: LibraryGroup; i: number; surah: number; ayat: string[]; active: boolean; timed: boolean; word: number; start: number | null;
  embed: boolean; done: boolean; onSeek: (t: number) => void; onEmbed: (i: number) => void; onWord: (el: HTMLElement) => void;
  /** The book id when English is shown under a stored book's paragraphs. */
  english: string | null;
}) {
  const playable = start !== null;
  return (
    <section
      className="lr-group"
      data-group={i}
      data-active={active ? "true" : "false"}
      data-playable={playable ? "true" : "false"}
      onClick={(e) => {
        if (window.getSelection()?.toString() ?? "") return;
        if ((e.target as HTMLElement).closest("a, button")) return;
        const w = (e.target as HTMLElement).closest<HTMLElement>(".lr-w, .lr-aw");
        if (w) { onWord(w); return; }                       // a word: its meaning
        if (playable) onSeek(start!);                       // elsewhere in the passage: play it
      }}
    >
      <div className="lr-ayat" lang="ar" dir="rtl">
        {Array.from({ length: g.to - g.from + 1 }, (_, k) => g.from + k).map((a) => (
          <span key={a} className="lr-ayah">{(ayat[a] ?? "").split(/\s+/).filter(Boolean).map((t, k) => <span key={k} className="lr-aw" data-a={a} data-k={k}>{t} </span>)}</span>
        ))}
      </div>
      <div className="lr-ref-row">
        {embed && g.paras.length > 0 && (
          <button type="button" className="lr-embed" data-done={done ? "true" : "false"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => { e.stopPropagation(); onEmbed(i); }}
            title="Embed this passage in your note (or just the part you have highlighted)">
            {done ? <><Check size={14} strokeWidth={2.4} aria-hidden /> Added to your note</> : <><Plus size={14} strokeWidth={2.4} aria-hidden /> Embed</>}
          </button>
        )}
        <div className="lr-ref">{g.from === g.to ? `${surah}:${g.from}` : `${surah}:${g.from}–${g.to}`}</div>
      </div>
      {g.html ? (
        <BookText html={g.html} surah={surah} from={g.from} english={english} />
      ) : g.paras.length > 0 && (
        <div className="lr-comm" lang="ar" dir="rtl" data-reading={active && word >= 0 ? "true" : "false"}>
          <TimedParas paras={g.paras} word={timed ? word : -1} />
        </div>
      )}
    </section>
  );
});

/**
 * A stored book's passage: its own markup (already limited to p / h4 / quote and
 * note spans by lib/library/wrap.ts), block by block, with the English under each
 * paragraph when it is on.
 */
function BookText({ html, surah, from, english }: { html: string; surah: number; from: number; english: string | null }) {
  const blocks = useMemo(() => {
    let n = 0;
    return splitBlocks(html).map((b) => ({ ...b, p: needsEnglish(b) ? n++ : -1, t: needsEnglish(b) ? forTranslation(b.html) : null }));
  }, [html]);
  const chunks = useMemo(() => chunkParas(blocks.filter((b) => b.t).map((b) => unvowelled(b.t!.text).length)), [blocks]);
  const urlOf = (p: number) => {
    const c = chunks.find(([a, b]) => p >= a && p <= b)!;
    return { url: `/api/library/english?b=${english}&s=${surah}&g=${from}&p=${c[0]}-${c[1]}`, at: p - c[0] };
  };
  return (
    <div className="lr-comm lr-comm--book" lang="ar" dir="rtl">
      {blocks.map((b, k) => (
        b.kind === "h4" ? (
          // a section of the passage: the Arabic heading, its English opposite it
          <div key={k} className="lr-sec">
            <h4 dangerouslySetInnerHTML={{ __html: b.html }} />
            {english && headingInEnglish(b.html) && <span className="lr-sec-en" dir="ltr" lang="en">{headingInEnglish(b.html)}</span>}
            {english && b.t && <EnglishLine {...urlOf(b.p)} quotes={b.t.quotes} heading />}
          </div>
        ) : b.kind === "fn" ? (
          <div key={k} className="fn" dangerouslySetInnerHTML={{ __html: b.html }} />
        ) : (
          <Fragment key={k}>
            <p dangerouslySetInnerHTML={{ __html: b.html }} />
            {english && b.t && /[\u0621-\u064A]/.test(b.t.text.replace(/⟦\d+⟧/g, "")) && <EnglishLine {...urlOf(b.p)} quotes={b.t.quotes} />}
          </Fragment>
        )
      ))}
    </div>
  );
}

/* English for stored books: one request per group of paragraphs, made when its first line comes near the screen,
   two at a time, shared by every line in the group. Busy answers are retried a few times. */
type EnState = { en?: string[]; failed?: boolean };
const enStore = new Map<string, EnState>();
const enListeners = new Set<() => void>();
const enQueue: string[] = [];
let enActive = 0;
const enEmit = () => enListeners.forEach((f) => f());
function enRequest(url: string, attempt = 0) {
  if (attempt === 0) { if (enStore.has(url)) return; enStore.set(url, {}); }
  enQueue.push(url + "\u0000" + attempt);
  enPump();
}
function enPump() {
  while (enActive < 2 && enQueue.length) {
    const [url, a] = enQueue.shift()!.split("\u0000");
    const attempt = Number(a);
    enActive++;
    fetch(url)
      .then(async (r) => {
        if (r.ok) { const j = await r.json(); enStore.set(url, { en: j.en }); return; }
        if ((r.status === 503 || r.status === 502) && attempt < 4) { setTimeout(() => enRequest(url, attempt + 1), 4000 * (attempt + 1)); return; }
        enStore.set(url, { failed: true });
      })
      .catch(() => enStore.set(url, { failed: true }))
      .finally(() => { enActive--; enEmit(); enPump(); });
  }
}
const enSubscribe = (f: () => void) => { enListeners.add(f); return () => { enListeners.delete(f); }; };

/** The full āyah is in the Arabic just above: in the English, a long one keeps its opening words. */
function shortQuote(q: string): string {
  const words = q.replace(/[﴿﴾]/g, "").trim().split(/\s+/);
  return words.length > 6 ? `﴿${words.slice(0, 4).join(" ")} …﴾` : q;
}

function EnglishLine({ url, at, quotes, heading }: { url: string; at: number; quotes: string[]; heading?: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const state = useSyncExternalStore(enSubscribe, () => enStore.get(url), () => undefined);
  useEffect(() => {
    if (state || !ref.current) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); enRequest(url); } }, { rootMargin: "800px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [url, state]);
  const text = state?.en?.[at];
  if (state?.failed || (state?.en && !text)) return null;
  return (
    <p ref={ref} className={heading ? "lr-sec-en" : "lr-en"} dir="ltr" lang="en" data-wait={text ? undefined : "true"}>
      {text
        ? text.split(/(⟦\d+⟧)/).map((part, k) => {
            const m = /^⟦(\d+)⟧$/.exec(part);
            return m ? <span key={k} className="q" lang="ar" dir="rtl">{shortQuote(quotes[Number(m[1]) - 1] ?? "")}</span> : part;
          })
        : heading ? "" : "Translating…"}
    </p>
  );
}

/** The commentary as words, numbered as the pipeline numbers them (whitespace, across paragraphs), the one being said lit. */
function TimedParas({ paras, word }: { paras: string[]; word: number }) {
  let k = 0;
  return (
    <>
      {paras.map((p, pi) => (
        <p key={pi}>
          {p.split(/\s+/).map((w) => {
            const n = k++;
            return <span key={n} className="lr-w" data-w={n} data-on={n === word ? "true" : undefined} data-said={word >= 0 && n < word ? "true" : undefined}>{w} </span>;
          })}
        </p>
      ))}
    </>
  );
}

type PickedWord =
  | { kind: "comm"; text: string; ar: string; en: string; time: number | null; key: string }
  | { kind: "ayah"; text: string; ayah: number; k: number; key: string };

interface Gloss { gloss: string; base: string; root: string; pos: string; note: string }
interface AyahWord { text: string; tr: string; en: string }
const glossCache = new Map<string, Promise<Gloss>>();
const ayahCache = new Map<string, Promise<{ words: AyahWord[]; en: string }>>();
const stripTags = (h: string) => h.replace(/<sup[^>]*>.*?<\/sup>/g, "").replace(/<[^>]+>/g, "").trim();

function getGloss(w: string, s: string, b: string): Promise<Gloss> {
  const k = `${w}\u0000${s}`;
  let p = glossCache.get(k);
  if (!p) {
    p = fetch(`/api/library/gloss?${new URLSearchParams({ w, s, b })}`).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "The meaning could not be fetched.");
      return j as Gloss;
    });
    p.catch(() => glossCache.delete(k));
    glossCache.set(k, p);
  }
  return p;
}
function getAyah(key: string) {
  let p = ayahCache.get(key);
  if (!p) {
    p = fetch(`/api/ayah/${key.replace(":", "_")}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("The āyah could not be loaded.")))).then((j) => ({
      words: (j.verse?.words ?? []).filter((w: { char_type_name?: string }) => w.char_type_name === "word")
        .map((w: { text_qpc_hafs?: string; text_uthmani?: string; transliteration?: { text?: string }; translation?: { text?: string } }) => ({ text: w.text_qpc_hafs ?? w.text_uthmani ?? "", tr: w.transliteration?.text ?? "", en: w.translation?.text ?? "" })),
      en: stripTags(j.verse?.translations?.[0]?.text ?? ""),
    }));
    p.catch(() => ayahCache.delete(key));
    ayahCache.set(key, p);
  }
  return p;
}

/** The meaning of a tapped word, where the subtitle sits. */
function WordCard({ w, book, bookId, surah, ayahEn, onPlay, onClose }: {
  w: PickedWord; book: string; bookId: string; surah: number; ayahEn: string | null; onPlay: (() => void) | null; onClose: () => void;
}) {
  const [g, setG] = useState<Gloss | null>(null);
  const [aw, setAw] = useState<{ word: AyahWord | null; en: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (w.kind === "comm") getGloss(w.text, w.ar, bookId).then((x) => live && setG(x)).catch((e) => live && setErr(e.message));
    else getAyah(`${surah}:${w.ayah}`).then((x) => live && setAw({ word: x.words[w.k] ?? null, en: x.en })).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [w, bookId, surah]);

  const bare = w.text.replace(/[\u064B-\u0652\u0670\u06D6-\u06ED.،؛:!؟«»()]/g, "");
  const dict = `/arabic/dictionary?q=${encodeURIComponent((g?.base || bare).replace(/[\u064B-\u0652\u0670]/g, ""))}`;
  const sentence = w.kind === "comm" && w.ar ? w.ar.split(/(\s+)/).map((t, i) => {
    const hit = t.replace(/[\u064B-\u0652\u0670.،؛:!؟«»()]/g, "") === bare.replace(/[\u064B-\u0652\u0670]/g, "") && bare.length > 0;
    return hit ? <mark key={i}>{t}</mark> : <span key={i}>{t}</span>;
  }) : null;

  return (
    <div className="lr-word" role="dialog" aria-label={`Meaning of ${w.text}`}>
      <button type="button" className="lr-word-x" onClick={onClose} aria-label="Close"><X size={16} strokeWidth={2.4} /></button>
      <div className="lr-word-ar" lang="ar" dir="rtl" data-kind={w.kind}>{w.text.replace(/[.،؛:!؟«»()]/g, "")}</div>
      {w.kind === "comm" ? (
        <>
          <div className="lr-word-en" aria-live="polite">{g ? g.gloss : err ? <span className="lr-word-err">{err}</span> : <i className="lr-word-wait" />}</div>
          {g && (g.base || g.root) && (
            <div className="lr-word-meta">
              {g.base && <span lang="ar" dir="rtl">{g.base}</span>}
              {g.root && <span>root <b lang="ar" dir="rtl">{g.root}</b></span>}
              {g.pos && <span>{g.pos}</span>}
            </div>
          )}
          {g?.note && <div className="lr-word-note">{g.note}</div>}
          {sentence && (
            <div className="lr-word-line">
              <div className="lr-word-line-ar" lang="ar" dir="rtl">{sentence}</div>
              {w.en && <div className="lr-word-line-en">{w.en}</div>}
            </div>
          )}
          <div className="lr-word-foot">
            <span className="lr-word-src">Machine translation of {book}</span>
            <span className="lr-word-acts">
              <a href={dict} className="lr-word-btn"><BookOpen size={14} strokeWidth={2.2} aria-hidden /> Dictionary</a>
              {onPlay && <button type="button" className="lr-word-btn lr-word-btn--go" onClick={onPlay}><Play size={13} strokeWidth={2.4} aria-hidden /> Play from here</button>}
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="lr-word-en" aria-live="polite">{aw ? (aw.word?.en || "No word-by-word entry") : err ? <span className="lr-word-err">{err}</span> : <i className="lr-word-wait" />}</div>
          {aw?.word?.tr && <div className="lr-word-meta"><i>{aw.word.tr}</i></div>}
          {(ayahEn || aw?.en) && (
            <div className="lr-word-line">
              <div className="lr-word-line-en">{ayahEn || aw?.en}</div>
            </div>
          )}
          <div className="lr-word-foot">
            <span className="lr-word-src">{surah}:{w.ayah} · Quran.com word by word · Saheeh International</span>
            <span className="lr-word-acts"><a href={dict} className="lr-word-btn"><BookOpen size={14} strokeWidth={2.2} aria-hidden /> Dictionary</a></span>
          </div>
        </>
      )}
    </div>
  );
}
