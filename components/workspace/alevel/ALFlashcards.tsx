"use client";

/**
 * Flashcards: what is due, every deck, a card of your own, and an Anki
 * import. Reviewing is ALReview; due cards also open every study session.
 * Remembering a card never counts as mastering an objective.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import ALReview from "./ALReview";
import ALAnkiImport from "./ALAnkiImport";

type Deck = { id: string; name: string; source: string; subject: string | null; total: number; due: number; fresh: number; suspended: number; flagged: number };
type Browse = { deck: { id: string; name: string; source: string }; cards: { id: string; front: string; back: string; flag: string | null; suspended: boolean; state: number; due: string; reps: number; lapses: number }[]; total: number };

export default function ALFlashcards({ workspaceId }: { workspaceId: string }) {
  const base = `/api/workspaces/${workspaceId}/alevel`;
  const params = useSearchParams();
  const router = useRouter();
  const reviewing = params.get("review") === "1";
  const reviewDeck = params.get("deck");
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [due, setDue] = useState({ due: 0, fresh: 0 });
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`${base}/decks`);
    if (!res.ok) return;
    const j = await res.json();
    setDecks(j.decks); setDue(j.due);
  }, [base]);
  useEffect(() => { void load(); }, [load]);

  if (reviewing) {
    return (
      <div className="ax-page ax-narrow">
        <div className="ax-row" style={{ justifyContent: "space-between" }}>
          <h1 className="ax-h1">Review</h1>
          <button type="button" className="ax-quiet" onClick={() => { router.push("?"); void load(); }}>Done</button>
        </div>
        <div style={{ marginTop: 18 }}><ALReview workspaceId={workspaceId} deck={reviewDeck} /></div>
      </div>
    );
  }

  /* Decks grouped by their top-level name, as Anki shows them. */
  const groups = new Map<string, Deck[]>();
  for (const d of decks ?? []) {
    const top = d.name.split("::")[0];
    groups.set(top, [...(groups.get(top) ?? []), d]);
  }
  const total = due.due + due.fresh;

  return (
    <div className="ax-page">
      <h1 className="ax-h1">Flashcards</h1>
      <p className="ax-sub">Cards come back just before you&apos;d forget them (FSRS). Remembering a card keeps a fact fresh; it doesn&apos;t count as mastering an objective.</p>

      <section className="ax-next" data-subject="maths" style={{ gridTemplateColumns: "1fr" }}>
        <div>
          <p className="ax-next-t">{total ? `${due.due} due, ${due.fresh} new today` : "Nothing due"}</p>
          <p className="ax-next-why">{total ? "Due cards also start each study session." : decks?.length ? "Everything is up to date." : "Add a card, or import an Anki deck, to begin."}</p>
          {total > 0 && <div className="ax-row"><button type="button" className="ax-btn ax-btn--ink" onClick={() => router.push("?review=1")}>Review now</button></div>}
        </div>
      </section>

      <section className="ax-section">
        <div className="ax-section-head"><h2 className="ax-h2">Decks</h2><span className="ax-meta">{decks?.reduce((n, d) => n + d.total, 0) ?? 0} cards</span></div>
        {!decks ? <p className="ax-meta">Loading…</p> : decks.length === 0 ? <p className="ax-empty">No decks yet.</p> : (
          [...groups].map(([top, list]) => (
            <div key={top} className="ax-group" style={{ marginTop: 14 }}>
              {list.length > 1 && <p className="ax-group-h">{top}</p>}
              <ul>
                {list.map((d) => (
                  <li key={d.id}>
                    <button type="button" className="ax-unit-h ax-deck-h" aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)}>
                      <ChevronRight size={14} aria-hidden />
                      <span className="ax-unit-t">{list.length > 1 ? d.name.split("::").slice(1).join(" › ") || d.name : d.name}</span>
                      <span className="ax-unit-n">{d.due ? `${d.due} due` : ""}{d.due && d.fresh ? " · " : ""}{d.fresh ? `${d.fresh} new` : ""}</span>
                      <span className="ax-unit-n">{d.total}</span>
                    </button>
                    {open === d.id && <DeckView workspaceId={workspaceId} deck={d} onChange={load} onReview={() => router.push(`?review=1&deck=${d.id}`)} />}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      <NewCard workspaceId={workspaceId} decks={decks ?? []} onAdded={load} />
      <ALAnkiImport workspaceId={workspaceId} onImported={load} />
    </div>
  );
}

function DeckView({ workspaceId, deck, onChange, onReview }: { workspaceId: string; deck: Deck; onChange: () => void; onReview: () => void }) {
  const base = `/api/workspaces/${workspaceId}/alevel`;
  const [v, setV] = useState<Browse | null>(null);
  const [q, setQ] = useState("");
  const load = useCallback(async () => {
    const res = await fetch(`${base}/decks/${deck.id}?q=${encodeURIComponent(q)}`);
    if (res.ok) setV(await res.json());
  }, [base, deck.id, q]);
  useEffect(() => { const t = setTimeout(() => void load(), 200); return () => clearTimeout(t); }, [load]);

  async function patch(id: string, body: object) {
    await fetch(`${base}/cards/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    await load(); onChange();
  }
  async function remove(id: string, front: string) {
    if (!window.confirm(`Delete this card for good? "${front.slice(0, 80)}"\n\nThis can't be undone. Suspending keeps it out of reviews without deleting it.`)) return;
    await fetch(`${base}/cards/${id}`, { method: "DELETE" });
    await load(); onChange();
  }

  return (
    <div className="ax-unit-b">
      <div className="ax-unit-acts">
        {(deck.due + deck.fresh) > 0 && <button type="button" className="ax-quiet ax-quiet--c" onClick={onReview}>Review this deck</button>}
        <span className="ax-spacer" />
        <input className="ax-input" style={{ maxWidth: 240, height: 32 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cards" aria-label="Search cards" />
      </div>
      {!v ? <p className="ax-meta">Loading…</p> : (
        <ul className="ax-cards">
          {v.cards.map((c) => (
            <li key={c.id} className="ax-cardrow" data-off={c.suspended || undefined}>
              <div className="ax-li-main">
                <p className="ax-li-t">{c.front || "(image)"}</p>
                <p className="ax-li-m">{c.back}</p>
                <p className="ax-li-m">
                  {c.state === 0 ? "New" : `Due ${new Date(c.due).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${c.reps} reviews${c.lapses ? `, ${c.lapses} lapses` : ""}`}
                  {c.flag ? ` · flagged: ${c.flag === "edit" ? "needs editing" : c.flag}` : ""}{c.suspended ? " · suspended" : ""}
                </p>
              </div>
              <div className="ax-row" style={{ gap: 2 }}>
                {c.flag && <button type="button" className="ax-quiet" onClick={() => void patch(c.id, { flag: null })}>Clear flag</button>}
                <button type="button" className="ax-quiet" onClick={() => void patch(c.id, { suspended: !c.suspended })}>{c.suspended ? "Unsuspend" : "Suspend"}</button>
                <button type="button" className="ax-quiet" onClick={() => void remove(c.id, c.front)}>Delete</button>
              </div>
            </li>
          ))}
          {v.total > v.cards.length && <li className="ax-meta" style={{ padding: 8 }}>Showing {v.cards.length} of {v.total}. Search to find the rest.</li>}
        </ul>
      )}
    </div>
  );
}

function NewCard({ workspaceId, decks, onAdded }: { workspaceId: string; decks: Deck[]; onAdded: () => void }) {
  const params = useSearchParams();
  const [front, setFront] = useState(params.get("front") ?? "");
  const [back, setBack] = useState("");
  const [deck, setDeck] = useState(params.get("deck") ?? "");
  const objectiveId = params.get("objective");
  const origin = params.get("origin");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/alevel/cards`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ front, back, deck: deck || undefined, objectiveId: objectiveId || undefined, origin: origin || undefined }),
    });
    const j = await res.json();
    setBusy(false);
    if (!res.ok) { setMsg({ ok: false, text: j.error ?? "That didn't save." }); return; }
    setMsg({ ok: true, text: `Added to ${j.deck}.` }); setFront(""); setBack(""); onAdded();
  }
  return (
    <section className="ax-section" id="new">
      <div className="ax-section-head"><h2 className="ax-h2">New card</h2></div>
      {origin && <p className="ax-note" style={{ marginTop: 0 }}>From a question you lost marks on. Write the answer from the mark scheme on the back.</p>}
      <form className="ax-form" onSubmit={(e) => void add(e)}>
        <textarea className="ax-input ax-area ax-wide" value={front} onChange={(e) => setFront(e.target.value)} placeholder="Front: a question, a term, a reagent…" aria-label="Front" rows={2} />
        <textarea className="ax-input ax-area ax-wide" value={back} onChange={(e) => setBack(e.target.value)} placeholder="Back: the answer" aria-label="Back" rows={3} />
        <input className="ax-input" list="ax-decks" value={deck} onChange={(e) => setDeck(e.target.value)} placeholder="Deck (or by subject)" aria-label="Deck" />
        <datalist id="ax-decks">{decks.map((d) => <option key={d.id} value={d.name} />)}</datalist>
        <div><button type="submit" className="ax-btn ax-btn--ink" disabled={busy || !front.trim() || !back.trim()}>Add card</button></div>
      </form>
      {msg && <p className={msg.ok ? "ax-note" : "ax-error"} role={msg.ok ? undefined : "alert"}>{msg.text}</p>}
    </section>
  );
}
