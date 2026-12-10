"use client";

/**
 * Flashcards: what is due, every deck, a card of your own, and an Anki
 * import. Reviewing is ALReview; due cards also open every study session.
 * Remembering a card never counts as mastering an objective.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Lock } from "lucide-react";
import ALReview from "./ALReview";
import ALAnkiImport from "./ALAnkiImport";

type Open = "you" | "taught" | "current" | "started" | "unplaced" | null;
type Deck = {
  id: string; name: string; label: string; source: string; subject: string | null;
  unit: { id: string; code: string; title: string; module: string | null; section: string | null; school: string } | null;
  point: string | null; open: Open; manual: "open" | "closed" | null;
  total: number; due: number; fresh: number; learning: number; young: number; mature: number; suspended: number; flagged: number;
};
type Browse = { deck: { id: string; name: string; source: string }; cards: { id: string; front: string; back: string; flag: string | null; suspended: boolean; state: number; due: string; reps: number; lapses: number }[]; total: number };

const SUBJECTS = [{ id: "biology", label: "Biology" }, { id: "chemistry", label: "Chemistry" }, { id: "maths", label: "Maths" }, { id: "other", label: "Other" }];
const WHY: Record<string, string> = { you: "Switched on by you", taught: "Taught at school", current: "Being taught now", started: "Started in the app", unplaced: "Not matched to the spec" };

/** A deck's own name, without the spec number its topic already shows. */
function shortName(d: Deck) {
  const s = d.label.replace(/^\s*\d+(\.\d+)*\s*[-–:]?\s*/, "").trim();
  if (!s || (d.unit && s.toLowerCase() === d.unit.title.toLowerCase())) return "Whole topic";
  return s;
}

