"use client";

/**
 * Study: where knowledge is acquired. The week's project, and the books,
 * courses and lectures it is being learnt from, each one tap from "next
 * lecture done" and one more from capturing what it said.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ExternalLink, Plus } from "lucide-react";
import { askCapture } from "./LitShell";
import Saw from "./Saw";
import { useUnit, progressLabel, nextUnit, type LitResource } from "./useUnit";

const SUBJECTS: Record<string, string> = {
  seerah: "Seerah", hadith: "Hadith", quran: "Qurʾān", dua: "Duʿāʾ and adhkār",
  history: "Ṣaḥābah and history", tazkiyah: "Tazkiyah", other: "Other",
};
const KINDS: Record<string, { name: string; unit: string }> = {
  book:    { name: "Book",           unit: "Chapter" },
  series:  { name: "Lecture series", unit: "Lecture" },
  course:  { name: "Course",         unit: "Lesson" },
  tafsir:  { name: "Tafsīr series",  unit: "Episode" },
  lecture: { name: "Single lecture", unit: "Lecture" },
};

interface Props {
  workspaceId: string;
  week: number | null;
  project: string | null;
  habits: string | null;
  resources: LitResource[];
  canEdit: boolean;
}

interface Draft { kind: string; title: string; url: string; subject: string; unitLabel: string; units: string }
const EMPTY: Draft = { kind: "book", title: "", url: "", subject: "seerah", unitLabel: "", units: "" };

export default function LitStudy({ workspaceId, week, project, habits, resources: initial, canEdit }: Props) {
  const router = useRouter();
  const [resources, setResources] = useState(initial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justDone, setJustDone] = useState<{ id: string; n: number } | null>(null);

  const { mark, busy, error: markError } = useUnit(workspaceId, (r) => {
    const before = resources.find((x) => x.id === r.id);
    setJustDone(before && r.done > before.done ? { id: r.id, n: r.done } : null);
    setResources((rs) => rs.map((x) => (x.id === r.id ? r : x)));
  });

  const groups = useMemo(() => {
    const m = new Map<string, LitResource[]>();
    for (const r of resources) m.set(r.subject, [...(m.get(r.subject) ?? []), r]);
    return [...m.entries()].sort((a, b) => Object.keys(SUBJECTS).indexOf(a[0]) - Object.keys(SUBJECTS).indexOf(b[0]));
  }, [resources]);

  async function save() {
    if (!draft || saving) return;
    setSaving(true); setError(null);
    const body = { ...draft, units: draft.kind === "lecture" ? 1 : draft.units || null, unitLabel: draft.unitLabel || KINDS[draft.kind].unit };
    try {
      const res = await fetch(
        editing ? `/api/workspaces/${workspaceId}/literacy/resources/${editing}` : `/api/workspaces/${workspaceId}/literacy/resources`,
        { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
      );
      const d = await res.json().catch(() => ({})) as { resource?: LitResource; error?: string };
      if (!res.ok || !d.resource) { setError(d.error ?? "That wasn’t saved."); return; }
      const saved = d.resource;
      setResources((rs) => (editing ? rs.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...rs]));
      setDraft(null); setEditing(null);
      router.refresh();
    } catch { setError("You seem to be offline. Try again in a moment."); }
    finally { setSaving(false); }
  }

  async function remove(r: LitResource) {
    if (!window.confirm(`Remove “${r.title}”? What you captured from it stays, without the link to it.`)) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/resources/${r.id}`, { method: "DELETE" });
    if (res.ok) { setResources((rs) => rs.filter((x) => x.id !== r.id)); setDraft(null); setEditing(null); router.refresh(); }
  }

  function edit(r: LitResource) {
    setEditing(r.id);
    setDraft({ kind: r.kind, title: r.title, url: r.url ?? "", subject: r.subject, unitLabel: r.unitLabel, units: r.units ? String(r.units) : "" });
  }

  const form = draft && (
    <form className="lit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="lit-form-grid">
        <label className="lit-field lit-field--wide">
          <span>Title</span>
          <input className="lit-input" value={draft.title} autoFocus maxLength={200}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="The Sealed Nectar" />
        </label>
        <label className="lit-field">
          <span>Kind</span>
          <select className="lit-input" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value, unitLabel: "" })}>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
          </select>
        </label>
        <label className="lit-field">
          <span>Subject</span>
          <select className="lit-input" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })}>
            {Object.entries(SUBJECTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {draft.kind !== "lecture" && (<>
          <label className="lit-field">
            <span>Counted in</span>
            <input className="lit-input" value={draft.unitLabel} maxLength={30} placeholder={KINDS[draft.kind].unit}
              onChange={(e) => setDraft({ ...draft, unitLabel: e.target.value })} />
          </label>
          <label className="lit-field">
            <span>How many</span>
            <input className="lit-input" inputMode="numeric" value={draft.units} placeholder="If you know"
              onChange={(e) => setDraft({ ...draft, units: e.target.value.replace(/\D/g, "") })} />
          </label>
        </>)}
        <label className="lit-field lit-field--wide">
          <span>Link</span>
          <input className="lit-input" type="url" value={draft.url} maxLength={2000} placeholder="https://"
            onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
        </label>
      </div>
      {error && <p className="lit-error" role="alert">{error}</p>}
      <div className="lit-sheet-actions">
        {editing && <button type="button" className="lit-link-btn lit-danger" onClick={() => { const r = resources.find((x) => x.id === editing); if (r) void remove(r); }}>Remove</button>}
        <span className="lit-spacer" />
        <button type="button" className="lit-link-btn" onClick={() => { setDraft(null); setEditing(null); setError(null); }}>Cancel</button>
        <button type="submit" className="lit-primary" disabled={!draft.title.trim() || saving}>{saving ? "Saving…" : editing ? "Save" : "Add"}</button>
      </div>
    </form>
  );

  return (
    <div className="lit-study">
      <h1 className="lit-h1">{project ? <Saw text={project} /> : "Study."}</h1>
      <p className="lit-lede">
        {week ? `Week ${week}` : "Your current project appears here once your plan has weeks."}
        {habits ? ` · alongside ${habits}` : ""}
      </p>

      <div className="lit-section-head">
        <h2 className="lit-h2">Collections</h2>
      </div>
      <div className="lit-tiles">
        <Link href={`/workspaces/${workspaceId}/literacy/study/seerah`} className="lit-tile lit-tile--wide">
          <p className="lit-k">Seerah</p>
          <p className="lit-tile-t">The Seerah timeline</p>
          <p className="lit-tile-m">The milestones of the Prophet’s <span className="lit-saw-inline">ﷺ</span> life, filled in as you read.</p>
        </Link>
        <Link href={`/workspaces/${workspaceId}/literacy/study/quran`} className="lit-tile">
          <p className="lit-k">Qurʾān</p>
          <p className="lit-tile-t">Sūrah overviews</p>
          <p className="lit-tile-m">Each sūrah’s purpose, themes, shape and key āyāt, in Mushaf order.</p>
        </Link>
        <Link href={`/workspaces/${workspaceId}/literacy/study/hadith`} className="lit-tile">
          <p className="lit-k">Hadith</p>
          <p className="lit-tile-t">an-Nawawī’s Forty and Riyāḍ al-Ṣāliḥīn</p>
          <p className="lit-tile-m">The Forty to memorise, Riyāḍ to read through, with al-Adab al-Mufrad and Bulūgh al-Marām.</p>
        </Link>
        <Link href={`/workspaces/${workspaceId}/literacy/study/hisn`} className="lit-tile">
          <p className="lit-k">Duʿāʾ</p>
          <p className="lit-tile-t">Ḥiṣn al-Muslim</p>
          <p className="lit-tile-m">The duʿāʾ for every occasion, the morning and evening adhkār among them.</p>
        </Link>
      </div>

      <div className="lit-section-head">
        <h2 className="lit-h2">Resources</h2>
        {canEdit && !draft && (
          <button type="button" className="lit-more" onClick={() => { setEditing(null); setDraft({ ...EMPTY }); }}>
            <Plus size={14} aria-hidden /> Add a resource
          </button>
        )}
      </div>
      {!editing && form}

      {resources.length === 0 && !draft && (
        <p className="lit-empty">Add the book, course or lecture series you are learning from. Each one keeps your place, and a single tap marks the next part done.</p>
      )}

      {groups.map(([subject, list]) => (
        <section key={subject} className="lit-group">
          <h3 className="lit-h3">{SUBJECTS[subject] ?? subject}</h3>
          <ul className="lit-list">
            {list.map((r) => (
              <li key={r.id} className="lit-res" data-done={r.finishedAt ? "true" : undefined}>
                {editing === r.id ? form : (<>
                  <div className="lit-res-main">
                    <p className="lit-res-t">
                      {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title} <ExternalLink size={12} aria-hidden /></a> : r.title}
                    </p>
                    <p className="lit-res-m">{KINDS[r.kind]?.name ?? r.kind} · {progressLabel(r)}</p>
                    {r.units ? <div className="lit-bar lit-bar--thin" aria-hidden><i style={{ transform: `scaleX(${Math.min(1, r.done / r.units)})` }} /></div> : null}
                    {justDone?.id === r.id && (
                      <div className="lit-row">
                        <button type="button" className="lit-more" onClick={() => askCapture(r.id)}>
                          Capture from {r.unitLabel.toLowerCase()} {justDone.n} <ArrowRight size={14} aria-hidden />
                        </button>
                        <button type="button" className="lit-undo" onClick={() => { setJustDone(null); void mark(r, -1); }}>Undo</button>
                      </div>
                    )}
                  </div>
                  {canEdit && (
                    <div className="lit-res-actions">
                      {!r.finishedAt && (
                        <button type="button" className="lit-soft" disabled={busy === r.id} onClick={() => void mark(r, 1)}>
                          {nextUnit(r)} done
                        </button>
                      )}
                      <button type="button" className="lit-link-btn" onClick={() => edit(r)}>Edit</button>
                    </div>
                  )}
                </>)}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {markError && <p className="lit-error" role="alert">{markError}</p>}
    </div>
  );
}
