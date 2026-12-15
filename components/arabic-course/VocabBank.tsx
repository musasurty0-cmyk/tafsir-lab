"use client";
/**
 * The vocabulary bank (screen 25): every word introduced or saved, grouped by
 * status, with search, filters and sorting kept on this device.
 */
import TabIntro from "./TabIntro";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Copy, Dices, Search, X } from "lucide-react";
import { Donut, StatusList, STATUS_TEXT, WordRow } from "./bits";
import type { WordRow as W } from "@/lib/services/arabic-course/learner";
import type { WordStatus } from "@/lib/arabic-course/fsrs";
import { searchKey } from "@/lib/arabic-course/arabic";

const ORDER: WordStatus[] = ["new", "needs_practice", "learning", "mastered"];
type Sort = "status" | "due" | "alpha" | "recent" | "freq";

const SORT_TEXT: Record<Sort, string> = { status: "By status", due: "Due soonest", alpha: "Alphabetical", recent: "Recently added", freq: "Most in the Qurʾān" };

export default function VocabBank({ words, counts, searching, onCloseSearch }: { words: W[]; counts: Record<WordStatus, number> & { total: number }; searching: boolean; onCloseSearch: () => void }) {
  const [q, setQ] = useState("");
  // ten words per group, then "Show N more", as the reference; a search or filter shows everything it finds
  const STEP = 10;
  const [more, setMore] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<WordStatus | "all">("all");
  const [topic, setTopic] = useState<number | 0>(0);
  const [onlyQuran, setOnlyQuran] = useState(false);
  const [onlyBm, setOnlyBm] = useState(false);
  const [onlyDue, setOnlyDue] = useState(false);
  const [sort, setSort] = useState<Sort>("status");
  const topics = useMemo(() => [...new Set(words.map((w) => w.topic).filter((t): t is number => !!t))].sort((a, b) => a - b), [words]);
  const now = Date.now();
  const list = useMemo(() => {
    const k = searchKey(q), ql = q.trim().toLowerCase();
    let ws = words.filter((w) =>
      (!q.trim() || searchKey(w.ar).includes(k) && k.length > 0 || w.gloss.toLowerCase().includes(ql) || w.tr.toLowerCase().includes(ql)) &&
      (status === "all" || w.status === status) && (!topic || w.topic === topic) && (!onlyQuran || !!w.quranCount) && (!onlyBm || w.bookmarked) &&
      (!onlyDue || (w.due && new Date(w.due).getTime() <= now)));
    const by: Record<Sort, (a: W, b: W) => number> = {
      status: () => 0,
      due: (a, b) => (a.due ? +new Date(a.due) : Infinity) - (b.due ? +new Date(b.due) : Infinity),
      alpha: (a, b) => a.ar.localeCompare(b.ar, "ar"),
      recent: (a, b) => +new Date(b.introducedAt) - +new Date(a.introducedAt),
      freq: (a, b) => (b.quranCount ?? 0) - (a.quranCount ?? 0),
    };
    ws = [...ws].sort(by[sort]);
    return ws;
  }, [words, q, status, topic, onlyQuran, onlyBm, onlyDue, sort, now]);
  const groups = sort === "status" ? ORDER.map((s) => ({ s, ws: list.filter((w) => w.status === s) })).filter((g) => g.ws.length) : [{ s: null, ws: list }];
  const filtered = q || status !== "all" || topic || onlyQuran || onlyBm || onlyDue;
  const shown = (k: string) => (filtered ? 400 : more[k] ?? STEP);
  return (
    <>
      <TabIntro id="bank" title="Revision" icon={<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M7.5 3.6h9" fill="none" /><path d="M5.8 6.6h12.4" fill="none" /><rect x="4" y="9.6" width="16" height="11" rx="2.6" /></svg>}>
        Words from your lessons come back here when they are due. A few minutes a day keeps them for good.
      </TabIntro>
      <div className="ac-row" style={{ gap: 20, marginTop: 16 }}>
        <Donut counts={counts} />
        <StatusList counts={counts} />
      </div>
      <div className="ac-row" style={{ marginTop: 18 }}>
        <Link href="/arabic/review?start=1" className="ac-btn ac-btn--quiet ac-grow" style={{ justifyContent: "flex-start", borderRadius: 14, height: 51, gap: 12, paddingLeft: 18 }}><Copy size={18} /> Review Flashcards</Link>
        <Link href="/arabic/review?custom=1" className="ac-circle" style={{ width: 51, height: 51 }} aria-label="Custom review: choose words, size and direction"><Dices /></Link>
      </div>
      {searching && (
        <div className="ac-filters">
          <div className="ac-searchfield">
            <Search size={18} aria-hidden="true" />
            <input autoFocus placeholder="Arabic, English or Latin letters" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your words" enterKeyHint="search" />
            <button type="button" aria-label="Close search and filters" onClick={() => { setQ(""); setStatus("all"); setTopic(0); setOnlyQuran(false); setOnlyBm(false); setOnlyDue(false); setSort("status"); onCloseSearch(); }}><X size={16} /></button>
          </div>
          <div className="ac-chiprow">
            <label className="ac-menu-pill" data-on={status !== "all"}>
              <span>{status === "all" ? "Status" : STATUS_TEXT[status][0].toUpperCase() + STATUS_TEXT[status].slice(1)}</span><ChevronDown size={14} aria-hidden="true" />
              <select value={status} onChange={(e) => setStatus(e.target.value as WordStatus | "all")} aria-label="Status">
                <option value="all">Any status</option>{ORDER.map((s) => <option key={s} value={s}>{STATUS_TEXT[s]}</option>)}
              </select>
            </label>
            {topics.length > 0 && (
              <label className="ac-menu-pill" data-on={topic !== 0}>
                <span>{topic ? `Topic ${topic}` : "Topic"}</span><ChevronDown size={14} aria-hidden="true" />
                <select value={topic} onChange={(e) => setTopic(Number(e.target.value))} aria-label="Topic">
                  <option value={0}>Any topic</option>{topics.map((t) => <option key={t} value={t}>Topic {t}</option>)}
                </select>
              </label>
            )}
            <label className="ac-menu-pill" data-on={sort !== "status"}>
              <span>{SORT_TEXT[sort]}</span><ChevronDown size={14} aria-hidden="true" />
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
                {(Object.keys(SORT_TEXT) as Sort[]).map((k) => <option key={k} value={k}>{SORT_TEXT[k]}</option>)}
              </select>
            </label>
            <button type="button" className="ac-menu-pill" aria-pressed={onlyDue} data-on={onlyDue} onClick={() => setOnlyDue((v) => !v)}>Due today</button>
            <button type="button" className="ac-menu-pill" aria-pressed={onlyQuran} data-on={onlyQuran} onClick={() => setOnlyQuran((v) => !v)}>In the Qurʾān</button>
            <button type="button" className="ac-menu-pill" aria-pressed={onlyBm} data-on={onlyBm} onClick={() => setOnlyBm((v) => !v)}>Bookmarked</button>
          </div>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{list.length} words</p>
      {words.length === 0 && <div className="ac-empty ac-card"><h2>Your vocabulary is empty.</h2><p>Finish your first lesson and its words appear here, ready to review.</p><Link className="ac-btn ac-btn--sm" href="/arabic">Go to your lesson</Link></div>}
      {words.length > 0 && list.length === 0 && <div className="ac-empty"><h2>No words match.</h2><p>{filtered ? "Clear a filter or search for something else. To look up any word, use the dictionary." : ""}</p><Link className="ac-link" href={`/arabic/dictionary${q ? `?q=${encodeURIComponent(q)}` : ""}`}>Search the dictionary ›</Link></div>}
      {groups.map((g) => (
        <section key={g.s ?? "all"}>
          {g.s && <div className={`ac-row ac-status-${g.s}`} style={{ gap: 8, margin: "22px 0 10px", fontWeight: 600, fontSize: 15 }}><i className="ac-dot" style={{ width: 7, height: 7 }} />{STATUS_TEXT[g.s][0].toUpperCase() + STATUS_TEXT[g.s].slice(1)} <span className="ac-muted">({g.ws.length})</span></div>}
          {!g.s && <div style={{ height: 14 }} />}
          {g.ws.slice(0, shown(g.s ?? "all")).map((w) => <WordRow key={w.itemId} w={w} href={`/arabic/bank/vocabulary/${encodeURIComponent(w.itemId)}`} />)}
          {g.ws.length > shown(g.s ?? "all") && (
            <button type="button" className="ac-showmore" onClick={() => setMore((m) => ({ ...m, [g.s ?? "all"]: shown(g.s ?? "all") + STEP }))}>
              Show {Math.min(STEP, g.ws.length - shown(g.s ?? "all"))} more
            </button>
          )}
        </section>
      ))}
    </>
  );
}
