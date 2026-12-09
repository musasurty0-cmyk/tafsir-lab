"use client";

/**
 * Reviewing flashcards, the way Anki does it: the front, then Show answer
 * (space), then Again, Hard, Good or Easy (1 to 4), each with when the card
 * would come back. A card can be flagged (incorrect, confusing, duplicate,
 * needs editing, outside the specification) or suspended without leaving.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { sanitizeCard } from "@/lib/alevel/cards";
import { key } from "./words";

type Card = { id: string; deckId: string; front: string; back: string; tags: string[]; flag: string | null; state: number; objective: { id: string; code: string; name: string } | null; intervals: Record<string, string> };

const GRADES = [{ v: 1, label: "Again" }, { v: 2, label: "Hard" }, { v: 3, label: "Good" }, { v: 4, label: "Easy" }] as const;
const FLAGS = [
  { v: "incorrect", label: "Incorrect" }, { v: "confusing", label: "Confusing" }, { v: "duplicate", label: "Duplicate" },
  { v: "edit", label: "Needs editing" }, { v: "outside", label: "Outside the specification" },
];

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
};

export default function ALReview({ workspaceId, deck = null, onDone }: { workspaceId: string; deck?: string | null; onDone?: (reviewed: number) => void }) {
  const base = `/api/workspaces/${workspaceId}/alevel`;
  const [cards, setCards] = useState<Card[] | null>(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const finished = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch(`${base}/cards/queue${deck ? `?deck=${deck}` : ""}`);
    const j = await res.json();
    setCards(res.ok ? j.cards : []); setI(0); setShown(false);
  }, [base, deck]);
  useEffect(() => { void load(); }, [load]);

  const card = cards?.[i] ?? null;
  useEffect(() => {
    if (cards && !card && !finished.current) { finished.current = true; onDone?.(done); }
  }, [cards, card, done, onDone]);

  async function grade(rating: number) {
    if (!card || busy) return;
    setBusy(true);
    await fetch(`${base}/cards/${card.id}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating, idem: key() }) });
    setDone((n) => n + 1); setBusy(false); setShown(false); setNote(null);
    if (i + 1 < (cards?.length ?? 0)) setI(i + 1);
    else await load(); // learning cards answered Again may already be due again
  }

  async function patch(body: object, label: string) {
    if (!card) return;
    await fetch(`${base}/cards/${card.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setNote(label);
    if ("suspended" in body) { setShown(false); if (i + 1 < (cards?.length ?? 0)) setI(i + 1); else await load(); }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!shown && (e.key === " " || e.key === "Enter")) { e.preventDefault(); setShown(true); return; }
      if (shown && ["1", "2", "3", "4"].includes(e.key)) { e.preventDefault(); void grade(Number(e.key)); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!cards) return <p className="ax-meta">Loading cards…</p>;
  if (!card) {
    return (
      <div className="ax-rv-done">
        <p className="ax-card-t">{done ? `${done} reviewed. Nothing else is due.` : "Nothing is due right now."}</p>
        <p className="ax-card-m">Cards come back when they&apos;re due, so they stay remembered without reviewing everything.</p>
      </div>
    );
  }
  const left = cards.length - i;
  return (
    <div className="ax-rv">
      <p className="ax-rv-k">
        {card.state === 0 ? "New" : card.state === 2 ? "Review" : "Learning"} · {left}{cards.length >= 60 ? "+" : ""} left{card.objective ? ` · ${card.objective.code}` : ""}
        {card.flag ? ` · flagged ${FLAGS.find((f) => f.v === card.flag)?.label.toLowerCase()}` : ""}
      </p>
      <div className="ax-rv-card">
        <div className="ax-rv-face" dangerouslySetInnerHTML={{ __html: sanitizeCard(card.front) }} />
        {shown && <><hr className="ax-rv-rule" /><div className="ax-rv-face" dangerouslySetInnerHTML={{ __html: sanitizeCard(card.back) }} /></>}
      </div>
      <div className="ax-rv-acts">
        {!shown ? (
          <button type="button" className="ax-btn ax-btn--ink ax-rv-show" onClick={() => setShown(true)}>Show answer</button>
        ) : (
          <div className="ax-rv-grades" role="group" aria-label="How well did you remember it?">
            {GRADES.map((g) => (
              <button key={g.v} type="button" className="ax-choice ax-grade" data-g={g.v} disabled={busy} onClick={() => void grade(g.v)}>
                <span>{g.label}</span><small>{card.intervals[g.v]}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="ax-rv-tools">
        <select className="ax-select" aria-label="Flag this card" value="" onChange={(e) => { const v = e.target.value; if (v) void patch({ flag: v === "clear" ? null : v }, v === "clear" ? "Flag cleared." : "Flagged."); }}>
          <option value="">Flag…</option>
          {FLAGS.map((f) => <option key={f.v} value={f.v}>{f.label}</option>)}
          {card.flag && <option value="clear">Clear the flag</option>}
        </select>
        <button type="button" className="ax-quiet" onClick={() => void patch({ suspended: true }, "Suspended.")}>Suspend</button>
        <span className="ax-meta">{note ?? (shown ? "1 Again · 2 Hard · 3 Good · 4 Easy" : "Space to show")}</span>
      </div>
    </div>
  );
}
