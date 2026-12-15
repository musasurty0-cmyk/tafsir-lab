"use client";
/** The dictionary landing and search (screen 29). Search runs in the browser over indexed data: no request per keystroke. */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X, ChevronRight, BookOpen } from "lucide-react";
import { search, type CourseRow, type QuranRoots } from "@/lib/arabic-course/dict-search";
import { api } from "./hooks";
import RootView from "./RootView";
import type { FamilyMember } from "@/lib/services/arabic-course/dictionary";

const TRY = ["كتب", "kataba", "ktb", "مدرسة", "book"];

export default function Dictionary({ known }: { known: string[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [course, setCourse] = useState<CourseRow[] | null>(null);
  const [roots, setRoots] = useState<QuranRoots | null>(null);
  const [err, setErr] = useState(false);
  const [info, setInfo] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById("ac-dock-field")); }, []);
  const knownSet = useMemo(() => new Set(known), [known]);
  useEffect(() => {
    api<CourseRow[]>("dictionary-index", undefined, "GET").then(setCourse).catch(() => setErr(true));
    fetch("/data/quran-roots.json").then((r) => r.json()).then((d) => setRoots(d.roots)).catch(() => setErr(true));
    try { setRecent(JSON.parse(localStorage.getItem("ac-dict-recent") ?? "[]")); } catch { /* private mode */ }
  }, []);
  const ready = !!course && !!roots;
  const res = useMemo(() => (ready ? search(q, course!, roots) : { roots: [], words: [] }), [q, course, roots, ready]);
  // a search that is a root opens that root's entry, as the reference does (كتب → verbs and nouns)
  const exactRoot = ready && res.roots[0]?.exact ? res.roots[0].root : null;
  const [entry, setEntry] = useState<{ root: string; total: number | null; verbs: FamilyMember[]; nouns: FamilyMember[] } | null>(null);
  useEffect(() => {
    if (!exactRoot) return;
    let live = true;
    api<{ root: string; total: number | null; verbs: FamilyMember[]; nouns: FamilyMember[] } | null>(`dictionary-root?r=${encodeURIComponent(exactRoot)}`, undefined, "GET")
      .then((f) => { if (live) setEntry(f); }).catch(() => { if (live) setEntry(null); });
    return () => { live = false; };
  }, [exactRoot]);
  const showEntry = !!exactRoot && entry?.root === exactRoot;
  const remember = (s: string) => {
    if (!s.trim()) return;
    const next = [s, ...recent.filter((x) => x !== s)].slice(0, 6);
    setRecent(next);
    try { localStorage.setItem("ac-dict-recent", JSON.stringify(next)); } catch { /* private mode */ }
  };
  const run = (s: string) => { setQ(s); remember(s); router.replace(`/arabic/dictionary?q=${encodeURIComponent(s)}`, { scroll: false }); };
  return (
    <div className="ac-page" style={{ paddingBottom: 130 }}>
      <div className="ac-row" style={{ justifyContent: "flex-end" }}>
        <button className="ac-circle" aria-label="About the dictionary" onClick={() => setInfo(true)} style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 19, fontWeight: 600 }}>i</button>
      </div>
      {!q.trim() ? (
        <>
          <h1 className="ac-h1" style={{ marginTop: 22 }}>Dictionary</h1>
          <p className="ac-sub" style={{ marginTop: 2 }}>TafsirLab Root Dictionary</p>
          <p style={{ color: "var(--a-ink-2)", fontSize: 16, lineHeight: 1.45, margin: "22px 0 0 4px" }}>Search by root, word, Latin letters or English meaning.</p>
          <div className="ac-eyebrow">Try</div>
          <div className="ac-row" style={{ flexWrap: "wrap", gap: 10 }}>
            {TRY.map((t) => <button key={t} className="ac-opt" style={{ width: "auto", minHeight: 38, height: 38, marginBottom: 0, padding: "0 15px", borderRadius: 999, background: "var(--a-card-2)", border: "1px solid var(--a-line-2)", fontFamily: /[؀-ۿ]/.test(t) ? "var(--font-arabic)" : undefined, fontSize: /[؀-ۿ]/.test(t) ? 19 : 16 }} onClick={() => run(t)}>{t}</button>)}
          </div>
          {recent.length > 0 && <>
            <div className="ac-row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
              <div className="ac-eyebrow">Recent</div>
              <button className="ac-muted" style={{ fontSize: 13 }} onClick={() => { setRecent([]); try { localStorage.removeItem("ac-dict-recent"); } catch { /* private mode */ } }}>Clear</button>
            </div>
            <div className="ac-row" style={{ flexWrap: "wrap", gap: 10 }}>{recent.map((t) => <button key={t} className="ac-opt" style={{ width: "auto", minHeight: 38, height: 38, marginBottom: 0, padding: "0 15px", borderRadius: 999, background: "var(--a-card-2)", border: "1px solid var(--a-line-2)", fontFamily: /[؀-ۿ]/.test(t) ? "var(--font-arabic)" : undefined, fontSize: /[؀-ۿ]/.test(t) ? 19 : 16 }} onClick={() => run(t)}>{t}</button>)}</div>
          </>}
        </>
      ) : (
        <section aria-live="polite">
          {!ready && !err && <p className="ac-muted">Loading the dictionary…</p>}
          {err && <p className="ac-error">The dictionary could not load. Check your connection and try again.</p>}
          {ready && <p className="sr-only">{res.roots.length} roots and {res.words.length} words</p>}
          {showEntry && entry && <RootView root={entry.root} total={entry.total} verbs={entry.verbs} nouns={entry.nouns} />}
          {ready && !showEntry && res.roots.length > 0 && (
            <>
              <div className="ac-eyebrow">{res.roots.length > 1 && !res.roots[0].exact ? "Roots this could be" : "Root"}</div>
              <div className="ac-stack">
                {res.roots.map((r) => (
                  <Link key={r.root} href={`/arabic/dictionary/roots/${encodeURIComponent(r.root)}`} className="ac-card ac-card--link ac-row" style={{ justifyContent: "space-between" }}>
                    <span className="ac-ar ac-ar--lg" style={{ letterSpacing: ".35em" }}>{[...r.root].join(" ")}</span>
                    <span className="ac-muted" style={{ fontSize: 14 }}>{r.members} {r.members === 1 ? "word" : "words"}{r.count ? ` · ${r.count} in the Qurʾān` : ""} <ChevronRight size={16} style={{ verticalAlign: "-3px" }} /></span>
                  </Link>
                ))}
              </div>
            </>
          )}
          {ready && !showEntry && res.words.length > 0 && (
            <>
              <div className="ac-eyebrow">Words</div>
              {res.words.map((w) => (
                <Link key={w.id} href={`/arabic/dictionary/words/${encodeURIComponent(w.id)}`} className="ac-wrow ac-card--link">
                  <div style={{ minWidth: 0 }}><div className="ac-wrow__ar">{w.ar}</div><div className="ac-wrow__gloss">{w.gloss}{w.root ? ` · root ${[...w.root].join(" ")}` : ""}</div></div>
                  <div className="ac-wrow__right">
                    {knownSet.has(w.id) && <span className="ac-badge">In vocabulary</span>}
                    {w.quranCount ? <span className="ac-badge"><BookOpen />{w.quranCount}</span> : null}
                  </div>
                </Link>
              ))}
            </>
          )}
          {ready && !res.roots.length && !res.words.length && (
            <div className="ac-empty"><h2>No results for “{q}”.</h2><p>Try the root letters (for example كتب or ktb), a word with or without vowels, or an English meaning.</p></div>
          )}
        </section>
      )}
      {/* The field lives in the shell's dock, which opens into it on this screen (29). */}
      {slot && createPortal(
        <>
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") run(q); }} placeholder="Root, word or meaning"
            aria-label="Search the dictionary" dir="auto" enterKeyHint="search" />
          {q && <button aria-label="Clear" onClick={() => { setQ(""); router.replace("/arabic/dictionary", { scroll: false }); input.current?.focus(); }}><X size={18} /></button>}
        </>, slot)}
      {info && (
        <>
          <div className="ac-scrim" onClick={() => setInfo(false)} />
          <div className="ac-sheet" role="dialog" aria-modal="true" aria-label="About the dictionary" style={{ textAlign: "left" }}>
            <div className="ac-sheet__handle" />
            <h2 className="ac-h2">A dictionary by root</h2>
            <p className="ac-prose">Arabic dictionaries are ordered by root, not spelling. Most words are three root letters poured into a pattern: كَتَبَ <i>he wrote</i>, كِتَابٌ <i>book</i> and كَاتِبٌ <i>writer</i> all come from ك ت ب.</p>
            <p className="ac-prose">Search finds the course&rsquo;s words and every word of the Qurʾān by root (Quranic Arabic Corpus). A root is shown only where the data gives one; particles and some names have none.</p>
            <button className="ac-btn ac-btn--sm" onClick={() => setInfo(false)}>Got it</button>
          </div>
        </>
      )}
    </div>
  );
}
