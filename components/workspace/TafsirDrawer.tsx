"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { X, Maximize2, Minimize2 } from "lucide-react";
import { TAFSIR_LANGUAGE_NAMES } from "@/lib/tafsir/spa5k-catalog";
import { useT } from "@/lib/i18n/LocaleProvider";
import { sanitizeTafsirHtml } from "@/lib/sanitize-html";
import { formatPlainTafsir } from "@/lib/tafsir/format-content";
import { useDismissable } from "@/lib/use-dismissable";
import type { Verse } from "@/lib/types";
import { verseArabic } from "@/lib/quran-text";
import { plainTranslation } from "@/lib/quran-text";

// ── Types ──────────────────────────────────────────────────────────────────

type Tab = "commentary" | "wbw" | "info";

interface TafsirEntry {
  source:       { slug: string; name: string; language: string };
  content:      string;
  contentHtml?: string;
  fromCache:    boolean;
  error?:       string;
  /** A partial work with nothing on this āyah; the āyāt of the sūrah it does cover. */
  notInWork?:   { covered: number[] };
}

interface SurahInfo {
  surahNumber: number;
  surahName:   string;
  html:        string;
  short:       string;
  source:      string;
}

interface SourceMeta {
  slug:       string;
  name:       string;
  nameArabic: string | null;
  language:   string;
  type:       string;
}

