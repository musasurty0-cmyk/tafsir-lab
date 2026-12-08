"use client";

/**
 * The day's review: one card at a time, most important first, until the
 * reader's time is up. Then it stops and says how much is left, rather than
 * asking them to clear everything.
 *
 * Reciting cards (complete, recite, recall) can be checked word by word: type
 * what you recited and the text shows what was missed. A hint gives the
 * opening; a hinted answer is scheduled as Hard and never counts as recited
 * from memory.
 */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import GradeBar from "../review/GradeBar";
import { litHref, typingInField } from "./LitShell";
import type { Rating } from "@/lib/arabic/srs";
import type { CardKind } from "@/lib/literacy/levels";
import { markWords, opening } from "@/lib/literacy/words";

type Subject = "hadith" | "dua" | "seerah" | "person" | "surah" | "topic" | "narrative";
interface Text {
  ref: string; subject: Subject; n: number; title: string; arabic: string;
  english: string | null; source: string; link: string | null;
}
interface Card {
  cardId: string; kind: CardKind; subject: Subject; box: number; isNew: boolean; text: Text; meaning: string;
  entry?: Record<string, string>;
}

const WORDING = new Set<CardKind>(["complete", "recite_topic", "recite_number", "recall"]);

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const COLLECTION_NAME: Record<string, string> = {
  nawawi: "an-Nawawī’s Forty", riyad: "Riyāḍ al-Ṣāliḥīn", adab: "al-Adab al-Mufrad", bulugh: "Bulūgh al-Marām", adhkar: "the adhkār",
};
function collectionName(ref: string) {
  return COLLECTION_NAME[ref.split(":")[0]] ?? "the collection";
}

/** The two-minute drill's clock: counts down, then says time is up. Explaining is done aloud, so nothing is recorded. */
function TwoMinutes() {
  const [left, setLeft] = useState(120);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <p className="lit-clock" data-up={left === 0 ? "true" : undefined} aria-live="polite">
      {left === 0 ? "Two minutes. Reveal and compare." : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
    </p>
  );
}

const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

const KICKER: Record<Subject, string> = { hadith: "Hadith", dua: "Duʿāʾ", seerah: "Seerah", person: "People", surah: "Qurʾān", topic: "Theme", narrative: "Story" };

/** The reader's own notes as the answer to check against, for Seerah and people. */
function NotesAnswer({ c }: { c: Card }) {
  const e = c.entry ?? {};
  const rows: [string, string][] =
    c.kind === "event_next" ? [] :
    c.kind === "event_what" ? [["What happened", e.what], ["Why it matters", e.significance]] :
    c.kind === "event_context" ? [["Why it happened", e.why], ["What followed", e.followed]] :
    c.kind === "surah_purpose" ? [["Central objective", e.objective], ["Themes", e.themes]] :
    c.kind === "surah_explain" ? [["Central objective", e.objective], ["Themes", e.themes], ["Divisions", e.structure], ["Key āyāt", e.keyAyat]] :
    c.kind === "surah_passage" ? [[e.passage, e.passageLabel], ["The sūrah’s objective", e.objective]] :
    c.kind === "topic_what" ? [["What the Qurʾān says", e.summary]] :
    c.kind === "topic_ayat" ? [] :
    c.kind === "narrative_where" ? [["Where it is told", e.passages]] :
    c.kind === "narrative_telling" ? [["What this telling brings out", e.emphasis]] :
    [["Who they were", e.role], ["Why they matter", e.whyMatters]];
  const ayat: { key: string; text: string }[] = c.kind === "topic_ayat" && e.ayat ? JSON.parse(e.ayat) : [];
  return (
    <div className="lit-notes-answer">
      {(c.kind === "event_next" || c.kind === "person_name") && <p className="lit-answer-t">{c.text.title}</p>}
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <div key={k} className="lit-mine"><p className="lit-k">{k}</p><p>{v}</p></div>
      ))}
      {ayat.map((a) => (
        <div key={a.key} className="lit-ayah">
          <p className="lit-ar" lang="ar" dir="rtl">{a.text}</p>
          <p className="lit-src">{a.key}</p>
        </div>
      ))}
      {e.sources && <p className="lit-src"><span className="lit-status" data-status="notes">Your study notes</span> · {e.sources}</p>}
      {!e.sources && rows.some(([, v]) => v) && <p className="lit-src"><span className="lit-status" data-status="personal">Your note</span></p>}
      {ayat.length > 0 && <p className="lit-src"><span className="lit-status" data-status="primary">Primary text</span> · the Qurʾān</p>}
    </div>
  );
}

