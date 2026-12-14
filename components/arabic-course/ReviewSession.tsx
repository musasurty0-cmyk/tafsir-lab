"use client";
/**
 * A review session (spec §10, screens 35–38). Tap, Enter or Space reveals;
 * Again / Hard / Good grade by button, by keys 1/2/3, or by swiping a card
 * past a quarter of its width (left = Again, right = Good). Moving between
 * cards with the arrows never grades. The last grade can be undone.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck, Check, ChevronLeft, ChevronRight, Hand, Minus, Share, Volume2, X, MessageSquareWarning } from "lucide-react";
import Chips from "./Chips";
import { api, flipCard, useActiveTime, useArabicVoice } from "./hooks";
import type { Form } from "@/lib/arabic-course/types";

interface Item {
  itemId: string; ar: string; forms: Form[]; gloss: string; senses: string[]; tr: string; pos: string; chips: string[];
  root: string | null; quranCount: number | null; status: string; score: number;
  graded: { id: string; rating: number } | null; next: Record<string, string> | null;
}
export interface SessionData { id: string; mode: string; direction: string; cursor: number; items: Item[]; stagesDone: string[]; prefs: { translit: boolean; advancedChips: boolean; audioRate: number } }

const wait = (iso: string | undefined, now: number) => {
  if (!iso) return "";
  const m = Math.max(1, Math.round((new Date(iso).getTime() - now) / 60000));
  return m < 60 ? `${m}m` : m < 60 * 24 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};

export default function ReviewSession({ data, bookmarked: bm0 }: { data: SessionData; bookmarked: string[] }) {
  const router = useRouter();
  useActiveTime("review");
  const voice = useArabicVoice(data.prefs.audioRate);
  const stagesDone = useMemo(() => new Set(data.stagesDone), [data.stagesDone]);
  const [items, setItems] = useState(data.items);
  const firstOpen = items.findIndex((x) => !x.graded);
  const [cur, setCur] = useState(Math.min(Math.max(data.cursor, firstOpen >= 0 ? firstOpen : 0), items.length - 1));
  const [dir, setDir] = useState(data.direction as "ar-en" | "en-ar");
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ reviewId: string; idx: number; label: string } | null>(null);
  const [drag, setDrag] = useState(0);
  const [bookmarked, setBookmarked] = useState(new Set(bm0));
  const [report, setReport] = useState(false);
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const it = items[cur];
  const remaining = items.filter((x) => !x.graded).length;
  const now = Date.now();

  const move = useCallback((i: number) => {
    const n = Math.max(0, Math.min(items.length - 1, i));
    setCur(n); setRevealed(false); setDrag(0);
    api("review/cursor", { sessionId: data.id, cursor: n }).catch(() => {});
  }, [items.length, data.id]);

  const finish = useCallback(async () => {
    await api("review/finish", { sessionId: data.id }).catch(() => {});
    router.push(`/arabic/review/summary?s=${data.id}`);
  }, [data.id, router]);

  const grade = useCallback(async (rating: 1 | 2 | 3) => {
    if (!it || it.graded || busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await api<{ reviewId: string }>("review/grade", { sessionId: data.id, itemId: it.itemId, rating, idemKey: `rv:${data.id}:${it.itemId}` });
      const nextItems = items.map((x, k) => (k === cur ? { ...x, graded: { id: r.reviewId, rating } } : x));
      setItems(nextItems);
      setUndo({ reviewId: r.reviewId, idx: cur, label: rating === 1 ? "Again" : rating === 2 ? "Hard" : "Good" });
      const nextOpen = nextItems.findIndex((x, k) => k > cur && !x.graded);
      const anyOpen = nextItems.findIndex((x) => !x.graded);
      if (nextOpen >= 0) move(nextOpen); else if (anyOpen >= 0) move(anyOpen); else await finish();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false); setDrag(0);
  }, [it, busy, data.id, items, cur, move, finish]);

  const doUndo = async () => {
    if (!undo) return;
    try {
      await api("review/undo", { reviewId: undo.reviewId });
      setItems((xs) => xs.map((x, k) => (k === undo.idx ? { ...x, graded: null } : x)));
      move(undo.idx); setUndo(null);
    } catch (e) { setErr((e as Error).message); setUndo(null); }
  };
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 6000); return () => clearTimeout(t); }, [undo]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,[contenteditable]")) return;
      if (e.key === " " || e.key === "Enter") { if ((e.target as HTMLElement)?.closest("button,a") && !(e.target as HTMLElement).classList.contains("ac-rcard")) return; e.preventDefault(); flipCard(cardRef.current, () => setRevealed((r) => !r)); }
      else if (revealed && ["1", "2", "3"].includes(e.key)) grade(Number(e.key) as 1 | 2 | 3);
      else if (e.key === "ArrowRight") move(cur + 1);
      else if (e.key === "ArrowLeft") move(cur - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [revealed, grade, move, cur]);

  const switchDir = () => {
    const d = dir === "ar-en" ? "en-ar" : "ar-en";
    setDir(d); setRevealed(false);
    api("review/cursor", { sessionId: data.id, cursor: cur, direction: d }).catch(() => {});
  };

  const width = cardRef.current?.offsetWidth ?? 340;
  const threshold = width * 0.25;
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const onDown = (e: React.PointerEvent) => { if (it?.graded) return; start.current = { x: e.clientX, y: e.clientY, t: Date.now() }; };
  const onMove = (e: React.PointerEvent) => { if (!start.current) return; const dx = e.clientX - start.current.x; if (Math.abs(dx) > 6) setDrag(dx); };
  const onUp = (e: React.PointerEvent) => {
    const s = start.current; start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x, dt = Math.max(1, Date.now() - s.t);
    const fast = Math.abs(dx) / dt > 0.9 && Math.abs(dx) > 50;
    if (Math.abs(dx) < 6) { setDrag(0); flipCard(cardRef.current, () => setRevealed((r) => !r)); return; }
    if (Math.abs(dx) >= threshold || fast) grade(dx < 0 ? 1 : 3); else setDrag(0);
  };

  if (!it) return null;
  const front = dir === "ar-en" ? "ar" : "en";
  const showAr = (front === "ar") !== revealed;
  const tf = reduce ? undefined : `translateX(${drag}px) rotate(${drag / 22}deg)`;
  const lean = drag / threshold;
  const isBookmarked = bookmarked.has(it.itemId);

  return (
    <div className="ac-review">
      <div className="ac-review__glow ac-review__glow--bad" style={{ opacity: Math.max(0, Math.min(1, -lean)) }} />
      <div className="ac-review__glow ac-review__glow--good" style={{ opacity: Math.max(0, Math.min(1, lean)) }} />
      <div className="ac-rtop">
        <Link transitionTypes={["nav-back"]} href="/arabic/bank" className="ac-circle" aria-label="Leave review (your grades are saved)"><ChevronLeft /></Link>
        <div className="ac-dots" aria-label={`Card ${cur + 1} of ${items.length}`}>
          {items.map((x, k) => <i key={x.itemId} data-cur={k === cur} data-done={!!x.graded} />)}
        </div>
        <div className="ac-row" style={{ gap: 8 }}>
          <span className="ac-pill" title="Cards left to grade" aria-label={`${remaining} left`}>{remaining}</span>
          <button type="button" className="ac-pill ac-pill--outline" onClick={switchDir} aria-label={dir === "ar-en" ? "Arabic to English. Switch to English to Arabic" : "English to Arabic. Switch to Arabic to English"}>
            <span dir="ltr" style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>{dir === "ar-en" ? <><span lang="ar" style={{ fontFamily: "var(--font-arabic)", direction: "rtl" }}>ع</span><span>→</span><span>A</span></> : <><span>A</span><span>→</span><span lang="ar" style={{ fontFamily: "var(--font-arabic)", direction: "rtl" }}>ع</span></>}</span>
          </button>
        </div>
      </div>

      <div className="ac-rtools">
        <div className="ac-rtools__group">
          <button type="button" aria-label="Share this word" onClick={() => { const t = `${it.ar}: ${it.gloss}`; if (navigator.share) navigator.share({ text: t }).catch(() => {}); else navigator.clipboard?.writeText(t); }}><Share /></button>
          <button type="button" aria-pressed={isBookmarked} aria-label={isBookmarked ? "Remove bookmark" : "Bookmark this word"}
            onClick={async () => { const on = !isBookmarked; setBookmarked((b) => { const n = new Set(b); if (on) n.add(it.itemId); else n.delete(it.itemId); return n; }); await api("words", { action: on ? "bookmark" : "unbookmark", itemId: it.itemId }).catch(() => {}); }}>
            {isBookmarked ? <BookmarkCheck /> : <Bookmark />}
          </button>
        </div>
        <button type="button" aria-label="Report a problem with this card" onClick={() => setReport(true)}><MessageSquareWarning /></button>
      </div>

      <div className="ac-rcard-wrap">
        <div
          ref={cardRef}
          className="ac-rcard"
          role="button"
          tabIndex={0}
          aria-label={revealed ? "Card back. Grade with 1, 2 or 3" : "Card front. Press Enter to reveal"}
          style={{ transform: tf, transition: drag === 0 ? "transform var(--spring-pill-d) var(--spring-pill)" : "none" }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { start.current = null; setDrag(0); }}
        >
          <Chips ids={it.chips} stagesDone={stagesDone} ctx={{ advanced: data.prefs.advancedChips }} />
          {showAr ? (
            <>
              <div className="ac-flash__ar" lang="ar">{it.ar}</div>
              {it.forms.length > 0 && <div className="ac-flash__forms" lang="ar">{it.forms.map((f) => f.ar).join("، ")}</div>}
              <button type="button" className="ac-speak" disabled={!voice.available} title={voice.label}
                aria-label={voice.available ? `Hear it (${voice.label})` : "Audio unavailable on this device"}
                onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); voice.speak(it.ar, it.itemId); }}><Volume2 /></button>
              {revealed && <div className="ac-rcard__divider" />}
              {revealed && <div className="ac-rcard__gloss" style={{ fontWeight: 650, fontSize: 20 }}>{it.gloss}</div>}
            </>
          ) : (
            <>
              <div className="ac-flash__en">{it.gloss}</div>
              {revealed && (
                <>
                  <div className="ac-rcard__divider" />
                  {data.prefs.translit && it.tr && <div className="ac-tr">{it.tr}</div>}
                  {it.senses.length > 0 && <><div className="ac-rcard__label">Also means</div><div>{it.senses.join(", ")}</div></>}
                  {it.root && (
                    <>
                      <div className="ac-rcard__label">Word family</div>
                      <Link className="ac-link" href={`/arabic/dictionary/roots/${encodeURIComponent(it.root)}`} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
                        <span className="ac-ar ac-ar--md" style={{ letterSpacing: ".25em" }}>{[...it.root].join(" ")}</span><ChevronRight size={16} />
                      </Link>
                    </>
                  )}
                </>
              )}
            </>
          )}
          {!revealed && !it.graded && <div className="ac-flash__hint">tap to reveal · swipe to grade<br /><Hand size={18} aria-hidden="true" /></div>}
          {it.graded && <div className="ac-graded-tag">Graded {it.graded.rating === 1 ? "Again" : it.graded.rating === 2 ? "Hard" : "Good"}</div>}
        </div>
      </div>

      {revealed && !it.graded && (
        <div className="ac-grades" role="group" aria-label="How well did you recall it?">
          <button type="button" className="ac-grade ac-grade--again" onClick={() => grade(1)} disabled={busy} aria-label={`Again (1): see it again in ${wait(it.next?.["1"], now)}`} title="Again (1)"><span><X /><small>{wait(it.next?.["1"], now)}</small></span></button>
          <button type="button" className="ac-grade ac-grade--hard" onClick={() => grade(2)} disabled={busy} aria-label={`Hard (2): next in ${wait(it.next?.["2"], now)}`} title="Hard (2)"><span><Minus /><small>{wait(it.next?.["2"], now)}</small></span></button>
          <button type="button" className="ac-grade ac-grade--good" onClick={() => grade(3)} disabled={busy} aria-label={`Good (3): next in ${wait(it.next?.["3"], now)}`} title="Good (3)"><span><Check /><small>{wait(it.next?.["3"], now)}</small></span></button>
        </div>
      )}
      {data.mode === "practice" && <p className="ac-center-note" style={{ fontSize: 13 }}>Practice: grades here do not change your review schedule.</p>}
      {err && <p className="ac-error" role="alert" style={{ margin: "12px 24px 0" }}>{err}</p>}

      <div className="ac-rnav">
        <button type="button" onClick={() => move(cur - 1)} disabled={cur === 0} aria-label="Previous card"><ChevronLeft /></button>
        <span>{cur + 1} / {items.length}</span>
        <button type="button" onClick={() => move(cur + 1)} disabled={cur === items.length - 1} aria-label="Next card"><ChevronRight /></button>
      </div>
      {remaining === 0 && <div style={{ padding: "0 24px 30px" }}><button className="ac-btn ac-btn--block" onClick={finish}>See summary</button></div>}

      {undo && <div className="ac-toast" role="status">Graded {undo.label}<button onClick={doUndo}>Undo</button></div>}
      {report && <ReportCard itemId={it.itemId} onClose={() => setReport(false)} />}
    </div>
  );
}

function ReportCard({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <>
      <div className="ac-scrim" onClick={onClose} aria-hidden="true" />
      <div className="ac-sheet" role="dialog" aria-modal="true" aria-label="Report a problem" style={{ textAlign: "left" }}>
        <div className="ac-sheet__handle" />
        {sent ? <p>Thank you. It has been sent to the team.</p> : (
          <>
            <h2 className="ac-h2">Report a problem?</h2>
            <p className="ac-muted">Tell us what is wrong with this card. Only your words and the card are sent: no screenshot.</p>
            <textarea className="ac-type" style={{ fontFamily: "var(--font-sans)", direction: "ltr", textAlign: "left", fontSize: 16 }} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="What is wrong?" />
            <div className="ac-row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
              <button className="ac-btn ac-btn--quiet ac-btn--sm" onClick={onClose}>Not now</button>
              <button className="ac-btn ac-btn--sm" disabled={!text.trim()} onClick={async () => { await api("feedback", { route: "/arabic/review", ref: itemId, text }).catch(() => {}); setSent(true); }}>Send</button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
