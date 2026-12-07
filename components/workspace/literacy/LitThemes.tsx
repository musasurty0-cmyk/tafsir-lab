"use client";

/**
 * Themes across the Qurʾān: what it says about a subject, in the reader's
 * words, and the āyāt that speak of it. Āyāt come from two places: added here
 * by reference ("2:153"), or tagged as key āyāt in a sūrah's overview. Review
 * then asks the Qurʾān back from the theme: "Which āyāt speak of patience?"
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, X } from "lucide-react";
import { LEVEL_LABEL } from "@/lib/literacy/levels";

export interface ThemeView {
  id: string; nameEn: string; nameAr: string; aliases: string[]; summary: string;
  ayat: string[]; surahs: { n: number; name: string }[]; level: string | null; testedFields: string[];
}

export default function LitThemes({ workspaceId, themes: initial }: { workspaceId: string; themes: ThemeView[] }) {
  const router = useRouter();
  const [themes, setThemes] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function post(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/themes`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({})) as { id?: string; error?: string };
    if (!res.ok) { setError(d.error ?? "That wasn’t saved."); return null; }
    return d.id ?? null;
  }
  async function reload() {
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/themes`);
    if (res.ok) setThemes((await res.json() as { themes: ThemeView[] }).themes);
    router.refresh();
  }

  async function add() {
    const n = name.trim();
    if (!n) return;
    const id = await post(/[؀-ۿ]/.test(n) ? { nameAr: n } : { nameEn: n });
    if (id) { setName(""); setAdding(false); await reload(); setOpen(id); }
  }

  return (
    <div className="lit-themes">
      <h1 className="lit-h1">Themes.</h1>
      <p className="lit-lede">What the Qurʾān says about a subject, across sūrahs, and the āyāt you can bring when it comes up.</p>
      <div className="lit-section-head">
        <h2 className="lit-h2">{themes.length ? `${themes.length} themes` : "Your themes"}</h2>
        {!adding && <button type="button" className="lit-more" onClick={() => setAdding(true)}><Plus size={14} aria-hidden /> Add a theme</button>}
      </div>
      {adding && (
        <form className="lit-add-event lit-add-theme" onSubmit={(e) => { e.preventDefault(); void add(); }}>
          <input className="lit-input" autoFocus value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Patience, or الصبر" dir="auto" />
          <button type="submit" className="lit-primary" disabled={!name.trim()}>Add</button>
          <button type="button" className="lit-icon-btn" aria-label="Cancel" onClick={() => setAdding(false)}><X size={15} aria-hidden /></button>
        </form>
      )}
      {error && <p className="lit-error" role="alert">{error}</p>}
      {themes.length === 0 && !adding && <p className="lit-empty">Add a theme here, or while writing a sūrah’s overview.</p>}
      <ul className="lit-list lit-texts">
        {themes.map((t) => (
          <li key={t.id} className="lit-text" data-open={open === t.id ? "true" : undefined}>
            <button type="button" className="lit-text-head lit-text-head--person" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}>
              <span className="lit-text-t">
                {t.nameEn || t.nameAr} {t.nameEn && t.nameAr && <span className="lit-surah-ar" lang="ar" dir="rtl">{t.nameAr}</span>}
                <span className="lit-person-role">{t.ayat.length} āyāt · {t.surahs.length} sūrahs</span>
              </span>
              <span className="lit-text-level" data-level={t.level ?? "none"}>{t.level && t.level !== "encountered" ? LEVEL_LABEL[t.level] : ""}</span>
              <ChevronDown size={16} aria-hidden className="lit-chev" />
            </button>
            {open === t.id && (
              <ThemeEditor t={t} onSave={async (b) => { if (await post({ id: t.id, ...b })) await reload(); }}
                onRemove={async () => {
                  if (!window.confirm(`Remove “${t.nameEn || t.nameAr}”? Sūrahs keep their overviews.`)) return;
                  const res = await fetch(`/api/workspaces/${workspaceId}/literacy/themes?id=${t.id}`, { method: "DELETE" });
                  if (res.ok) { setOpen(null); await reload(); }
                }} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ThemeEditor({ t, onSave, onRemove }: { t: ThemeView; onSave: (b: Record<string, unknown>) => Promise<void>; onRemove: () => void }) {
  const [nameEn, setNameEn] = useState(t.nameEn);
  const [nameAr, setNameAr] = useState(t.nameAr);
  const [aliases, setAliases] = useState(t.aliases.join(", "));
  const [summary, setSummary] = useState(t.summary);
  const [ayat, setAyat] = useState(t.ayat);
  const [ref, setRef] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const resetFields = t.summary.trim() && summary.trim() !== t.summary.trim() && t.testedFields.includes("summary")
      && window.confirm("Does this change the answer? If it does, the card that tests it starts again.") ? ["summary"] : [];
    await onSave({ nameEn, nameAr, aliases: aliases.split(",").map((a) => a.trim()).filter(Boolean), summary, ayat, resetFields });
    setSaving(false);
  }

  return (
    <div className="lit-text-body">
      <div className="lit-form-grid">
        <label className="lit-field"><span>Name</span><input className="lit-input" value={nameEn} maxLength={120} onChange={(e) => setNameEn(e.target.value)} /></label>
        <label className="lit-field"><span>In Arabic</span><input className="lit-input" value={nameAr} maxLength={120} dir="rtl" lang="ar" onChange={(e) => setNameAr(e.target.value)} /></label>
        <label className="lit-field lit-field--wide"><span>Also called <em className="lit-optional">separated by commas</em></span>
          <input className="lit-input" value={aliases} maxLength={600} placeholder="sabr, steadfastness" onChange={(e) => setAliases(e.target.value)} /></label>
        <label className="lit-field lit-field--wide"><span>What the Qurʾān says about it</span>
          <textarea className="lit-input lit-area" rows={3} value={summary} maxLength={3000} dir="auto" onChange={(e) => setSummary(e.target.value)} /></label>
      </div>
      <div className="lit-field"><span>Āyāt</span>
        <div className="lit-chips">
          {ayat.map((a) => (
            <button key={a} type="button" className="lit-chip" aria-pressed="true" onClick={() => setAyat(ayat.filter((x) => x !== a))}>{a} <X size={11} aria-hidden /></button>
          ))}
          <form className="lit-chip-add" onSubmit={(e) => { e.preventDefault(); const r = ref.trim(); if (r && !ayat.includes(r)) setAyat([...ayat, r]); setRef(""); }}>
            <input className="lit-input" value={ref} placeholder="2:153" maxLength={8} aria-label="Add an āyah" onChange={(e) => setRef(e.target.value)} />
          </form>
        </div>
      </div>
      {t.surahs.length > 0 && <p className="lit-hint">A theme of {t.surahs.map((s) => s.name).join(", ")}.</p>}
      <div className="lit-sheet-actions">
        <button type="button" className="lit-link-btn lit-danger" onClick={onRemove}>Remove</button>
        <span className="lit-spacer" />
        <button type="button" className="lit-primary" disabled={saving || (!nameEn.trim() && !nameAr.trim())} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
      </div>
    </div>
  );
}