function prompt(c: Card): { ask: string; show: "arabic" | "opening" | "meaning" | null } {
  const t = c.text;
  switch (c.kind) {
    case "recognise":     return { ask: "Do you know this hadith?", show: "arabic" };
    case "meaning":       return { ask: c.subject === "dua" ? "What does this duʿāʾ mean?" : "What does this hadith mean?", show: "arabic" };
    case "topic":         return { ask: `What does the hadith “${t.title}” say?`, show: null };
    case "complete":      return { ask: "Complete it, word for word.", show: "opening" };
    case "recite_topic":  return { ask: `Recite the hadith “${t.title}”.`, show: null };
    case "recite_number": return { ask: `Recite ${collectionName(t.ref)}, hadith ${t.n}.`, show: null };
    case "recall":        return { ask: `Say the duʿāʾ: ${t.title}`, show: "meaning" };
    case "event_what":    return { ask: `What happened: ${t.title}?`, show: null };
    case "event_next":    return { ask: `What came after ${c.entry?.prev || "the start"}?`, show: null };
    case "event_context": return { ask: `${t.title}: why did it happen, and what followed?`, show: null };
    case "person_who":    return { ask: `Who was ${t.title}?`, show: null };
    case "person_name":   return { ask: `Who was ${lowerFirst(c.entry?.role ?? "")}?`, show: null };
    case "surah_purpose": return { ask: `What is the central purpose of ${t.title}?`, show: null };
    case "surah_explain": return { ask: `Explain ${t.title}, aloud, in two minutes.`, show: null };
    case "surah_passage": return { ask: `${t.title}, ${c.entry?.passage}: what is their place in the sūrah?`, show: null };
    case "topic_what":    return { ask: `What does the Qurʾān say about ${t.title}?`, show: null };
    case "topic_ayat":    return { ask: `Which āyāt speak of ${t.title}? Recite one if you can.`, show: null };
    case "narrative_where":   return { ask: `Where does the Qurʾān tell the story of ${t.title}?`, show: null };
    case "narrative_telling": return { ask: `${c.entry?.tellingSurah} (${c.entry?.tellingRange}): what does its telling of ${t.title} bring out?`, show: null };
    case "topic_open": case "topic_cross": case "topic_all": case "topic_multi": case "situation_recall":
      return { ask: c.entry?.prompt ?? t.title, show: null };
    case "rediscover":    return { ask: "You read this. Do you still know it?", show: "arabic" };
  }
}

const TICKED = new Set<CardKind>(["topic_open", "topic_cross", "topic_all", "topic_multi", "situation_recall"]);
const HELD_KIND: Record<string, string> = { ayah: "Āyah", hadith: "Hadith", dua: "Duʿāʾ", event: "Seerah", person: "Person", surah: "Sūrah" };
interface HeldView { ref: string; kind: string; label: string; arabic: string; note: string }

