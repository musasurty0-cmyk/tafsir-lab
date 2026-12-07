"use client";

/**
 * People: the Companions and others met in the Seerah and in history. A name
 * is enough to add someone; who they were and why they matter turn them into
 * review ("Who was Muṣʿab ibn ʿUmayr?", and the other way round). The events
 * they took part in are listed from the timeline, where they are linked.
 */

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus } from "lucide-react";
import { LEVEL_LABEL } from "@/lib/literacy/levels";
import Saw from "./Saw";
import LitTopicPicker from "./LitTopicPicker";

export interface PersonView {
  id: string; ref: string; name: string; role: string; why: string; level: string | null;
  events: { ref: string; title: string }[];
}

export default function LitPeople({ workspaceId, people: initial }: { workspaceId: string; people: PersonView[] }) {
  const router = useRouter();
  const [people, setPeople] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", role: "", why: "" });
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/people`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({})) as { id?: string; ref?: string; error?: string };
    if (!res.ok) { setError(d.error ?? "That wasn’t saved."); return null; }
    lastRef.current = d.ref ?? "";
    return d.id ?? null;
  }
  const lastRef = useRef("");

  async function add() {
    const id = await post(draft);
    if (!id) return;
    setPeople([...people, { id, ref: lastRef.current, ...draft, level: "encountered", events: [] }]);
    router.refresh();
    setDraft({ name: "", role: "", why: "" }); setAdding(false);
    router.refresh();
  }

  async function update(p: PersonView, next: PersonView) {
    const changed = (["role", "why"] as const).filter((k) => p[k].trim() && p[k].trim() !== next[k].trim());
    let resetFields: string[] = [];
    if (changed.length && p.level && p.level !== "encountered"
      && window.confirm("Does this change the answer? If it does, the cards about this person start again. Cancel keeps their progress.")) resetFields = changed;
    if (await post({ id: p.id, name: next.name, role: next.role, why: next.why, resetFields })) {
      setPeople(people.map((x) => (x.id === p.id ? { ...next } : x)));
    }
  }

  async function remove(p: PersonView) {
    if (!window.confirm(`Remove ${p.name}? They are taken off any event they are linked to.`)) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/people?id=${p.id}`, { method: "DELETE" });
    if (res.ok) { setPeople(people.filter((x) => x.id !== p.id)); router.refresh(); }
  }

  return (
    <div className="lit-people">
      <h1 className="lit-h1">People.</h1>
      <p className="lit-lede">{people.length ? `${people.length} so far.` : "The Companions and others you meet as you read."}</p>

      <div className="lit-section-head">
        <h2 className="lit-h2">Everyone</h2>
        {!adding && <button type="button" className="lit-more" onClick={() => setAdding(true)}><Plus size={14} aria-hidden /> Add a person</button>}
      </div>
      {adding && (
        <form className="lit-form" onSubmit={(e) => { e.preventDefault(); void add(); }}>
          <div className="lit-form-grid">
            <label className="lit-field"><span>Name</span>
              <input className="lit-input" autoFocus value={draft.name} maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Muṣʿab ibn ʿUmayr" /></label>
            <label className="lit-field"><span>Who they were</span>
              <input className="lit-input" value={draft.role} maxLength={300} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder="The first envoy sent to teach in Madinah" /></label>
            <label className="lit-field lit-field--wide"><span>Why they matter <em className="lit-optional">optional</em></span>
              <textarea className="lit-input lit-area" rows={2} value={draft.why} maxLength={2000} onChange={(e) => setDraft({ ...draft, why: e.target.value })} /></label>
          </div>
          {error && <p className="lit-error" role="alert">{error}</p>}
          <div className="lit-sheet-actions">
            <button type="button" className="lit-link-btn" onClick={() => setAdding(false)}>Cancel</button>
            <button type="submit" className="lit-primary" disabled={!draft.name.trim()}>Add</button>
          </div>
        </form>
      )}

      {people.length === 0 && !adding && <p className="lit-empty">Add someone here, or from any event on the Seerah timeline.</p>}

      <ul className="lit-list lit-texts">
        {people.map((p) => (
          <li key={p.id} className="lit-text" data-open={open === p.id ? "true" : undefined}>
            <button type="button" className="lit-text-head lit-text-head--person" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
              <span className="lit-text-t">{p.name}<span className="lit-person-role">{p.role}</span></span>
              <span className="lit-text-level" data-level={p.level ?? "none"}>{p.level && p.level !== "encountered" ? LEVEL_LABEL[p.level] : ""}</span>
              <ChevronDown size={16} aria-hidden className="lit-chev" />
            </button>
            {open === p.id && <PersonEditor p={p} workspaceId={workspaceId} onSave={(n) => void update(p, n)} onRemove={() => void remove(p)} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PersonEditor({ p, workspaceId, onSave, onRemove }: { p: PersonView; workspaceId: string; onSave: (n: PersonView) => void; onRemove: () => void }) {
  const [n, setN] = useState(p);
  return (
    <div className="lit-text-body">
      <div className="lit-form-grid">
        <label className="lit-field"><span>Name</span><input className="lit-input" value={n.name} maxLength={120} onChange={(e) => setN({ ...n, name: e.target.value })} /></label>
        <label className="lit-field"><span>Who they were</span><input className="lit-input" value={n.role} maxLength={300} onChange={(e) => setN({ ...n, role: e.target.value })} /></label>
        <label className="lit-field lit-field--wide"><span>Why they matter</span>
          <textarea className="lit-input lit-area" rows={3} value={n.why} maxLength={2000} onChange={(e) => setN({ ...n, why: e.target.value })} /></label>
      </div>
      <LitTopicPicker workspaceId={workspaceId} refKey={p.ref} />
      {p.events.length > 0 && (
        <div className="lit-field"><span>On the timeline</span>
          <ul className="lit-plain">{p.events.map((e) => <li key={e.ref}><Saw text={e.title} /></li>)}</ul>
        </div>
      )}
      <div className="lit-sheet-actions">
        <button type="button" className="lit-link-btn lit-danger" onClick={onRemove}>Remove</button>
        <span className="lit-spacer" />
        <button type="button" className="lit-primary" disabled={!n.name.trim()} onClick={() => onSave(n)}>Save</button>
      </div>
    </div>
  );
}
