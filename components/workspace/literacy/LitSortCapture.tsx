"use client";

/**
 * Sort one captured line into what it is. A hadith or duʿāʾ is found in the
 * collections here by its Arabic and matched, which checks it; an āyah is
 * matched by its reference; anything else becomes a person, an event, a
 * theme or a situation. Under fifteen seconds for most lines.
 */

import { useEffect, useState } from "react";

interface Match { ref: string; source: string; opening: string }
const PERIODS: { id: string; title: string }[] = [
  { id: "before", title: "Before Prophethood" }, { id: "revelation", title: "Makkah: revelation" }, { id: "early", title: "Makkah: the early Muslims" },
  { id: "public", title: "Makkah: the public call" }, { id: "persecution", title: "Makkah: persecution" }, { id: "hijrah", title: "The Hijrah" },
  { id: "community", title: "Madinah: the community" }, { id: "events", title: "Madinah: major events" }, { id: "final", title: "Madinah: the final years" },
  { id: "rashidun", title: "The Rightly Guided Caliphs" }, { id: "umayyad", title: "The Umayyads" }, { id: "abbasid", title: "The ʿAbbāsids" }, { id: "later", title: "Later centuries" },
];

export default function LitSortCapture({ workspaceId, id, text, kind, onDone }: {
  workspaceId: string; id: string; text: string; kind: string | null; onDone: (became: string) => void;
}) {
  const [q, setQ] = useState(/[؀-ۿ]/.test(text) ? text : "");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [review, setReview] = useState(true);
  const [ayah, setAyah] = useState(/\d{1,3}\s*[:.]\s*\d{1,3}/.exec(text)?.[0] ?? "");
  const [period, setPeriod] = useState("events");
  const [error, setError] = useState<string | null>(null);
  const base = `/api/workspaces/${workspaceId}/literacy`;
  const textual = kind === "hadith" || kind === "dua" || /[؀-ۿ]/.test(text);

  useEffect(() => {
    if (!textual || q.trim().length < 4) { setMatches(null); return; }
    const t = window.setTimeout(async () => {
      const res = await fetch(`${base}/find-hadith?q=${encodeURIComponent(q.trim())}`);
      const d = await res.json().catch(() => ({})) as { matches?: Match[] };
      setMatches(d.matches ?? []);
    }, 250);
    return () => window.clearTimeout(t);
  }, [q, base, textual]);

  async function sort(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`${base}/captures/${id}/sort`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({})) as { became?: string; error?: string };
    if (!res.ok || !d.became) { setError(d.error ?? "That wasn’t sorted."); return; }
    onDone(d.became);
  }

  return (
    <div className="lit-sort">
      {textual && (
        <div className="lit-field">
          <span>Find it in the collections <em className="lit-optional">a few of its Arabic words</em></span>
          <input className="lit-input" value={q} dir="rtl" lang="ar" placeholder="ليس الشديد بالصرعة" onChange={(e) => setQ(e.target.value)} />
          {matches && matches.length === 0 && <p className="lit-hint">Not found in Nawawī’s Forty, Riyāḍ, al-Adab or Bulūgh. Try fewer words.</p>}
          {matches && matches.length > 0 && (
            <ul className="lit-list lit-matches">
              {matches.map((m) => (
                <li key={m.ref} className="lit-match">
                  <span className="lit-held-ar" lang="ar" dir="rtl">{m.opening}</span>
                  <span className="lit-match-foot"><span className="lit-hint">{m.source}</span>
                    <button type="button" className="lit-soft" onClick={() => void sort({ to: "hadith", ref: m.ref, review })}>This one</button></span>
                </li>
              ))}
            </ul>
          )}
          <label className="lit-check-row"><input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} /> Add it to my review</label>
        </div>
      )}
      {(kind === "ayah" || !textual) && (
        <form className="lit-sort-row" onSubmit={(e) => { e.preventDefault(); void sort({ to: "ayah", ref: ayah }); }}>
          <input className="lit-input lit-num lit-num--wide" value={ayah} placeholder="2:153" aria-label="Āyah reference" onChange={(e) => setAyah(e.target.value)} />
          <button type="submit" className="lit-soft" disabled={!ayah.trim()}>It’s this āyah</button>
        </form>
      )}
      <div className="lit-sort-row">
        <button type="button" className="lit-soft" onClick={() => void sort({ to: "person" })}>A person</button>
        <button type="button" className="lit-soft" onClick={() => void sort({ to: "theme" })}>A theme</button>
        <button type="button" className="lit-soft" onClick={() => void sort({ to: "situation" })}>A situation</button>
        <span className="lit-sort-event">
          <select className="lit-input" value={period} aria-label="Period" onChange={(e) => setPeriod(e.target.value)}>
            {PERIODS.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <button type="button" className="lit-soft" onClick={() => void sort({ to: "event", period })}>An event</button>
        </span>
      </div>
      {error && <p className="lit-error" role="alert">{error}</p>}
    </div>
  );
}