/** Everything held on the topic, to tick what was recalled. Graded on the server from the ticks. */
function Ticks({ c, onDone }: { c: Card; onDone: (ticks: string[]) => void }) {
  const held: HeldView[] = c.entry?.held ? JSON.parse(c.entry.held) : [];
  const [ticks, setTicks] = useState<Set<string>>(new Set());
  return (
    <div className="lit-held">
      <p className="lit-hint">Tick what you recalled. Anything here counts, whichever you had.</p>
      <ul className="lit-list lit-ticks">
        {held.map((h) => (
          <li key={h.ref}>
            <label className="lit-tick-row lit-held-row">
              <input type="checkbox" checked={ticks.has(h.ref)} onChange={() => { const s = new Set(ticks); if (s.has(h.ref)) s.delete(h.ref); else s.add(h.ref); setTicks(s); }} />
              <span className="lit-held-body">
                <span className="lit-held-k">{HELD_KIND[h.kind] ?? h.kind} · <span dir="auto">{h.label}</span></span>
                {h.arabic && <span className="lit-held-ar" lang="ar" dir="rtl">{h.arabic}</span>}
                {h.note && <span className="lit-held-note" dir="auto">{h.note}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="lit-row"><button type="button" className="lit-primary" onClick={() => onDone([...ticks])}>Done, {ticks.size} of {held.length}</button></div>
    </div>
  );
}

export default function LitReviewSession({ workspaceId, topic }: { workspaceId: string; topic?: string }) {
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [minutes, setMinutes] = useState(10);
  const [waiting, setWaiting] = useState(0);
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [hinted, setHinted] = useState(false);
  const [typed, setTyped] = useState("");
  const [done, setDone] = useState({ n: 0, right: 0 });
  const [timeUp, setTimeUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(Date.now());
  const missed = useRef(new Set<string>());

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/literacy/review${topic ? `?topic=${encodeURIComponent(topic)}` : ""}`);
      const d = await res.json() as { cards?: Card[]; minutes?: number; waiting?: number; error?: string };
      if (!res.ok) { setError(d.error ?? "The review didn’t load."); return; }
      setQueue(d.cards ?? []); setMinutes(d.minutes ?? 10); setWaiting(d.waiting ?? 0);
      setI(0); setTimeUp(false); started.current = Date.now();
    } catch { setError("You seem to be offline."); }
  }, [workspaceId, topic]);
  useEffect(() => { void load(); }, [load]);

  const card = queue?.[i] ?? null;
  const p = card ? prompt(card) : null;
  const marks = useMemo(() => (card && revealed && typed.trim() ? markWords(card.text.arabic, typed) : null), [card, revealed, typed]);

  function send(c: Card, rating: Rating, hint: boolean) {
    const body = JSON.stringify({ cardId: c.cardId, rating, hinted: hint, key: newKey() });
    const go = (n: number): void => {
      fetch(`/api/workspaces/${workspaceId}/literacy/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body })
        .then((r) => { if (!r.ok && r.status >= 500 && n < 3) setTimeout(() => go(n + 1), 1500 * (n + 1)); })
        .catch(() => { if (n < 3) setTimeout(() => go(n + 1), 1500 * (n + 1)); });
    };
    go(0);
  }

  /* A ticked prompt: the server grades it from the ticks and credits each ticked item. */
  const tickDone = useCallback((ticks: string[]) => {
    if (!card) return;
    const body = JSON.stringify({ cardId: card.cardId, ticks, key: newKey() });
    fetch(`/api/workspaces/${workspaceId}/literacy/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch(() => {});
    setDone((d) => ({ n: d.n + 1, right: ticks.length ? d.right + 1 : d.right }));
    setRevealed(false); setHinted(false); setTyped("");
    if (Date.now() - started.current >= minutes * 60_000) setTimeUp(true);
    setI(i + 1);
  }, [card, workspaceId, i, minutes]);

  /* Rediscovery: yes puts it in review at Familiar; not yet leaves it for a month. */
  const rediscovered = useCallback((known: boolean) => {
    if (!card) return;
    const body = JSON.stringify({ rediscover: card.text.ref, known, key: newKey() });
    fetch(`/api/workspaces/${workspaceId}/literacy/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch(() => {});
    setDone((d) => ({ n: d.n + 1, right: known ? d.right + 1 : d.right }));
    setRevealed(false);
    setI(i + 1);
  }, [card, workspaceId, i]);

  const grade = useCallback((rating: Rating) => {
    if (!card || !queue) return;
    const first = !missed.current.has(card.cardId);
    send(card, rating, hinted);
    setDone((d) => ({ n: first ? d.n + 1 : d.n, right: first && rating !== "again" ? d.right + 1 : d.right }));
    let next = queue;
    // A miss comes back a few cards later, once, so it is seen right before the end.
    if (rating === "again" && first) {
      missed.current.add(card.cardId);
      next = [...queue];
      next.splice(Math.min(next.length, i + 4), 0, { ...card });
      setQueue(next);
    }
    setRevealed(false); setHinted(false); setTyped("");
    if (Date.now() - started.current >= minutes * 60_000) setTimeUp(true);
    setI(i + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, queue, i, hinted, minutes]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!card || timeUp || typingInField(e.target)) return;
      if (card.kind === "rediscover") return;
      if (!revealed && (e.key === " " || e.key === "Enter")) { e.preventDefault(); setRevealed(true); return; }
      const n = Number(e.key);
      if (revealed && !TICKED.has(card.kind) && n >= 1 && n <= 4) { e.preventDefault(); grade((["again", "hard", "good", "easy"] as Rating[])[n - 1]); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, revealed, timeUp, grade]);

  if (error) return <div className="lit-review"><h1 className="lit-h1">Review.</h1><p className="lit-error" role="alert">{error}</p></div>;
  if (!queue) return <div className="lit-review"><h1 className="lit-h1">Review.</h1><p className="lit-lede">Getting today’s cards…</p></div>;

  if (queue.length === 0) {
    return (
      <div className="lit-review">
        <h1 className="lit-h1">Review.</h1>
        <p className="lit-lede">Nothing due.</p>
        <p className="lit-empty">
          Choose what you want to learn in a collection, and it comes back here a few minutes a day.
        </p>
        <div className="lit-row">
          <Link className="lit-more" href={`${litHref(workspaceId, "study")}/nawawi`}>an-Nawawī’s Forty ›</Link>
          <Link className="lit-more" href={`${litHref(workspaceId, "study")}/adhkar`}>Morning and evening adhkār ›</Link>
        </div>
      </div>
    );
  }

  if (!card || timeUp) {
    const left = Math.max(0, waiting - done.n);
    return (
      <div className="lit-review">
        <h1 className="lit-h1">{card ? "That’s your time." : "Done for today."}</h1>
        <p className="lit-lede">
          {done.n} reviewed, {done.right} right first time.
          {left > 0 ? ` ${left} more ${left === 1 ? "is" : "are"} waiting; they keep their place for tomorrow.` : ""}
        </p>
        <div className="lit-row">
          <Link className="lit-primary lit-primary--link" href={litHref(workspaceId, "today")}>Back to Today</Link>
          {left > 0 && <button type="button" className="lit-more" onClick={() => void load()}>Keep going ›</button>}
        </div>
      </div>
    );
  }

  const t = card.text;
  const elapsed = Math.min(1, (Date.now() - started.current) / (minutes * 60_000));

  return (
    <div className="lit-review lit-session">
      <div className="lit-session-top">
        <p className="lit-k">{TICKED.has(card.kind) ? t.source : `${card.isNew ? "New" : KICKER[t.subject]} · ${t.source}`}</p>
        <div className="lit-bar lit-bar--thin" aria-hidden><i style={{ transform: `scaleX(${elapsed})` }} /></div>
      </div>

      <h1 className="lit-ask">{p!.ask}</h1>
      {card.kind === "surah_explain" && !revealed && <TwoMinutes key={card.cardId} />}
      {p!.show === "arabic" && <p className="lit-ar" lang="ar" dir="rtl">{t.arabic}</p>}
      {p!.show === "opening" && <p className="lit-ar" lang="ar" dir="rtl">{opening(t.arabic, 6)}</p>}
      {p!.show === "meaning" && <p className="lit-en-prompt">{t.english}</p>}

      {!revealed && WORDING.has(card.kind) && (
        <div className="lit-check">
          <textarea
            className="lit-input lit-type" dir="rtl" lang="ar" rows={3} value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type it to check word by word (optional)"
            aria-label="Type what you recited"
          />
          {!hinted && (
            <button type="button" className="lit-link-btn" onClick={() => setHinted(true)}>Show the opening</button>
          )}
          {hinted && <p className="lit-ar lit-hint-ar" lang="ar" dir="rtl">{opening(t.arabic, card.kind === "complete" ? 12 : 6)}</p>}
        </div>
      )}

      {card.kind === "rediscover" ? (
        <div className="lit-rediscover">
          {t.english == null && card.text.link && <p className="lit-src">{t.source} · <a href={card.text.link} target="_blank" rel="noopener noreferrer">Read in English on sunnah.com</a></p>}
          <div className="lit-row">
            <button type="button" className="lit-primary" onClick={() => rediscovered(true)}>I know it</button>
            <button type="button" className="lit-soft" onClick={() => rediscovered(false)}>Not yet</button>
          </div>
          <p className="lit-hint">I know it adds it to your review to keep it; not yet brings it back in a month.</p>
        </div>
      ) : !revealed ? (
        <div className="lit-row">
          <button type="button" className="lit-primary" onClick={() => setRevealed(true)} autoFocus>Show answer</button>
        </div>
      ) : (
        <div className="lit-answer">
          {card.entry ? <NotesAnswer c={card} /> : (<>
          {(card.kind !== "recognise" && card.kind !== "meaning") || p!.show !== "arabic" ? (
            <p className="lit-ar" lang="ar" dir="rtl">
              {marks ? marks.words.map((w, k) => <span key={k} data-miss={w.ok ? undefined : "true"}>{w.word} </span>) : t.arabic}
            </p>
          ) : null}
          {marks && <p className="lit-hint">{marks.found} of {marks.total} words. Missed words are marked.</p>}
          {card.meaning && (
            <div className="lit-mine"><p className="lit-k">Your meaning</p><p>{card.meaning}</p></div>
          )}
          {t.english && (card.kind !== "recall") && (
            <details className="lit-tr" open={!card.meaning}>
              <summary>Translation</summary>
              <p>{t.english}</p>
            </details>
          )}
          <p className="lit-src">
            {t.title}{t.link && <> · <a href={t.link} target="_blank" rel="noopener noreferrer">Read on sunnah.com <ExternalLink size={11} aria-hidden /></a></>}
          </p>
          </>)}
          {hinted && <p className="lit-hint">You used the opening, so this is scheduled as Hard and doesn’t count as recited from memory.</p>}
          {TICKED.has(card.kind) ? <Ticks key={card.cardId} c={card} onDone={tickDone} /> : <GradeBar box={card.box} onGrade={grade} />}
        </div>
      )}
    </div>
  );
}