interface Props {
  open:     boolean;
  verseKey: string | null;  // ayah to jump to when triggered externally
  verses:   Verse[];
  onClose:  () => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────

const LS_SOURCE_KEY = "tl-tafsir-source";
const LS_LANG_KEY   = "tl-tafsir-lang";
const LS_EXPANDED_KEY = "tl-tafsir-expanded";

/** "all" or an ISO language code present in the source list. */
type LangFilter = string;

// ── Component ──────────────────────────────────────────────────────────────

export default function TafsirDrawer({ open, verseKey, verses, onClose }: Props) {
  const t = useT();
  /* Gated on `open` — the drawer stays mounted while closed, so an ungated
     listener would swallow every Escape in the app. */
  useDismissable(onClose, open);

  // ── Core state ──────────────────────────────────────────────────────────
  const [tab,         setTab]       = useState<Tab>("commentary");
  const [activeAyah,  setActiveAyah] = useState<string | null>(verseKey);
  const [sources,     setSources]   = useState<SourceMeta[]>([]);
  const [sourceSlug,  setSourceSlug] = useState<string>(() =>
    (typeof window !== "undefined" ? localStorage.getItem(LS_SOURCE_KEY) : null)
    ?? "ibn-kathir-en"
  );
  const [langFilter,  setLangFilter] = useState<LangFilter>(() => {
    if (typeof window === "undefined") return "all";
    return localStorage.getItem(LS_LANG_KEY) ?? "all";
  });

  // ── Fetch state ──────────────────────────────────────────────────────────
  const [entry,   setEntry]   = useState<TafsirEntry | null>(null);
  /* Text the reader has highlighted inside the commentary. Watched so the
     embed control can offer the passage rather than silently inserting the
     whole entry — a long tafsīr embedded whole swamps the note it was meant
     to support. */
  const [picked, setPicked] = useState<string>("");
  const [info,      setInfo]      = useState<SurahInfo | null>(null);
  const [infoState, setInfoState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState<string | null>(null);
  /* The chosen work has nothing on this āyah (several are selections, not
     whole commentaries). Shown as a plain statement with the āyāt it does
     cover, not as a red error: nothing failed. */
  const [absent,  setAbsent]  = useState<{ name: string; covered: number[] } | null>(null);

  // Ref so we can scroll the active ayah button into view
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);

  // ── Sync active ayah when triggered externally ───────────────────────────
  useEffect(() => {
    if (verseKey) setActiveAyah(verseKey);
  }, [verseKey]);

  // ── Scroll active ayah into view in the nav ──────────────────────────────
  useEffect(() => {
    activeBtnRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeAyah]);

  // ── Provision + load sources on first open ───────────────────────────────
  useEffect(() => {
    if (!open) return;
    fetch("/api/tafsir/sources")
      .then((r) => r.json())
      .then((data: { sources?: SourceMeta[] }) => {
        if (!data.sources?.length) return;
        setSources(data.sources);
        // If the stored source is no longer in the list, fall back to first
        const stored = localStorage.getItem(LS_SOURCE_KEY);
        if (stored && !data.sources.find((s) => s.slug === stored)) {
          setSourceSlug(data.sources[0].slug);
        }
        // Stored language filter no longer present → fall back to All
        setLangFilter((cur) =>
          cur !== "all" && !data.sources!.some((s) => s.language === cur) ? "all" : cur);
      })
      .catch(() => {/* non-fatal */});
   
  }, [open]);

  // ── Persist source choice ────────────────────────────────────────────────
  function switchSource(slug: string) {
    setSourceSlug(slug);
    localStorage.setItem(LS_SOURCE_KEY, slug);
  }

  // ── Language filter — dynamic: every language present in the catalog ─────
  // English + Arabic pinned first, the rest by how many sources they have.
  const languages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sources) counts.set(s.language, (counts.get(s.language) ?? 0) + 1);
    const langs = [...counts.entries()].sort((a, b) => {
      const pin = (l: string) => (l === "en" ? 0 : l === "ar" ? 1 : 2);
      return pin(a[0]) - pin(b[0]) || b[1] - a[1] || a[0].localeCompare(b[0]);
    });
    return langs; // [code, count][]
  }, [sources]);

  const filteredSources = useMemo(
    () => langFilter === "all" ? sources : sources.filter((s) => s.language === langFilter),
    [sources, langFilter],
  );

  function switchLang(lang: LangFilter) {
    setLangFilter(lang);
    localStorage.setItem(LS_LANG_KEY, lang);
    // If the current source falls outside the filter, jump to the first match
    if (lang !== "all") {
      const cur = sources.find((s) => s.slug === sourceSlug);
      if (cur && cur.language !== lang) {
        const first = sources.find((s) => s.language === lang);
        if (first) switchSource(first.slug);
      }
    }
  }

  /* Fetch tafsir whenever ayah or source changes.

     Guarded with `live`, like the surah lookup below. The drawer is mounted
     once and kept open across verse changes, so its state outlives any single
     fetch: move from one āyah to the next while the first is still in flight
     and the slower reply lands last, leaving the drawer showing commentary on
     a verse the reader is no longer looking at — with nothing on screen to say
     so. Clicking down a list of verses is exactly how the drawer is used. */
  useEffect(() => {
    if (!activeAyah || !open) return;
    let live = true;
    setLoading(true);
    setError(null);
    setAbsent(null);
    setEntry(null);

    const urlKey = activeAyah.replace(":", "_");
    fetch(`/api/tafsir/${urlKey}?sources=${sourceSlug}`)
      /* Check ok before parsing: an error response is an HTML page, and
         .json() on it throws a SyntaxError that used to reach the user as
         "SyntaxError: Unexpected token <". */
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { entries?: TafsirEntry[]; error?: string }) => {
        if (!live) return;
        if (data.error) { setError(data.error); return; }
        const e = data.entries?.[0] ?? null;
        if (!e)       { setError("No tafsir available for this verse."); return; }
        if (e.notInWork) { setAbsent({ name: e.source.name, covered: e.notInWork.covered }); return; }
        if (e.error)  { setError(e.error); return; }
        setEntry(e);
      })
      .catch(() => { if (live) setError("Could not load tafsir for this verse."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [activeAyah, sourceSlug, open]);

  /* Surah information. Keyed on the SURAH, not the āyah, so moving between
     verses of the same Surah does not refetch — and it is only fetched when
     the section is actually opened. */
  const surahOfAyah = activeAyah ? parseInt(activeAyah.split(":")[0], 10) : null;
  useEffect(() => {
    if (tab !== "info" || !open || !surahOfAyah) return;
    if (info?.surahNumber === surahOfAyah) return;
    let live = true;
    setInfoState("loading");
    fetch(`/api/surah-info/${surahOfAyah}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { info?: SurahInfo }) => {
        if (!live) return;
        if (!d.info) { setInfoState("error"); return; }
        setInfo(d.info); setInfoState("ready");
      })
      .catch(() => { if (live) setInfoState("error"); });
    return () => { live = false; };
  }, [tab, open, surahOfAyah, info?.surahNumber]);

  /* Selection is read on selectionchange rather than on mouseup: a keyboard
     selection (Shift+arrows) never produces a mouseup, and dragging past the
     panel edge ends outside it. Only selections INSIDE the commentary count. */
  useEffect(() => {
    if (!open) return;
    const onSel = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) { setPicked(""); return; }
      const host = document.querySelector(".commentary-body");
      const node = sel.anchorNode;
      if (!host || !node || !host.contains(node)) return;   // keep the last pick
      setPicked(sel.toString().trim());
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [open]);

  // ── Derived ──────────────────────────────────────────────────────────────
  const activeVerse = useMemo(
    () => verses.find((v) => v.verse_key === activeAyah) ?? null,
    [verses, activeAyah],
  );

  const words = useMemo(
    () => activeVerse?.words?.filter((w) => w.char_type_name === "word") ?? [],
    [activeVerse],
  );

  const sourceName = sources.find((s) => s.slug === sourceSlug)?.name
    ?? (sourceSlug === "maarif-en" ? "Maʿārif al-Qurʾān (English)" : "Ibn Kathīr (English)");

  /** Hand the chosen text to the editor, which owns insertion. */
  const embed = useCallback((mode: "selection" | "full") => {
    if (!entry || !activeAyah) return;
    const html = mode === "selection"
      ? `<p>${picked.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`
      : (entry.contentHtml ?? "");
    window.dispatchEvent(new CustomEvent("tl:embed-tafsir", {
      detail: {
        verseKey:   activeAyah,
        sourceName,
        sourceSlug,
        // Empty contentHtml makes the block fetch the full entry itself.
        contentHtml: mode === "selection" ? html : (html || ""),
        partial:     mode === "selection",
      },
    }));
  }, [entry, activeAyah, picked, sourceName, sourceSlug]);


  const TABS: { id: Tab; label: string }[] = [
    { id: "commentary",   label: t("drawer.commentary")   },
    { id: "wbw",          label: t("drawer.wordByWord") },
    /* Surah Info is NOT a tafsīr source: it describes the Surah as a whole
       rather than commenting on this āyah, so it gets its own section instead
       of being mixed into the commentary. */
    { id: "info",         label: "Sūrah info" },
  ];

  /* Full-screen is a per-reader habit, not a per-session one: someone who
     reads tafsir wide wants it wide next time too. Restored in an effect,
     because reading localStorage during render makes the server and client
     disagree and React discards the tree on hydration. */
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    try { setExpanded(localStorage.getItem(LS_EXPANDED_KEY) === "1"); } catch { /* private mode */ }
  }, []);
  const toggleExpanded = useCallback(() => {
    setExpanded((v) => {
      try { localStorage.setItem(LS_EXPANDED_KEY, v ? "0" : "1"); } catch { /* private mode */ }
      return !v;
    });
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div
      className="drawer-overlay"
      data-open={open ? "true" : "false"}
      data-expanded={expanded ? "true" : "false"}
    >

      {/* ── Header ── */}
      <div className="drawer-head">
        <div className="drawer-head-text">
          <div className="drawer-head-title">{t("drawer.title")}</div>
          {/* Then the reference. The source is not named here: the select
              under the header already shows it, and the commentary opens with
              its citation, so a third copy only pushed the text down. */}
          {activeAyah && (
            <div className="drawer-head-ref">Al-Qurʾān {activeAyah}</div>
          )}
        </div>
        <button
          className="drawer-close"
          onClick={toggleExpanded}
          title={expanded ? "Restore" : "Full screen"}
          aria-label={expanded ? "Restore Tafsīr panel" : "Expand Tafsīr to full screen"}
          aria-pressed={expanded}
        >
          {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
        <button className="drawer-close" onClick={onClose} title="Close" aria-label="Close Tafsīr">
          <X size={14} />
        </button>
      </div>

      {/* ── Source selector ── */}
      <div className="drawer-source-bar">
        {/* The uppercase "SOURCE" label is dropped: the row is self-evident,
            and the group keeps an accessible name. */}
        {/* A select, not a row of chips. There are thirty-odd languages in the
            catalogue; laid out as chips they filled the header with a wall of
            undifferentiated options, none of which most readers ever want —
            and the source control beside it was already a select, so the two
            halves of the same decision looked like different kinds of thing.
            The count sits in the label because it is what makes one language
            worth choosing over another. */}
        <div className="drawer-lang-wrap">
          <select
            className="drawer-lang-select"
            aria-label="Tafsīr language"
            value={langFilter}
            onChange={(e) => switchLang(e.target.value)}
          >
            <option value="all">All languages</option>
            {languages.map(([code, count]) => (
              <option key={code} value={code}>
                {TAFSIR_LANGUAGE_NAMES[code] ?? code.toUpperCase()} ({count})
              </option>
            ))}
          </select>
        </div>
        <div className="drawer-source-select-wrap">
          <select
            className="drawer-source-select"
            value={sourceSlug}
            onChange={(e) => switchSource(e.target.value)}
          >
            {filteredSources.length === 0 ? (
              <option value="ibn-kathir-en">Ibn Kathīr (English)</option>
            ) : (
              filteredSources.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}{langFilter === "all" ? ` · ${s.language.toUpperCase()}` : ""}
                </option>
              ))
            )}
          </select>
          <svg className="drawer-source-chevron" width="11" height="11" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2.5"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="drawer-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className="drawer-tab"
            data-active={tab === t.id ? "true" : "false"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Split: ayah navigator + content ── */}
      <div className="drawer-split">

        {/* Ayah navigator */}
        <div className="drawer-ayah-nav scroll">
          {verses.map((v) => {
            const n        = parseInt(v.verse_key.split(":")[1], 10);
            const isActive = v.verse_key === activeAyah;
            return (
              <button
                key={v.verse_key}
                ref={isActive ? activeBtnRef : null}
                className="drawer-ayah-btn"
                data-active={isActive ? "true" : "false"}
                onClick={() => setActiveAyah(v.verse_key)}
                title={`Ayah ${n}`}
              >
                {n}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="drawer-body scroll">

          {/* Verse preview */}
          {activeVerse && (
            <section className="drawer-verse" aria-label="Ayah">
              <p className="drawer-verse-arabic" dir="rtl" lang="ar">{verseArabic(activeVerse)}</p>
              {activeVerse.translations?.[0]?.text && (
                <p className="drawer-verse-translation">
                  {plainTranslation(activeVerse.translations[0].text)}
                </p>
              )}
            </section>
          )}

          {/* ── Commentary ── */}
          {tab === "commentary" && (
            <>
              {loading && (
                <div className="drawer-skeleton">
                  {[88, 70, 93, 62, 80, 75, 55, 85].map((w, i) => (
                    <div key={i} className="drawer-sk-line" style={{ width: `${w}%` }} />
                  ))}
                </div>
              )}

              {!loading && error && (
                <div className="drawer-error">{error}</div>
              )}

              {!loading && absent && activeAyah && (() => {
                const s = activeAyah.split(":")[0];
                const a = Number(activeAyah.split(":")[1]);
                // The nearest few on either side, in order.
                const near = [...absent.covered]
                  .sort((x, y) => Math.abs(x - a) - Math.abs(y - a) || x - y)
                  .slice(0, 12)
                  .sort((x, y) => x - y);
                return (
                  <div className="drawer-absent">
                    <p className="drawer-absent-title">{absent.name} has no commentary on {activeAyah}.</p>
                    <p className="drawer-absent-body">
                      {absent.covered.length
                        ? "It comments on some āyāt only. In this sūrah:"
                        : "It comments on some āyāt only, and none in this sūrah. Choose another commentary above."}
                    </p>
                    {near.length > 0 && (
                      <div className="drawer-absent-ayat">
                        {near.map((n) => (
                          <button key={n} type="button" className="drawer-absent-ayah" onClick={() => setActiveAyah(`${s}:${n}`)}>
                            {s}:{n}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {!loading && !error && entry && (
                <div className="commentary-section">
                  {/* A citation, not an author row. The initials disc and the
                      Cached/Live badge made delivery status look like content;
                      it moves to the title attribute, where it is still
                      discoverable but no longer a headline. */}
                  <div
                    className="commentary-cite"
                    title={entry.fromCache ? "Served from cache" : "Fetched live"}
                  >
                    <cite className="commentary-name">{sourceName}</cite>
                    <span className="commentary-sub">
                      {TAFSIR_LANGUAGE_NAMES[entry.source.language]
                        ?? entry.source.language.toUpperCase()} commentary
                    </span>
                  </div>
                  <div className="tafsir-embed">
                    <button
                      className="tafsir-embed-btn"
                      onClick={() => embed("selection")}
                      disabled={!picked}
                      title={picked
                        ? "Insert only the highlighted passage"
                        : "Highlight a passage in the commentary first"}
                    >
                      Embed selection
                    </button>
                    <button
                      className="tafsir-embed-btn"
                      onClick={() => embed("full")}
                      title="Insert the whole commentary for this āyah"
                    >
                      Embed full tafsīr
                    </button>
                    {!picked && (
                      <span className="tafsir-embed-hint">No passage selected</span>
                    )}
                  </div>
                  <div
                    className="commentary-body"
                    dir="auto"
                    // contentHtml is third-party; content is plain text whose
                    // tags must not survive the <p>/<br> re-wrapping either.
                    dangerouslySetInnerHTML={{
                      /* Sources that ship their own HTML keep it — their markup
                         is authoritative and is only styled, never rewritten.
                         Plain-text sources (Ibn Kathīr among them) were wrapped
                         into one undifferentiated run of <p>, which is why
                         section titles read exactly like prose and Arabic
                         ḥadīth ran left-to-right in the Latin serif. */
                      __html: entry.contentHtml
                        ? sanitizeTafsirHtml(entry.contentHtml)
                        : formatPlainTafsir(entry.content),
                    }}
                  />
                </div>
              )}

              {!loading && !error && !absent && !entry && (
                <div className="drawer-empty">Select an ayah to view commentary.</div>
              )}
            </>
          )}

          {/* ── Word-by-word ── */}
          {tab === "wbw" && (
            activeVerse ? (
              <div className="wbw">
                {/* Reading cells, not controls. The "Open in word panel"
                    action pointed at a panel that was never mounted. */}
                {words.map((w, i) => (
                  <div key={i} className="wbw-cell">
                    <div className="wbw-ar">{w.text}</div>
                    <div className="wbw-tr">{w.transliteration?.text}</div>
                    <div className="wbw-en">{w.translation?.text}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="drawer-empty">Select an ayah to view word breakdown.</div>
            )
          )}

          {/* ── Surah Info ── */}
          {tab === "info" && (
            <div className="surah-info">
              {infoState === "loading" && (
                <div className="drawer-skeleton">
                  {[70, 92, 84, 60, 88].map((w, i) => (
                    <div key={i} className="drawer-sk-line" style={{ width: `${w}%` }} />
                  ))}
                </div>
              )}
              {infoState === "error" && (
                <div className="drawer-error">Surah information could not be loaded.</div>
              )}
              {infoState === "ready" && info && (
                <>
                  <div className="surah-info-head">
                    <h2 className="surah-info-name">
                      {info.surahName}
                      <span className="surah-info-num">Surah {info.surahNumber}</span>
                    </h2>
                    <p className="surah-info-source">{info.source}</p>
                  </div>
                  <div
                    className="surah-info-body commentary-body"
                    dir="auto"
                    dangerouslySetInnerHTML={{ __html: info.html }}
                  />
                </>
              )}
            </div>
          )}

        </div>{/* end .drawer-body */}
      </div>{/* end .drawer-split */}
    </div>
  );
}