export default function ALFlashcards({ workspaceId }: { workspaceId: string }) {
  const base = `/api/workspaces/${workspaceId}/alevel`;
  const params = useSearchParams();
  const router = useRouter();
  const reviewing = params.get("review") === "1";
  const reviewDeck = params.get("deck");
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [due, setDue] = useState({ due: 0, fresh: 0, waiting: 0 });
  const [open, setOpen] = useState<string | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`${base}/decks`);
    if (!res.ok) return;
    const j = await res.json();
    setDecks(j.decks); setDue(j.due);
  }, [base]);
  useEffect(() => { void load(); }, [load]);

  async function setUnit(unit: string, value: boolean | null) {
    setBusy(unit);
    await fetch(`${base}/cards/open`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ unit, open: value }) });
    await load(); setBusy(null);
  }

  /* Subject → topic → decks, already in specification order from the server. */
  const bySubject = useMemo(() => {
    const m = new Map<string, { unit: Deck["unit"]; key: string; decks: Deck[] }[]>();
    for (const d of decks ?? []) {
      const s = d.subject && d.unit ? d.subject : "other";
      const list = m.get(s) ?? [];
      const key = d.unit?.id ?? `none:${d.subject ?? ""}`;
      const g = list.find((x) => x.key === key);
      if (g) g.decks.push(d); else list.push({ unit: d.unit, key, decks: [d] });
      m.set(s, list);
    }
    return m;
  }, [decks]);
  const tabs = SUBJECTS.filter((s) => bySubject.has(s.id));
  const current = subject && bySubject.has(subject) ? subject : tabs[0]?.id ?? null;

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

  const total = due.due + due.fresh;
  const groups = current ? bySubject.get(current) ?? [] : [];

  return (
    <div className="ax-page ax-fc">
      <h1 className="ax-h1">Flashcards</h1>
      <p className="ax-sub">Cards come back just before you&apos;d forget them. New cards start in specification order, and only from topics you&apos;ve learnt.</p>

      <section className="ax-fc-today">
        <div>
          <p className="ax-fc-big">{total ? <>{due.due ? <><b>{due.due}</b> due</> : null}{due.due && due.fresh ? " · " : ""}{due.fresh ? <><b>{due.fresh}</b> new today</> : null}</> : "Nothing due"}</p>
          <p className="ax-fc-sub">{due.waiting ? `${due.waiting.toLocaleString()} new cards are waiting for topics you haven't learnt yet. They start as each topic is taught.` : total ? "Due cards also start each study session." : "Everything is up to date."}</p>
        </div>
        {total > 0 && <button type="button" className="ax-btn ax-btn--ink" onClick={() => router.push("?review=1")}>Review now</button>}
      </section>

      {!decks ? <p className="ax-meta" style={{ marginTop: 24 }}>Loading…</p> : decks.length === 0 ? <p className="ax-empty" style={{ marginTop: 24 }}>No decks yet. Add a card or import an Anki deck below.</p> : (
        <>
          <div className="ax-tabs ax-fc-tabs" role="tablist" aria-label="Subject">
            {tabs.map((t) => {
              const n = (bySubject.get(t.id) ?? []).reduce((k, g) => k + g.decks.reduce((x, d) => x + d.total, 0), 0);
              return <button key={t.id} type="button" role="tab" aria-selected={current === t.id} className="ax-tab" data-subject={t.id} onClick={() => { setSubject(t.id); setOpen(null); }}><span className="ax-dot" aria-hidden /> {t.label} <small className="ax-tab-n">{n.toLocaleString()}</small></button>;
            })}
          </div>
          <div className="ax-fc-list" data-subject={current ?? undefined}>
            {groups.map((g, gi) => {
              const u = g.unit, d0 = g.decks[0];
              const header = current === "chemistry" && u?.module ? u.module : null;
              const showHeader = header && (gi === 0 || groups[gi - 1].unit?.module !== header);
              const cards = g.decks.reduce((n, d) => n + d.total, 0), dueN = g.decks.reduce((n, d) => n + d.due, 0), fresh = g.decks.reduce((n, d) => n + d.fresh, 0);
              const isOpen = !!d0.open;
              return (
                <div key={g.key}>
                  {showHeader && <p className="ax-fc-mod">{header}</p>}
                  <section className="ax-fc-topic" data-locked={!isOpen || undefined}>
                    <header className="ax-fc-topic-h">
                      {u ? <span className="ax-fc-code">{u.code.replace(/^Topic /, "T")}</span> : null}
                      <div className="ax-fc-topic-t">
                        <p>{u ? u.title : "Not matched to the specification"}</p>
                        <small>
                          {isOpen ? WHY[d0.open!] : d0.manual === "closed" ? "Held back by you" : u?.school === "missed" ? "Missed at school: learn it, then switch it on" : "Not learnt yet"}
                          {" · "}{cards} cards{dueN ? ` · ${dueN} due` : ""}{!isOpen && fresh ? ` · ${fresh} waiting` : ""}
                        </small>
                      </div>
                      {u && (
                        d0.manual
                          ? <button type="button" className="ax-quiet" disabled={busy === u.id} onClick={() => void setUnit(u.id, null)}>Undo</button>
                          : isOpen
                            ? <button type="button" className="ax-quiet" disabled={busy === u.id} onClick={() => void setUnit(u.id, false)}>Hold back</button>
                            : <button type="button" className="ax-btn ax-fc-learnt" disabled={busy === u.id} onClick={() => void setUnit(u.id, true)}>I&apos;ve learnt this</button>
                      )}
                    </header>
                    <ul className="ax-fc-decks">
                      {g.decks.map((d) => {
                        const live = d.total - d.suspended, w = (x: number) => `${live ? (x / live) * 100 : 0}%`;
                        return (
                          <li key={d.id}>
                            <button type="button" className="ax-fc-deck" aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)}>
                              <ChevronRight size={14} aria-hidden />
                              {d.point && <span className="ax-fc-point">{d.point.replace(/^\d+\.\d+\.\d+/, "").replace(/[()]/g, "") || d.point}</span>}
                              <span className="ax-fc-name">{shortName(d)}</span>
                              <span className="ax-fc-bar" aria-label={`${d.mature} mature, ${d.young} young, ${d.learning} learning, ${d.fresh} new`}>
                                <i data-k="mature" style={{ width: w(d.mature) }} /><i data-k="young" style={{ width: w(d.young) }} /><i data-k="learning" style={{ width: w(d.learning) }} />
                              </span>
                              <span className="ax-fc-n">{d.due ? <b>{d.due} due</b> : !isOpen && d.fresh ? <><Lock size={11} aria-hidden /> {d.fresh}</> : d.fresh ? `${d.fresh} new` : ""}</span>
                              <span className="ax-fc-total">{d.total}</span>
                            </button>
                            {open === d.id && <DeckView workspaceId={workspaceId} deck={d} onChange={load} onReview={() => router.push(`?review=1&deck=${d.id}`)} />}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                </div>
              );
            })}
          </div>
          <p className="ax-note">The bar shows each deck&apos;s cards: well known, getting there, and still learning. A topic&apos;s new cards start automatically once it&apos;s taught at school (Settings) or you&apos;ve studied it here.</p>
        </>
      )}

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
        {(deck.due + (deck.open ? deck.fresh : 0)) > 0 && <button type="button" className="ax-quiet ax-quiet--c" onClick={onReview}>Review this deck</button>}
        <span className="ax-spacer" />
        <input className="ax-input" style={{ maxWidth: 240, height: 32 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cards" aria-label="Search cards" />
      </div>
      {!v ? <p className="ax-meta">Loading…</p> : (
        <ul className="ax-cards">
          {v.cards.map((c) => (
            <li key={c.id} className="ax-cardrow" data-off={c.suspended || undefined}>
              <div className="ax-cardrow-qa">
                <p className="ax-cardrow-f">{c.front || "(image)"}</p>
                <p className="ax-cardrow-b">{c.back}</p>
              </div>
              <span className="ax-cardrow-s" data-s={c.suspended ? "off" : c.state === 0 ? "new" : c.state === 2 ? "review" : "learning"}>
                {c.suspended ? "Suspended" : c.state === 0 ? "New" : `Due ${new Date(c.due).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}{c.flag ? " · flagged" : ""}
              </span>
              <div className="ax-cardrow-acts">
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
