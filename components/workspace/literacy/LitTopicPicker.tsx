"use client";

/**
 * Link what you are looking at (a hadith, a duʿāʾ, a Seerah event, a person)
 * to the themes and situations it belongs to. Under fifteen seconds: type,
 * pick or create, done; every change is saved at once. These links are what
 * the knowledge index and recall-by-topic are built from.
 */

import { useEffect, useState } from "react";
import { X } from "lucide-react";

interface Topic { id: string; name: string; situation: boolean; held: number }

export default function LitTopicPicker({ workspaceId, refKey }: { workspaceId: string; refKey: string }) {
  const [all, setAll] = useState<Topic[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [situation, setSituation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/workspaces/${workspaceId}/literacy`;

  useEffect(() => {
    let live = true;
    fetch(`${base}/links?ref=${encodeURIComponent(refKey)}`).then((r) => r.json())
      .then((d: { topics?: string[]; all?: Topic[] }) => { if (live) { setAll(d.all ?? []); setChosen(d.topics ?? []); } })
      .catch(() => {});
    return () => { live = false; };
  }, [base, refKey]);

  async function save(next: string[]) {
    setChosen(next); setError(null);
    const res = await fetch(`${base}/links`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: refKey, topics: next }) });
    if (!res.ok) setError("That link wasn’t saved.");
  }

  async function add() {
    const name = text.trim();
    if (!name) return;
    let t = all.find((x) => x.name.toLowerCase() === name.toLowerCase() || x.name.toLowerCase().split(" · ").includes(name.toLowerCase()));
    if (!t) {
      const res = await fetch(`${base}/topics`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, situation }) });
      const d = await res.json().catch(() => ({})) as { id?: string; error?: string };
      if (!res.ok || !d.id) { setError(d.error ?? "That wasn’t added."); return; }
      t = { id: d.id, name, situation, held: 0 };
      setAll([...all, t]);
    }
    setText("");
    if (!chosen.includes(t.id)) await save([...chosen, t.id]);
  }

  const nameOf = (id: string) => all.find((t) => t.id === id);
  return (
    <div className="lit-field lit-picker">
      <span>Themes and situations <em className="lit-optional">what it is about, or when it applies</em></span>
      <div className="lit-chips">
        {chosen.map((id) => (
          <button key={id} type="button" className="lit-chip" aria-pressed="true" data-situation={nameOf(id)?.situation ? "true" : undefined}
            onClick={() => void save(chosen.filter((c) => c !== id))}>
            {nameOf(id)?.name ?? "…"} <X size={11} aria-hidden />
          </button>
        ))}
        <form className="lit-chip-add" onSubmit={(e) => { e.preventDefault(); void add(); }}>
          <input className="lit-input" list={`lit-topics-${refKey}`} value={text} maxLength={120} dir="auto"
            placeholder={situation ? "A situation: “when insulted”" : "A theme: “patience”"} aria-label="Add a theme or situation"
            onChange={(e) => setText(e.target.value)} />
          <datalist id={`lit-topics-${refKey}`}>{all.filter((t) => !chosen.includes(t.id)).map((t) => <option key={t.id} value={t.name} />)}</datalist>
        </form>
        <label className="lit-check-row lit-picker-kind"><input type="checkbox" checked={situation} onChange={(e) => setSituation(e.target.checked)} /> Situation</label>
      </div>
      {error && <p className="lit-error" role="alert">{error}</p>}
    </div>
  );
}
