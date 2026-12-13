"use client";
/**
 * The Qur'an in the Arabic course (spec §14, screens 21–23): the app's own
 * Mushaf page renderer (QCF glyphs, the real page layout), with a tap on a word
 * opening the shared inspector. The text is never altered; status colours are
 * an optional underline from the learner's vocabulary. Meanings, segments and
 * chips come only from the Quranic Arabic Corpus and quran.com word-by-word.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import QCFMushafPage from "@/components/workspace/QCFMushafPage";
import Inspector, { type InspectWord } from "./Inspector";
import { useActiveTime } from "./hooks";
import type { Chapter, QCFVerse } from "@/lib/types";
import { displaySegments, stemOf, unitOf, wordChips, type CorpusSeg } from "@/lib/arabic-course/corpus";
import { plainTranslation } from "@/lib/quran-text";
import type { WordStatus } from "@/lib/arabic-course/fsrs";

type Morph = Record<string, [string, string, string, string, string][]>;
const CARD_W = 720;
const TO_PAGE: Record<string, "learning" | "almost" | "learnt"> = { needs_practice: "learning", learning: "almost", mastered: "learnt" };

export default function QuranReader({ chapter, firstPage, lastPage, startPage, juzOf, unitStatus, stagesDone, prefs, focusWord }: {
  chapter: Chapter; firstPage: number; lastPage: number; startPage: number; juzOf: Record<number, number>;
  unitStatus: Record<string, WordStatus>; stagesDone: string[]; prefs: { translit: boolean; advancedChips: boolean; quranUnderline: boolean };
  focusWord: string | null;
}) {
  useActiveTime("quran");
  const router = useRouter();
  const [page, setPage] = useState(startPage);
  const [verses, setVerses] = useState<QCFVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [seg, setSeg] = useState<Record<string, CorpusSeg[][]> | null>(null);
  const [morph, setMorph] = useState<Morph | null>(null);
  const [pick, setPick] = useState<{ key: string; word: InspectWord } | null>(null);
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState(false);
  const [showTr, setShowTr] = useState(false);
  const [underline, setUnderline] = useState(prefs.quranUnderline);
  const cardRef = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(900);
  const stages = useMemo(() => new Set(stagesDone), [stagesDone]);

  useEffect(() => {
    let live = true;
    setLoading(true); setError(false);
    fetch(`/api/quran/page/${page}?v=2`).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { verses?: QCFVerse[] }) => { if (live) { setVerses((d.verses ?? []).filter((v) => v.verse_key.startsWith(`${chapter.id}:`))); setLoading(false); } })
      .catch(() => { if (live) { setError(true); setLoading(false); } });
    router.replace(`/arabic/quran/${chapter.id}?page=${page}`, { scroll: false });
    return () => { live = false; };
  }, [page, chapter.id, router]);

  useEffect(() => {
    fetch(`/data/qseg/${chapter.id}.json`).then((r) => r.json()).then((d) => setSeg(d.a)).catch(() => setSeg({}));
    fetch(`/data/morph/${chapter.id}.json`).then((r) => r.json()).then((d) => setMorph(d.a)).catch(() => setMorph({}));
  }, [chapter.id]);

  // fit the Mushaf's widest line (not its whole paper card) to the screen, as a phone Mushaf does
  const [left, setLeft] = useState(0);
  useLayoutEffect(() => {
    const fit = () => {
      const w = wrap.current?.clientWidth ?? CARD_W;
      // the glyphs' real extent on each line (lines themselves are full-width flex rows)
      const cur = inner.current ? inner.current.getBoundingClientRect().width / CARD_W || 1 : 1;
      let widest = 0;
      inner.current?.querySelectorAll<HTMLElement>(".qcf-line").forEach((line) => {
        const kids = [...line.children] as HTMLElement[];
        if (!kids.length) return;
        const rs = kids.map((k) => k.getBoundingClientRect()).filter((r) => r.width > 0);
        if (!rs.length) return;
        widest = Math.max(widest, (Math.max(...rs.map((r) => r.right)) - Math.min(...rs.map((r) => r.left))) / cur);
      });
      const content = widest > 200 && widest < CARD_W ? widest + 16 : CARD_W;
      const s = Math.min(1.25, w / content);
      setScale(s);
      setLeft((w - CARD_W * s) / 2);
      setHeight((inner.current?.offsetHeight ?? 900) * s);
    };
    fit();
    const t = setTimeout(fit, 400);
    const ro = new ResizeObserver(fit);
    if (wrap.current) ro.observe(wrap.current);
    if (inner.current) ro.observe(inner.current);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, [verses]);

  const unitAt = (key: string) => { const [, a, w] = key.split(":"); const s = seg?.[a]?.[Number(w) - 1]; return s ? unitOf(s) : null; };
  const wordStatus = useMemo(() => {
    const m = new Map<string, "learning" | "almost" | "learnt">();
    if (!seg || !underline) return m;
    for (const v of verses) for (const w of v.words) {
      if (w.char_type_name !== "word") continue;
      const key = `${v.verse_key}:${w.position}`;
      const u = unitAt(key);
      const st = u ? unitStatus[u] : undefined;
      if (st && TO_PAGE[st]) m.set(key, TO_PAGE[st]);
    }
    return m;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verses, seg, unitStatus, underline]);

  const open = (verseKey: string, pos: number | null) => {
    if (pos == null) return;
    const v = verses.find((x) => x.verse_key === verseKey);
    const w = v?.words.find((x) => x.position === pos);
    if (!v || !w || w.char_type_name !== "word") return;
    const [, a] = verseKey.split(":");
    const segs = seg?.[a]?.[pos - 1];
    const m = morph?.[a]?.[pos - 1];
    const gloss = m?.[4] && m[4] !== "-" ? m[4] : w.translation?.text ?? "";
    const stem = segs ? stemOf(segs) : null;
    const unit = segs ? unitOf(segs) : null;
    setPick({ key: `${verseKey}:${pos}`, word: {
      surface: w.text_qpc_hafs, gloss, tr: w.transliteration?.text, chips: segs ? wordChips(segs) : undefined,
      seg: segs && segs.length > 1 ? displaySegments(segs, gloss) : undefined,
      itemId: unit ? `q:${unit}` : undefined, lemma: stem?.[3] || undefined, root: stem?.[4] || null,
      ref: verseKey, source: "Quranic Arabic Corpus (GPL); meaning: quran.com word by word", unknown: !segs,
    } });
  };

  const juz = juzOf[page];
  const go = (p: number) => { if (p >= firstPage && p <= lastPage) { setPick(null); setPage(p); window.scrollTo({ top: 0 }); } };
  const translations = verses.map((v) => ({ key: v.verse_key, text: plainTranslation((v as QCFVerse & { translations?: { text: string }[] }).translations?.[0]?.text ?? "") }));

  return (
    <div className="ac-page ac-page--wide" style={{ maxWidth: 820, paddingBottom: 120 }}>
      <header className="ac-top">
        <Link transitionTypes={["nav-back"]} href="/arabic/quran" className="ac-circle" aria-label="All sūrahs"><ChevronLeft /></Link>
        <div className="ac-top__title">
          <b>{chapter.name_simple} <span className="ac-ar" lang="ar" style={{ fontWeight: 400 }}>{chapter.name_arabic}</span></b>
          <small>Page {page}{juz ? `, Juzʾ ${juz}` : ""}</small>
        </div>
        <div style={{ position: "relative" }}>
          <button type="button" className="ac-circle" aria-label="Reading options" aria-expanded={menu} onClick={() => setMenu((x) => !x)}><Ellipsis /></button>
          {menu && (
            <div className="ac-card" style={{ position: "absolute", right: 0, top: 56, zIndex: 30, width: 250, display: "grid", gap: 4 }}>
              <button role="switch" aria-checked={showTr} className="ac-switch" style={{ justifyContent: "space-between", padding: "6px 0" }} onClick={() => setShowTr((x) => !x)}>Translation<i /></button>
              <button role="switch" aria-checked={underline} className="ac-switch" style={{ justifyContent: "space-between", padding: "6px 0" }} onClick={() => setUnderline((x) => !x)}>Colour my words<i /></button>
              <label className="ac-row" style={{ justifyContent: "space-between", fontSize: 14 }}>Go to page
                <input type="number" min={firstPage} max={lastPage} defaultValue={page} style={{ width: 70 }} className="ac-select"
                  onKeyDown={(e) => { if (e.key === "Enter") { go(Number((e.target as HTMLInputElement).value)); setMenu(false); } }} />
              </label>
              <Link href="/arabic/quran" className="ac-link" style={{ padding: "6px 0" }}>Another sūrah ›</Link>
            </div>
          )}
        </div>
      </header>
      <div ref={wrap} className="ac-quran" data-start={page === firstPage} style={{ height, position: "relative", overflow: "hidden", margin: "0 -20px" }}>
        <div ref={inner} style={{ width: CARD_W, transform: `scale(${scale})`, transformOrigin: "top left", position: "absolute", left, top: 0 }}>
          {error ? <div className="ac-empty"><h2>This page could not load.</h2><button className="ac-btn" onClick={() => go(page)}>Try again</button></div> : (
            <QCFMushafPage
              verses={verses} pageNumber={page} chapter={chapter} loading={loading} cardRef={cardRef}
              onRegisterAyahRef={() => {}} onRegisterWordRef={() => {}} onOpenFocus={open}
              selectedWordKey={pick?.key ?? focusWord} wordStatus={wordStatus.size ? wordStatus : undefined}
            />
          )}
        </div>
      </div>
      {showTr && !loading && (
        <div className="ac-card ac-stack" style={{ marginTop: 16 }}>
          <div className="ac-tile__label">Translation · Saheeh International</div>
          {translations.map((t) => <p key={t.key} style={{ margin: 0, lineHeight: 1.6 }}><span className="ac-badge" style={{ marginRight: 8 }}>{t.key}</span>{t.text}</p>)}
        </div>
      )}
      <div className="ac-rnav">
        <button type="button" onClick={() => go(page + 1)} disabled={page >= lastPage} aria-label="Next page"><ChevronLeft /></button>
        <span>Page {page}</span>
        <button type="button" onClick={() => go(page - 1)} disabled={page <= firstPage} aria-label="Previous page"><ChevronRight /></button>
      </div>
      <p className="ac-muted" style={{ fontSize: 12.5, textAlign: "center" }}>Tap any word for its meaning, parts and grammar. Word data: Quranic Arabic Corpus (GPL) and quran.com.</p>
      {pick && (
        <Inspector word={pick.word} stagesDone={stages} advanced={prefs.advancedChips} showTranslit={prefs.translit}
          inVocab={!!pick.word.itemId && (!!unitStatus[pick.word.itemId.slice(2)] || !!added[pick.word.itemId])}
          onVocabChange={(id, on) => setAdded((a) => ({ ...a, [id]: on }))} onClose={() => setPick(null)} />
      )}
    </div>
  );
}
