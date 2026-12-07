"use client";

/**
 * Stories the Qurʾān tells in more than one place, such as Mūsā in Ṭā Hā,
 * al-Qaṣaṣ, al-Aʿrāf and al-Shuʿarāʾ: where each telling is, and what that
 * telling brings out for its sūrah. Review asks where the story is told, and
 * what one sūrah's telling contributes.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, X } from "lucide-react";
import { LEVEL_LABEL } from "@/lib/literacy/levels";

interface Passage { surah: number; from: number; to: number; emphasis: string; surahName?: string }
export interface NarrativeView { id: string; title: string; passages: Passage[]; level: string | null; testedFields: string[] }

export default function LitNarratives({ workspaceId, narratives: initial, names }: {
  workspaceId: string; narratives: NarrativeView[]; names: { n: number; name: string; ayat: number }[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function post(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/narratives`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({})) as { id?: string; error?: string };
    if (!res.ok) { setError(d.error ?? "That wasn’t saved."); return null; }
    return d.id ?? null;
  }
  async function reload() {
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/narratives`);
    if (res.ok) setItems((await res.json() as { narratives: NarrativeView[] }).narratives);
    router.refresh();
  }

  return (
    <div className="lit-narratives">
      <h1 className="lit-h1">Stories.</h1>
      <p className="lit-lede">Where the Qurʾān tells a story, and what each telling brings out for its sūrah.</p>
      <div className="lit-section-head">
        <h2 className="lit-h2">{items.length ? `${items.length} stories` : "Your stories"}</h2>
        {!adding && <button type="button" className="lit-more" onClick={() => setAdding(true)}><Plus size={14} aria-hidden /> Add a story</button>}
      </div>
      {adding && (
        <form className="lit-add-event lit-add-theme" onSubmit={async (e) => {
          e.preventDefault();
          const id = await post({ title, passages: [] });
          if (id) { setTitle(""); setAdding(false); await reload(); setOpen(id); }
        }}>
          <input className="lit-input" autoFocus value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Mūsā and Firʿawn" />
          <button type="submit" className="lit-primary" disabled={!title.trim()}>Add</button>
          <button type="button" className="lit-icon-btn" aria-label="Cancel" onClick={() => setAdding(false)}><X size={15} aria-hidden /></button>
        </form>
      )}
      {error && <p className="lit-error" role="alert">{error}</p>}
      {items.length === 0 && !adding && <p className="lit-empty">Add a story, then each place it is told.</p>}
      <ul className="lit-list lit-texts">
        {items.map((x) => (
          <li key={x.id} className="lit-text" data-open={open === x.id ? "true" : undefined}>
            <button type="button" className="lit-text-head lit-text-head--person" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
              <span className="lit-text-t">{x.title}<span className="lit-person-role">{x.passages.map((p) => p.surahName).join(", ") || "No passages yet"}</span></span>
              <span className="lit-text-level" data-level={x.level ?? "none"}>{x.level && x.level !== "encountered" ? LEVEL_LABEL[x.level] : ""}</span>
              <ChevronDown size={16} aria-hidden className="lit-chev" />
            </button>
            {open === x.id && (
              <StoryEditor x={x} names={names}
                onSave={async (b) => { if (await post({ id: x.id, ...b })) await reload(); }}
                onRemove={async () => {
                  if (!window.confirm(`Remove “${x.title}”?`)) return;
                  const res = await fetch(`/api/workspaces/${workspaceId}/literacy/narratives?id=${x.id}`, { method: "DELETE" });
                  if (res.ok) { setOpen(null); await reload(); }
                }} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function StoryEditor({ x, names, onSave, onRemove }: {
  x: NarrativeView; names: { n: number; name: string; ayat: number }[];
  onSave: (b: Record<string, unknown>) => Promise<void>; onRemove: () => void;
}) {
  const [title, setTitle] = useState(x.title);
  const [ps, setPs] = useState<Passage[]>(x.passages);
  const [saving, setSaving] = useState(false);
  const set = (i: number, p: Partial<Passage>) => setPs(ps.map((q, j) => (j === i ? { ...q, ...p } : q)));

  async function save() {
    setSaving(true);
    const changed = JSON.stringify(ps.map(({ surahName: _n, ...p }) => p)) !== JSON.stringify(x.passages.map(({ surahName: _n, ...p }) => p));
    const resetFields = changed && x.testedFields.includes("passages")
      && window.confirm("Does this change the answer? If it does, the cards about this story start again.") ? ["passages"] : [];
    await onSave({ title, passages: ps.map(({ surahName: _n, ...p }) => p), resetFields });
    setSaving(false);
  }

  return (
    <div className="lit-text-body">
      <label className="lit-field"><span>Story</span><input className="lit-input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></label>
      <div className="lit-field"><span>Where it is told</span>
        {ps.map((p, i) => (
          <div key={i} className="lit-passage">
            <div className="lit-passage-ref">
              <select className="lit-input" value={p.surah} onChange={(e) => set(i, { surah: Number(e.target.value), from: 1, to: 1 })}>
                {names.map((s) => <option key={s.n} value={s.n}>{s.n}. {s.name}</option>)}
              </select>
              <input className="lit-input lit-num" inputMode="numeric" aria-label="From āyah" value={p.from} onChange={(e) => set(i, { from: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
              <span>to</span>
              <input className="lit-input lit-num" inputMode="numeric" aria-label="To āyah" value={p.to} onChange={(e) => set(i, { to: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
              <button type="button" className="lit-icon-btn" aria-label="Remove this passage" onClick={() => setPs(ps.filter((_, j) => j !== i))}><X size={15} aria-hidden /></button>
            </div>
            <input className="lit-input" placeholder="What this telling brings out" value={p.emphasis} maxLength={1000} dir="auto" onChange={(e) => set(i, { emphasis: e.target.value })} />
          </div>
        ))}
        <button type="button" className="lit-more" onClick={() => setPs([...ps, { surah: 20, from: 1, to: 1, emphasis: "" }])}><Plus size={13} aria-hidden /> Add a passage</button>
      </div>
      <div className="lit-sheet-actions">
        <button type="button" className="lit-link-btn lit-danger" onClick={onRemove}>Remove</button>
        <span className="lit-spacer" />
        <button type="button" className="lit-primary" disabled={saving || !title.trim()} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
      </div>
    </div>
  );
}
