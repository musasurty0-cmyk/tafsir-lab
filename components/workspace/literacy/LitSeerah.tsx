"use client";

/**
 * The Seerah timeline: the milestones in order, each one opened and filled
 * from the reader's own reading, with events of their own added between
 * them in a line, and three drills that ask for it back.
 *
 *   Put in order      four events from one stretch, shuffled; tap them in order
 *   Blank timeline    a period's heading only; write what you remember, then tick
 *   Narrate a stretch "from the Year of Sorrow to the Hijrah"; tell it, then tick
 *
 * Each drill credits the "what came after" card of every event it asked
 * about, so the timeline is learnt through the same evidence as review.
 */

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, X } from "lucide-react";
import { LEVEL_LABEL } from "@/lib/literacy/levels";
import { STATUS_LABEL, type SourceStatus } from "@/lib/literacy/status";
import { sequenceDrill, shuffled, checkOrder, span, narrativeSpan, type TimelineEvent } from "@/lib/literacy/seerah";
import Saw from "./Saw";
import LitTopicPicker from "./LitTopicPicker";

interface Fields {
  title?: string; what?: string; why?: string; followed?: string; significance?: string; sources?: string;
  accounts?: { text: string; source: string }[]; ce?: number | null; ah?: number | null; approx?: boolean;
}
export interface EventView {
  ref: string; period: string; title: string; own: boolean; year: string;
  ce: number | null; ah: number | null; approx: boolean;
  fields: Fields; status: SourceStatus | null; written: boolean;
  people: { id: string; name: string }[]; level: string | null; testedFields: string[];
}
interface Period { id: string; title: string; group: string }
interface Person { id: string; name: string }

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const NOTE_FIELDS: { k: "what" | "why" | "followed" | "significance"; label: string }[] = [
  { k: "what", label: "What happened" },
  { k: "why", label: "Why it happened" },
  { k: "followed", label: "What followed" },
  { k: "significance", label: "Why it matters" },
];

type Drill =
  | { kind: "order"; items: TimelineEvent[]; shown: TimelineEvent[]; picked: string[]; checked: boolean }
  | { kind: "blank"; period: string; events: TimelineEvent[]; revealed: boolean; ticks: Set<string> }
  | { kind: "narrate"; from: TimelineEvent; to: TimelineEvent; events: TimelineEvent[]; revealed: boolean; ticks: Set<string> };

