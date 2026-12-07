"use client";

/**
 * One sūrah's overview, written beside its sources.
 *
 * Essential: the central objective, a few themes, the basic divisions and the
 * key āyāt. That is enough for "Overviewed". Everything under "More" is
 * optional depth for later. The panel on the right holds the text (with
 * Saheeh International), Mawdūdī's introduction and al-Mukhtaṣar, and any
 * āyah in the text can be made a key āyah with one tap.
 *
 * With ?drill=1 the page is the two-minute drill instead: the sūrah's name,
 * a clock, then the overview to compare against.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import GradeBar from "../review/GradeBar";
import { LEVEL_LABEL } from "@/lib/literacy/levels";
import { STATUS_LABEL, type SourceStatus } from "@/lib/literacy/status";
import { verseArabic, plainTranslation } from "@/lib/quran-text";
import type { Rating } from "@/lib/arabic/srs";
import type { SurahFields, Division, KeyAyah, Connection } from "@/lib/literacy/quran";

interface Overview {
  surah: { n: number; name: string; arabic: string; meaning: string; ayat: number };
  fields: SurahFields; status: SourceStatus | null; themes: string[];
  topics: { id: string; name: string }[]; narratives: { id: string; title: string }[];
  done: boolean; level: string | null; testedFields: string[]; cardIds: Record<string, string>;
}
interface Verse { verse_number: number; verse_key: string; text_qpc_hafs?: string | null; text_uthmani?: string | null; translations?: { text: string }[] }

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export default function LitSurahEditor({ workspaceId, initial, drill, names }: {
  workspaceId: string; initial: Overview; drill: boolean; names: { n: number; name: string }[];
}) {
  const router = useRouter();
  const [o, setO] = useState(initial);
  const n = o.surah.n;
  const [objective, setObjective] = useState(o.fields.objective ?? "");
  const [themes, setThemes] = useState<string[]>(o.themes);
  const [topics, setTopics] = useState(o.topics);
  const [structure, setStructure] = useState<Division[]>(o.fields.structure ?? []);
  const [keyAyat, setKeyAyat] = useState<KeyAyah[]>(o.fields.keyAyat ?? []);
  const [context, setContext] = useState(o.fields.context ?? "");
  const [connections, setConnections] = useState<Connection[]>(o.fields.connections ?? []);
  const [reflections, setReflections] = useState(o.fields.reflections ?? "");
  const [sources, setSources] = useState(o.fields.sources ?? "");
  const [newTheme, setNewTheme] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [verses, setVerses] = useState<Verse[] | null>(null);
  const [tab, setTab] = useState<"text" | "intro" | "mukhtasar">("text");
  const [intro, setIntro] = useState<{ html: string; source: string } | null>(null);
  const [mukh, setMukh] = useState<{ groups: { from: number; to: number; paras: string[] }[] } | null>(null);

  useEffect(() => {
    fetch(`/api/verses/${n}`).then((r) => r.json()).then((d: { verses?: Verse[] }) => setVerses(d.verses ?? [])).catch(() => setVerses([]));
  }, [n]);
  useEffect(() => {
    if (tab === "intro" && !intro) fetch(`/api/surah-info/${n}`).then((r) => r.json()).then((d: { info?: { html: string; source: string } }) => setIntro(d.info ?? { html: "", source: "" })).catch(() => {});
    if (tab === "mukhtasar" && !mukh) fetch(`/api/library/mukhtasar/${n}`).then((r) => r.json()).then(setMukh).catch(() => {});
  }, [tab, n, intro, mukh]);

  const verseText = useMemo(() => new Map((verses ?? []).map((v) => [v.verse_number, v])), [verses]);
  const done = !!objective.trim() && themes.length > 0;

  async function addTheme() {
    const name = newTheme.trim();
    if (!name) return;
    const existing = topics.find((t) => t.name.toLowerCase().startsWith(name.toLowerCase()));
    if (existing) { if (!themes.includes(existing.id)) setThemes([...themes, existing.id]); setNewTheme(""); return; }
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/themes`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(/[؀-ۿ]/.test(name) ? { nameAr: name } : { nameEn: name }),
    });
    const d = await res.json().catch(() => ({})) as { id?: string; error?: string };
    if (!res.ok || !d.id) { setError(d.error ?? "That theme wasn’t added."); return; }
    setTopics([...topics, { id: d.id, name }]); setThemes([...themes, d.id]); setNewTheme(""); setSaved(false);
  }

  function addKey(ayah: number) {
    if (keyAyat.some((k) => k.ayah === ayah)) return;
    setKeyAyat([...keyAyat, { ayah, note: "", topicId: null }].sort((a, b) => a.ayah - b.ayah)); setSaved(false);
  }

  async function save() {
    setSaving(true); setError(null); setSaved(false);
    const changed: string[] = [];
    if ((o.fields.objective ?? "").trim() && objective.trim() !== (o.fields.objective ?? "").trim()) changed.push("objective");
    if ((o.fields.structure ?? []).length && JSON.stringify(structure) !== JSON.stringify(o.fields.structure ?? [])) changed.push("structure");
    const atRisk = changed.filter((k) => o.testedFields.includes(k));
    const resetFields = atRisk.length && window.confirm("Does this change the answer? If it does, the cards that test it start again. Cancel keeps their progress (a spelling fix or an addition).") ? atRisk : [];
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/literacy/quran/${n}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objective, themes, structure, keyAyat, context, connections, reflections, sources, resetFields }),
      });
      const d = await res.json().catch(() => ({})) as Overview & { error?: string };
      if (!res.ok) { setError(d.error ?? "The overview wasn’t saved."); return; }
      setO(d); setSaved(true); router.refresh();
    } catch { setError("You seem to be offline. Try again in a moment."); }
    finally { setSaving(false); }
  }

  if (drill) return <Drill workspaceId={workspaceId} o={o} topics={topics} />;

  return (
    <div className="lit-surah-page">
      <div className="lit-surah-main">
        <p className="lit-k"><Link href={`/workspaces/${workspaceId}/literacy/study/quran`} className="lit-back">‹ The Qurʾān</Link></p>
        <h1 className="lit-h1">Sūrat {o.surah.name}. <span className="lit-surah-ar" lang="ar" dir="rtl">{o.surah.arabic}</span></h1>
        <p className="lit-lede">
          {n} · {o.surah.meaning} · {o.surah.ayat} āyāt
          {o.level ? ` · ${LEVEL_LABEL[o.level]}` : ""}
          {o.status ? <> · <span className="lit-status" data-status={o.status}>{STATUS_LABEL[o.status]}</span></> : null}
        </p>

        <section className="lit-group">
          <label className="lit-field"><span>Central objective</span>
            <textarea className="lit-input lit-area" rows={3} value={objective} maxLength={3000} dir="auto"
              placeholder="What is this sūrah for, in a sentence or two?"
              onChange={(e) => { setObjective(e.target.value); setSaved(false); }} />
          </label>

          <div className="lit-field"><span>Themes <em className="lit-optional">three to five</em></span>
            <div className="lit-chips">
              {themes.map((id) => (
                <button key={id} type="button" className="lit-chip" aria-pressed="true" onClick={() => { setThemes(themes.filter((t) => t !== id)); setSaved(false); }}>
                  {topics.find((t) => t.id === id)?.name ?? "Theme"} <X size={11} aria-hidden />
                </button>
              ))}
              <form className="lit-chip-add" onSubmit={(e) => { e.preventDefault(); void addTheme(); }}>
                <input className="lit-input" list="lit-topic-list" value={newTheme} maxLength={120} placeholder="Add a theme" aria-label="Add a theme" onChange={(e) => setNewTheme(e.target.value)} />
                <datalist id="lit-topic-list">{topics.filter((t) => !themes.includes(t.id)).map((t) => <option key={t.id} value={t.name} />)}</datalist>
              </form>
            </div>
          </div>
        </section>

        <section className="lit-group">
          <div className="lit-section-head"><h2 className="lit-h2">Divisions</h2>
            <button type="button" className="lit-more" onClick={() => {
              const from = structure.length ? Math.min(o.surah.ayat, structure[structure.length - 1].to + 1) : 1;
              setStructure([...structure, { from, to: o.surah.ayat, label: "" }]); setSaved(false);
            }}><Plus size={14} aria-hidden /> Add a division</button>
          </div>
          {structure.length === 0 && <p className="lit-empty">The sūrah’s basic shape: “1–5 the call; 6–20 the evidence; 21–40 the outcome.”</p>}
          <ul className="lit-list">
            {structure.map((d, i) => (
              <li key={i} className="lit-div-row">
                <input className="lit-input lit-num" inputMode="numeric" aria-label="From āyah" value={d.from} onChange={(e) => { setStructure(structure.map((x, j) => (j === i ? { ...x, from: Number(e.target.value.replace(/\D/g, "")) || 0 } : x))); setSaved(false); }} />
                <span>to</span>
                <input className="lit-input lit-num" inputMode="numeric" aria-label="To āyah" value={d.to} onChange={(e) => { setStructure(structure.map((x, j) => (j === i ? { ...x, to: Number(e.target.value.replace(/\D/g, "")) || 0 } : x))); setSaved(false); }} />
                <input className="lit-input" placeholder="What this part does" value={d.label} maxLength={300} dir="auto" onChange={(e) => { setStructure(structure.map((x, j) => (j === i ? { ...x, label: e.target.value } : x))); setSaved(false); }} />
                <button type="button" className="lit-icon-btn" aria-label="Remove this division" onClick={() => { setStructure(structure.filter((_, j) => j !== i)); setSaved(false); }}><X size={15} aria-hidden /></button>
              </li>
            ))}
          </ul>
        </section>

        <section className="lit-group">
          <div className="lit-section-head"><h2 className="lit-h2">Key āyāt</h2></div>
          {keyAyat.length === 0 && <p className="lit-empty">Tap “Key āyah” beside any āyah in the text.</p>}
          <ul className="lit-list">
            {keyAyat.map((k, i) => {
              const v = verseText.get(k.ayah);
              return (
                <li key={k.ayah} className="lit-key">
                  <p className="lit-key-ref">{n}:{k.ayah}</p>
                  {v && <p className="lit-ar lit-key-ar" lang="ar" dir="rtl">{verseArabic(v)}</p>}
                  <div className="lit-key-row">
                    <input className="lit-input" placeholder="Why it matters" value={k.note} maxLength={600} dir="auto" onChange={(e) => { setKeyAyat(keyAyat.map((x, j) => (j === i ? { ...x, note: e.target.value } : x))); setSaved(false); }} />
                    <select className="lit-input" aria-label="Theme" value={k.topicId ?? ""} onChange={(e) => { setKeyAyat(keyAyat.map((x, j) => (j === i ? { ...x, topicId: e.target.value || null } : x))); setSaved(false); }}>
                      <option value="">No theme</option>
                      {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                    <button type="button" className="lit-icon-btn" aria-label="Remove" onClick={() => { setKeyAyat(keyAyat.filter((_, j) => j !== i)); setSaved(false); }}><X size={15} aria-hidden /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <details className="lit-more-box">
          <summary>More: context, connections, reflections, source</summary>
          <label className="lit-field"><span>Context of revelation</span>
            <textarea className="lit-input lit-area" rows={3} value={context} maxLength={3000} dir="auto" onChange={(e) => { setContext(e.target.value); setSaved(false); }} /></label>
          <div className="lit-field"><span>Connections to other sūrahs</span>
            {connections.map((c, i) => (
              <div key={i} className="lit-conn-row">
                <select className="lit-input" value={c.surah} onChange={(e) => { setConnections(connections.map((x, j) => (j === i ? { ...x, surah: Number(e.target.value) } : x))); setSaved(false); }}>
                  {names.map((s) => <option key={s.n} value={s.n}>{s.n}. {s.name}</option>)}
                </select>
                <input className="lit-input" placeholder="How they connect" value={c.note} maxLength={600} dir="auto" onChange={(e) => { setConnections(connections.map((x, j) => (j === i ? { ...x, note: e.target.value } : x))); setSaved(false); }} />
                <button type="button" className="lit-icon-btn" aria-label="Remove" onClick={() => { setConnections(connections.filter((_, j) => j !== i)); setSaved(false); }}><X size={15} aria-hidden /></button>
              </div>
            ))}
            <button type="button" className="lit-more" onClick={() => setConnections([...connections, { surah: Math.min(114, n + 1), note: "" }])}><Plus size={13} aria-hidden /> Add a connection</button>
          </div>
          {o.narratives.length > 0 && (
            <p className="lit-hint">Stories told here: {o.narratives.map((x) => x.title).join(", ")}.</p>
          )}
          <label className="lit-field"><span>Reflections</span>
            <textarea className="lit-input lit-area" rows={3} value={reflections} maxLength={6000} dir="auto" onChange={(e) => { setReflections(e.target.value); setSaved(false); }} /></label>
          <label className="lit-field"><span>Source</span>
            <input className="lit-input" value={sources} maxLength={1000} placeholder="Bayyinah Concise Commentary, episode 5" onChange={(e) => { setSources(e.target.value); setSaved(false); }} /></label>
        </details>

        <div className="lit-save-bar">
          {error && <p className="lit-error" role="alert">{error}</p>}
          {saved && !error && <p className="lit-hint">{o.done ? "Saved. Overview done." : "Saved."}</p>}
          {!saved && !error && <p className="lit-hint">{done ? "The essentials are in." : "An objective and one theme make it an overview."}</p>}
          <button type="button" className="lit-primary" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>

      <aside className="lit-sources" aria-label="Sources">
        <div className="lit-seg" role="tablist">
          {(["text", "intro", "mukhtasar"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} aria-checked={tab === t} className="lit-seg-btn" onClick={() => setTab(t)}>
              {t === "text" ? "The text" : t === "intro" ? "Introduction" : "al-Mukhtaṣar"}
            </button>
          ))}
        </div>
        <div className="lit-sources-body">
          {tab === "text" && (verses == null ? <p className="lit-hint">Loading the sūrah…</p> : verses.map((v) => (
            <div key={v.verse_key} className="lit-verse" data-key={keyAyat.some((k) => k.ayah === v.verse_number) ? "true" : undefined}>
              <p className="lit-ar" lang="ar" dir="rtl">{verseArabic(v)}</p>
              {v.translations?.[0] && <p className="lit-verse-en">{v.verse_number}. {plainTranslation(v.translations[0].text)}</p>}
              <button type="button" className="lit-link-btn" onClick={() => addKey(v.verse_number)} disabled={keyAyat.some((k) => k.ayah === v.verse_number)}>
                {keyAyat.some((k) => k.ayah === v.verse_number) ? "Key āyah" : "+ Key āyah"}
              </button>
            </div>
          )))}
          {tab === "text" && verses && <p className="lit-src">Translation: Saheeh International.</p>}
          {tab === "intro" && (intro == null ? <p className="lit-hint">Loading…</p> : (<>
            <div className="lit-intro" dangerouslySetInnerHTML={{ __html: intro.html }} />
            <p className="lit-src"><span className="lit-status" data-status="commentary">Commentary</span> · Mawdūdī, Tafhīm al-Qurʾān, introduction</p>
          </>))}
          {tab === "mukhtasar" && (mukh == null ? <p className="lit-hint">Loading…</p> : (<>
            {mukh.groups.map((g) => (
              <div key={g.from} className="lit-mukh">
                <p className="lit-key-ref">{n}:{g.from}{g.to !== g.from ? `–${g.to}` : ""}</p>
                {g.paras.map((p, i) => <p key={i} lang="ar" dir="rtl" className="lit-mukh-p">{p}</p>)}
              </div>
            ))}
            <p className="lit-src"><span className="lit-status" data-status="commentary">Commentary</span> · al-Mukhtaṣar fī al-Tafsīr, Markaz Tafsīr</p>
          </>))}
        </div>
      </aside>
    </div>
  );
}

/** The two-minute drill: the name and a clock; then the overview, and a grade. */
function Drill({ workspaceId, o, topics }: { workspaceId: string; o: Overview; topics: { id: string; name: string }[] }) {
  const router = useRouter();
  const [left, setLeft] = useState(120);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (revealed) return;
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [revealed]);
  const cardId = o.cardIds.surah_explain;

  async function grade(r: Rating) {
    if (cardId) {
      await fetch(`/api/workspaces/${workspaceId}/literacy/review`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId, rating: r, hinted: false, key: newKey() }),
      }).catch(() => {});
    }
    router.push(`/workspaces/${workspaceId}/literacy/study/quran`);
  }

  const f = o.fields;
  return (
    <div className="lit-session">
      <p className="lit-k">Two-minute drill</p>
      <h1 className="lit-ask">Explain Sūrat {o.surah.name}, aloud.</h1>
      <p className="lit-lede">Its purpose, its themes, its shape, and an āyah or two that carry it.</p>
      {!revealed ? (<>
        <p className="lit-clock" data-up={left === 0 ? "true" : undefined} aria-live="polite">
          {left === 0 ? "Two minutes." : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
        </p>
        <div className="lit-row"><button type="button" className="lit-primary" autoFocus onClick={() => setRevealed(true)}>Show my overview</button></div>
      </>) : (
        <div className="lit-answer">
          {f.objective && <div className="lit-mine"><p className="lit-k">Central objective</p><p>{f.objective}</p></div>}
          {o.themes.length > 0 && <div className="lit-mine"><p className="lit-k">Themes</p><p>{o.themes.map((id) => topics.find((t) => t.id === id)?.name).filter(Boolean).join(", ")}</p></div>}
          {(f.structure ?? []).length > 0 && <div className="lit-mine"><p className="lit-k">Divisions</p><p>{f.structure!.map((d) => `${d.from}–${d.to}: ${d.label}`).join("\n")}</p></div>}
          {(f.keyAyat ?? []).length > 0 && <div className="lit-mine"><p className="lit-k">Key āyāt</p><p>{f.keyAyat!.map((k) => `${o.surah.n}:${k.ayah}${k.note ? `: ${k.note}` : ""}`).join("\n")}</p></div>}
          <p className="lit-hint">How much of that did you say?</p>
          <GradeBar box={0} onGrade={(r) => void grade(r)} label={() => ""} />
        </div>
      )}
    </div>
  );
}