export default function LitSeerah({ workspaceId, periods, events: initial, people: initialPeople }: {
  workspaceId: string; periods: Period[]; events: EventView[]; people: Person[];
}) {
  const router = useRouter();
  const [events, setEvents] = useState(initial);
  const [people, setPeople] = useState(initialPeople);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [drill, setDrill] = useState<Drill | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const written = events.filter((e) => e.written).length;
  const milestones = events.filter((e) => !e.own).length;
  const timeline = useMemo(() => events.map((e) => ({ ref: e.ref, period: e.period, title: e.title, own: e.own })), [events]);

  async function reload() {
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/seerah`);
    if (res.ok) { const d = await res.json() as { events: EventView[]; people: Person[] }; setEvents(d.events); setPeople(d.people); }
    router.refresh();
  }

  async function save(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/seerah`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({})) as { ref?: string; error?: string };
    if (!res.ok) { setError(d.error ?? "That wasn’t saved."); return null; }
    await reload();
    return d.ref ?? null;
  }

  async function addAfter(e: EventView) {
    const title = newTitle.trim();
    if (!title) return;
    const ref = await save({ ref: "new", title, period: e.period, after: e.ref });
    if (ref) { setNewTitle(""); setAdding(null); setOpen(ref); }
  }

  // ── Drills ──────────────────────────────────────────────────────────
  function startOrder() {
    const items = sequenceDrill(timeline, 4, Date.now() % 100000);
    setDrill({ kind: "order", items, shown: shuffled(items, Date.now() % 997), picked: [], checked: false });
  }
  function startBlank(periodId?: string) {
    const p = periodId ?? (events.find((e) => e.written)?.period ?? periods[0].id);
    setDrill({ kind: "blank", period: p, events: timeline.filter((e) => e.period === p), revealed: false, ticks: new Set() });
  }
  function startNarrate() {
    const life = timeline.filter((e) => periods.find((p) => p.id === e.period)?.group.startsWith("The life"));
    const s = narrativeSpan(life, Date.now() % 100000);
    if (!s) return;
    setDrill({ kind: "narrate", from: s.from, to: s.to, events: span(life, s.from.ref, s.to.ref), revealed: false, ticks: new Set() });
  }
  async function finish(results: { ref: string; ok: boolean }[], kind: Drill["kind"], label: string) {
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/seerah/drill`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, results, key: newKey(), label }),
    });
    const d = await res.json().catch(() => ({})) as { right?: number; total?: number };
    setDrill(null);
    if (res.ok) setNotice(`${d.right} of ${d.total}. Kept with your review.`);
    void reload();
  }

  if (drill) {
    return (
      <div className="lit-drill">
        <button type="button" className="lit-link-btn" onClick={() => setDrill(null)}>‹ Timeline</button>
        {drill.kind === "order" && (() => {
          const truth = drill.items.map((e) => e.ref);
          const res = drill.checked ? checkOrder(truth, drill.picked) : null;
          return (<>
            <h1 className="lit-ask">Put these in order.</h1>
            <p className="lit-lede">Tap them from earliest to latest.</p>
            <div className="lit-order">
              {drill.shown.map((e) => {
                const at = drill.picked.indexOf(e.ref);
                const right = res ? truth.indexOf(e.ref) === at : null;
                return (
                  <button key={e.ref} type="button" className="lit-order-item" data-picked={at >= 0 ? "true" : undefined}
                    data-right={right === null ? undefined : String(right)} disabled={drill.checked}
                    onClick={() => setDrill({ ...drill, picked: at >= 0 ? drill.picked.filter((r) => r !== e.ref) : [...drill.picked, e.ref] })}>
                    <span className="lit-order-n" aria-label={right === false ? `You put it ${at + 1}; it is ${truth.indexOf(e.ref) + 1}` : undefined}>
                      {right === null ? (at >= 0 ? at + 1 : "") : right ? "✓" : truth.indexOf(e.ref) + 1}
                    </span><Saw text={e.title} />
                  </button>
                );
              })}
            </div>
            {res && (
              <div className="lit-mine"><p className="lit-k">{res.allRight ? "All in order." : "The order"}</p>
                <ol className="lit-truth">{drill.items.map((e, k) => <li key={e.ref}><span className="lit-truth-n">{k + 1}</span><Saw text={e.title} /></li>)}</ol></div>
            )}
            <div className="lit-row">
              {!drill.checked
                ? <button type="button" className="lit-primary" disabled={drill.picked.length !== drill.items.length} onClick={() => setDrill({ ...drill, checked: true })}>Check</button>
                : <button type="button" className="lit-primary" onClick={() => void finish(truth.map((r) => ({ ref: r, ok: drill.picked[truth.indexOf(r)] === r })), "order", "Put in order")}>Done</button>}
            </div>
          </>);
        })()}

        {(drill.kind === "blank" || drill.kind === "narrate") && (() => {
          const label = drill.kind === "blank"
            ? periods.find((p) => p.id === drill.period)?.title ?? ""
            : `From ${drill.from.title} to ${drill.to.title}`;
          return (<>
            {drill.kind === "blank" ? (<>
              <h1 className="lit-ask"><Saw text={label} />.</h1>
              <p className="lit-lede">What happened, in order? Write or say it, then check.</p>
              <label className="lit-field lit-field--inline"><span>Period</span>
                <select className="lit-input" value={drill.period} disabled={drill.revealed} onChange={(e) => startBlank(e.target.value)}>
                  {periods.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </label>
            </>) : (<>
              <h1 className="lit-ask">Narrate it: <Saw text={drill.from.title} /> to <Saw text={drill.to.title} />.</h1>
              <p className="lit-lede">Tell it as a story, aloud or written, then check what you covered.</p>
            </>)}
            {!drill.revealed ? (<>
              <textarea className="lit-input lit-area lit-recall" rows={6} placeholder="Optional: write it here" aria-label="What you remember" />
              <div className="lit-row"><button type="button" className="lit-primary" onClick={() => setDrill({ ...drill, revealed: true })}>Show the timeline</button></div>
            </>) : (<>
              <p className="lit-hint">Tick what you had.</p>
              <ul className="lit-list lit-ticks">
                {drill.events.map((e) => (
                  <li key={e.ref}>
                    <label className="lit-tick-row">
                      <input type="checkbox" checked={drill.ticks.has(e.ref)} onChange={() => {
                        const t = new Set(drill.ticks); if (t.has(e.ref)) t.delete(e.ref); else t.add(e.ref);
                        setDrill({ ...drill, ticks: t });
                      }} />
                      <span><Saw text={e.title} /></span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="lit-row">
                <button type="button" className="lit-primary" onClick={() => void finish(drill.events.map((e) => ({ ref: e.ref, ok: drill.ticks.has(e.ref) })), drill.kind, label)}>
                  Done, {drill.ticks.size} of {drill.events.length}
                </button>
              </div>
            </>)}
          </>);
        })()}
      </div>
    );
  }

  // ── The timeline ────────────────────────────────────────────────────
  const groups = [...new Set(periods.map((p) => p.group))];
  return (
    <div className="lit-seerah">
      <h1 className="lit-h1">The Seerah.</h1>
      <p className="lit-lede">{written} of {milestones} milestones written{events.length > milestones ? ` · ${events.length - milestones} of your own` : ""}. Open one as you read, and add what your book adds.</p>
      {notice && <p className="lit-hint" role="status">{notice}</p>}

      <div className="lit-drills">
        <button type="button" className="lit-soft" onClick={startOrder}>Put in order</button>
        <button type="button" className="lit-soft" onClick={() => startBlank()}>Blank timeline</button>
        <button type="button" className="lit-soft" onClick={startNarrate}>Narrate a stretch</button>
      </div>
      {error && <p className="lit-error" role="alert">{error}</p>}

      {groups.map((g) => (
        <section key={g} className="lit-era">
          <h2 className="lit-h2"><Saw text={g} /></h2>
          {periods.filter((p) => p.group === g).map((p) => (
            <div key={p.id} className="lit-period">
              <h3 className="lit-h3">{p.title}</h3>
              <ol className="lit-events">
                {events.filter((e) => e.period === p.id).map((e) => (
                  <li key={e.ref} className="lit-event" data-own={e.own ? "true" : undefined} data-written={e.written ? "true" : undefined} data-open={open === e.ref ? "true" : undefined}>
                    <button type="button" className="lit-event-head" aria-expanded={open === e.ref} onClick={() => setOpen(open === e.ref ? null : e.ref)}>
                      <span className="lit-event-year">{e.year}</span>
                      <span className="lit-event-t"><Saw text={e.title} /></span>
                      <span className="lit-text-level" data-level={e.level ?? "none"}>{e.written && e.level && e.level !== "encountered" ? LEVEL_LABEL[e.level] : e.written ? "Written" : ""}</span>
                      <ChevronDown size={16} aria-hidden className="lit-chev" />
                    </button>
                    {open === e.ref && (
                      <EventEditor
                        key={e.ref + JSON.stringify(e.fields)}
                        e={e} people={people} workspaceId={workspaceId}
                        onSave={save} onPeople={setPeople}
                        onDelete={async () => {
                          if (!window.confirm(`Remove “${e.title}”?`)) return;
                          await fetch(`/api/workspaces/${workspaceId}/literacy/seerah?ref=${encodeURIComponent(e.ref)}`, { method: "DELETE" });
                          setOpen(null); await reload();
                        }}
                      />
                    )}
                    {adding === e.ref ? (
                      <form className="lit-add-event" onSubmit={(ev) => { ev.preventDefault(); void addAfter(e); }}>
                        <input className="lit-input" autoFocus value={newTitle} maxLength={200} onChange={(ev) => setNewTitle(ev.target.value)} placeholder="What happened next, in a few words" />
                        <button type="submit" className="lit-primary" disabled={!newTitle.trim()}>Add</button>
                        <button type="button" className="lit-icon-btn" aria-label="Cancel" onClick={() => { setAdding(null); setNewTitle(""); }}><X size={15} aria-hidden /></button>
                      </form>
                    ) : open === e.ref && (
                      <button type="button" className="lit-add-here" onClick={() => setAdding(e.ref)}><Plus size={13} aria-hidden /> Add an event after this</button>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function EventEditor({ e, people, workspaceId, onSave, onPeople, onDelete }: {
  e: EventView; people: Person[]; workspaceId: string;
  onSave: (b: Record<string, unknown>) => Promise<string | null>;
  onPeople: (p: Person[]) => void;
  onDelete: () => void;
}) {
  const [f, setF] = useState<Fields>({ ...e.fields, title: e.fields.title ?? e.title, ce: e.ce, ah: e.ah, approx: e.approx });
  const [who, setWho] = useState<Set<string>>(new Set(e.people.map((p) => p.id)));
  const [newPerson, setNewPerson] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function addPerson() {
    const name = newPerson.trim();
    if (!name) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/people`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }),
    });
    const d = await res.json().catch(() => ({})) as { id?: string };
    if (res.ok && d.id) { onPeople([...people, { id: d.id, name }]); setWho(new Set([...who, d.id])); setNewPerson(""); }
  }

  async function submit() {
    setSaving(true); setSaved(false);
    const changed = NOTE_FIELDS.map((n) => n.k).filter((k) => (f[k] ?? "").trim() !== (e.fields[k] ?? "").trim() && (e.fields[k] ?? "").trim());
    const atRisk = changed.filter((k) => e.testedFields.includes(k));
    let resetFields: string[] = [];
    if (atRisk.length && window.confirm("Does this change the answer? If it does, the cards that test it start again. Cancel keeps their progress (a spelling fix or an addition).")) resetFields = atRisk;
    const body: Record<string, unknown> = {
      ref: e.ref, what: f.what ?? "", why: f.why ?? "", followed: f.followed ?? "", significance: f.significance ?? "",
      sources: f.sources ?? "", accounts: f.accounts ?? [], people: [...who], resetFields,
      ce: f.ce ?? null, ah: f.ah ?? null, approx: !!f.approx,
    };
    if (e.own) body.title = f.title;
    const ok = await onSave(body);
    setSaving(false);
    if (ok) setSaved(true);
  }

  const accounts = f.accounts ?? [];
  return (
    <div className="lit-event-body">
      {e.status && <p className="lit-src"><span className="lit-status" data-status={e.status}>{STATUS_LABEL[e.status]}</span></p>}
      {e.own && (
        <label className="lit-field"><span>Title</span>
          <input className="lit-input" value={f.title ?? ""} maxLength={200} onChange={(ev) => setF({ ...f, title: ev.target.value })} />
        </label>
      )}
      <div className="lit-form-grid">
        {NOTE_FIELDS.map((n) => (
          <label key={n.k} className="lit-field">
            <span>{n.label}</span>
            <textarea className="lit-input lit-area" rows={n.k === "what" ? 4 : 3} value={f[n.k] ?? ""} maxLength={2000}
              onChange={(ev) => setF({ ...f, [n.k]: ev.target.value })} dir="auto" />
          </label>
        ))}
      </div>

      <div className="lit-field">
        <span>People</span>
        <div className="lit-chips">
          {people.map((p) => (
            <button key={p.id} type="button" className="lit-chip" aria-pressed={who.has(p.id)}
              onClick={() => { const s = new Set(who); if (s.has(p.id)) s.delete(p.id); else s.add(p.id); setWho(s); }}>{p.name}</button>
          ))}
          <form className="lit-chip-add" onSubmit={(ev) => { ev.preventDefault(); void addPerson(); }}>
            <input className="lit-input" value={newPerson} placeholder="Add a person" maxLength={120} onChange={(ev) => setNewPerson(ev.target.value)} aria-label="Add a person" />
          </form>
        </div>
      </div>

      <LitTopicPicker workspaceId={workspaceId} refKey={e.ref} />

      <div className="lit-form-grid">
        <label className="lit-field"><span>Year (CE)</span>
          <input className="lit-input" inputMode="numeric" value={f.ce ?? ""} onChange={(ev) => setF({ ...f, ce: ev.target.value ? Number(ev.target.value.replace(/\D/g, "")) : null })} />
        </label>
        <label className="lit-field"><span>Year (AH)</span>
          <input className="lit-input" inputMode="numeric" value={f.ah ?? ""} onChange={(ev) => setF({ ...f, ah: ev.target.value ? Number(ev.target.value.replace(/[^\d-]/g, "")) : null })} />
        </label>
        <label className="lit-check-row"><input type="checkbox" checked={!!f.approx} onChange={(ev) => setF({ ...f, approx: ev.target.checked })} /> Approximate</label>
      </div>

      <label className="lit-field"><span>Source</span>
        <input className="lit-input" value={f.sources ?? ""} maxLength={2000} placeholder="The Sealed Nectar, p. 112" onChange={(ev) => setF({ ...f, sources: ev.target.value })} />
      </label>

      <div className="lit-field">
        <span>Other accounts</span>
        {accounts.map((a, i) => (
          <div key={i} className="lit-account">
            <textarea className="lit-input lit-area" rows={2} value={a.text} placeholder="What another report says" dir="auto"
              onChange={(ev) => setF({ ...f, accounts: accounts.map((x, j) => (j === i ? { ...x, text: ev.target.value } : x)) })} />
            <input className="lit-input" value={a.source} placeholder="Its source"
              onChange={(ev) => setF({ ...f, accounts: accounts.map((x, j) => (j === i ? { ...x, source: ev.target.value } : x)) })} />
            <button type="button" className="lit-icon-btn" aria-label="Remove this account" onClick={() => setF({ ...f, accounts: accounts.filter((_, j) => j !== i) })}><X size={15} aria-hidden /></button>
          </div>
        ))}
        <button type="button" className="lit-more" onClick={() => setF({ ...f, accounts: [...accounts, { text: "", source: "" }] })}><Plus size={13} aria-hidden /> Add another account</button>
      </div>

      <div className="lit-sheet-actions">
        {e.own && <button type="button" className="lit-link-btn lit-danger" onClick={onDelete}>Remove</button>}
        <span className="lit-spacer" />
        {saved && <span className="lit-hint">Saved.</span>}
        <button type="button" className="lit-primary" disabled={saving} onClick={() => void submit()}>{saving ? "Saving…" : "Save"}</button>
      </div>
    </div>
  );
}
