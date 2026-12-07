"use client";

/**
 * A collection (an-Nawawī's Forty, the morning and evening adhkār): every
 * text, how well the reader means to know it, and what they have shown.
 *
 * "Place yourself" goes through the collection one text at a time with five
 * answers, one tap each, so 42 hadith take a few minutes and the review queue
 * starts from what is already known. A placement only sets the schedule; the
 * level shown beside each text is what review has demonstrated.
 */

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ExternalLink } from "lucide-react";
import { LEVEL_LABEL, INTENTS, type LitSubject } from "@/lib/literacy/levels";
import { PLACEMENTS, PLACEMENT_LABEL, type Placement } from "@/lib/literacy/placement";
import { opening } from "@/lib/literacy/words";
import LitTopicPicker from "./LitTopicPicker";

export interface Row {
  ref: string; n: number; title: string; arabic: string; english: string | null; source: string; link: string | null;
  when?: string; count?: number; sanad?: string; grade?: string;
  intent: string | null; placement: Placement | null; level: string | null; established: boolean; meaning: string; due: boolean;
}

interface Props {
  workspaceId: string;
  name: string;
  /** A chapter of a hadith book: rows are named by their opening words, not the (shared) chapter title. */
  book?: boolean;
  /** Name every row by its opening words (an occasion of Ḥiṣn al-Muslim). */
  openings?: boolean;
  title: string;
  subject: LitSubject;
  rows: Row[];
}

const AIM_LABEL: Record<string, string> = { familiar: "Familiar", recall: "Recall", memorised: "Memorise", understood: "Understand" };

export default function LitCollection({ workspaceId, name: _name, book = false, openings = false, title, subject, rows: initial }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [aim, setAim] = useState<string>("memorised");
  const [placing, setPlacing] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => ({
    aimed: rows.filter((r) => r.intent).length,
    memorised: rows.filter((r) => r.level === "memorised" || r.level === "practised").length,
    due: rows.filter((r) => r.due).length,
  }), [rows]);

  async function post(path: string, body: unknown) {
    setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!res.ok) { const d = await res.json().catch(() => ({})) as { error?: string }; setError(d.error ?? "That wasn’t saved."); return false; }
    return true;
  }

  async function setIntent(r: Row, intent: string | null, placement?: Placement, spread = 0) {
    if (!(await post("intent", { ref: r.ref, intent, placement, spread }))) return false;
    setRows((rs) => rs.map((x) => (x.ref === r.ref ? { ...x, intent, placement: placement ?? x.placement, level: x.level ?? "encountered" } : x)));
    return true;
  }

  async function place(p: Placement) {
    if (placing == null) return;
    const r = rows[placing];
    if (!(await setIntent(r, aim, p, placing))) return;
    if (placing + 1 >= rows.length) { setPlacing(null); router.refresh(); } else setPlacing(placing + 1);
  }

  async function saveMeaning(r: Row, meaning: string) {
    if (meaning.trim() === r.meaning.trim()) return;
    let resetCards = false;
    if (r.meaning.trim()) {
      const res = await fetch(`/api/workspaces/${workspaceId}/literacy/meaning?ref=${encodeURIComponent(r.ref)}`);
      const d = await res.json().catch(() => ({})) as { tested?: boolean };
      if (d.tested) resetCards = window.confirm("Does this change the answer? If it does, the meaning card starts again from here. Cancel keeps its progress (a spelling fix or an addition).");
    }
    if (await post("meaning", { ref: r.ref, meaning, resetCards })) {
      setRows((rs) => rs.map((x) => (x.ref === r.ref ? { ...x, meaning } : x)));
    }
  }

  // ── Placement, one text at a time ────────────────────────────────────
  if (placing != null) {
    const r = rows[placing];
    return (
      <div className="lit-place-pass">
        <p className="lit-k">{title} · {placing + 1} of {rows.length}</p>
        <h1 className={book && (openings || r.title === title) ? "lit-ask lit-ask-ar" : "lit-ask"} lang={book && (openings || r.title === title) ? "ar" : undefined} dir={book && (openings || r.title === title) ? "rtl" : undefined}>
          {book && (openings || r.title === title) ? `${r.n}` : r.title}
        </h1>
        <p className="lit-ar" lang="ar" dir="rtl">{opening(r.arabic, 24)}</p>
        <div className="lit-place-opts">
          {PLACEMENTS.map((p) => (
            <button key={p} type="button" className="lit-place-opt" onClick={() => void place(p)}>
              {subject === "dua" ? PLACEMENT_LABEL[p].replace("what it says", "what it means") : PLACEMENT_LABEL[p]}
            </button>
          ))}
        </div>
        {error && <p className="lit-error" role="alert">{error}</p>}
        <div className="lit-row">
          <button type="button" className="lit-link-btn" onClick={() => setPlacing(placing + 1 >= rows.length ? null : placing + 1)}>Skip</button>
          <button type="button" className="lit-link-btn" onClick={() => { setPlacing(null); router.refresh(); }}>Stop here</button>
        </div>
      </div>
    );
  }

  return (
    <div className="lit-collection">
      <h1 className={book ? "lit-h1 lit-ar-title" : "lit-h1"} lang={book ? "ar" : undefined} dir={book ? "rtl" : undefined}>{book ? title : `${title}.`}</h1>
      <p className="lit-lede">
        {counts.aimed ? `${counts.aimed} of ${rows.length} in your review` : `${rows.length} ${subject === "dua" ? "adhkār" : "hadith"}`}
        {counts.memorised ? ` · ${counts.memorised} memorised` : ""}
        {counts.due ? ` · ${counts.due} due` : ""}
      </p>

      <section className="lit-aim">
        <p className="lit-field-l">Aim for</p>
        <div className="lit-seg" role="radiogroup" aria-label="Aim for">
          {INTENTS[subject].map((k) => (
            <button key={k} type="button" role="radio" aria-checked={aim === k} className="lit-seg-btn" onClick={() => setAim(k)}>{AIM_LABEL[k]}</button>
          ))}
        </div>
        <button type="button" className="lit-primary" onClick={() => setPlacing(rows.findIndex((r) => !r.placement) >= 0 ? rows.findIndex((r) => !r.placement) : 0)}>
          {counts.aimed ? "Carry on placing" : "Place yourself"}
        </button>
        <p className="lit-hint">Go through them one at a time and say how well you know each. Review starts from there.</p>
      </section>

      {error && <p className="lit-error" role="alert">{error}</p>}

      <ul className="lit-list lit-texts">
        {rows.map((r) => {
          const isOpen = open === r.ref;
          return (
            <li key={r.ref} className="lit-text" data-open={isOpen ? "true" : undefined}>
              <button type="button" className="lit-text-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.ref)}>
                <span className="lit-text-n">{r.n}</span>
                {book && (openings || r.title === title)
                  ? <span className="lit-text-t lit-text-ar" lang="ar" dir="rtl">{opening(r.arabic, 8)}</span>
                  : <span className="lit-text-t">{r.title}</span>}
                <span className="lit-text-level" data-level={r.level ?? "none"}>
                  {r.level ? LEVEL_LABEL[r.level] : r.intent ? "Not yet" : ""}
                  {r.due && <i className="lit-dot" aria-label="due" />}
                </span>
                <ChevronDown size={16} aria-hidden className="lit-chev" />
              </button>
              {isOpen && (
                <div className="lit-text-body">
                  {r.sanad && <p className="lit-sanad" lang="ar" dir="rtl">{r.sanad}</p>}
                  <p className="lit-ar" lang="ar" dir="rtl">{r.arabic}</p>
                  {r.english && (
                    <details className="lit-tr">
                      <summary>Translation</summary>
                      <p>{r.english}</p>
                    </details>
                  )}
                  <p className="lit-src">
                    <span className="lit-status" data-status="primary">Primary text</span> · {r.source}
                    {r.count && r.count > 1 ? ` · ${r.count} times` : ""}
                    {r.link && <> · <a href={r.link} target="_blank" rel="noopener noreferrer">Read on sunnah.com <ExternalLink size={11} aria-hidden /></a></>}
                  </p>
                  <div className="lit-text-grid">
                    <label className="lit-field">
                      <span>Aim</span>
                      <select className="lit-input" value={r.intent ?? ""} onChange={(e) => void setIntent(r, e.target.value || null)}>
                        <option value="">Not in my review</option>
                        {INTENTS[subject].map((k) => <option key={k} value={k}>{AIM_LABEL[k]}</option>)}
                      </select>
                    </label>
                    <p className="lit-hint">
                      {r.placement ? `You said: ${PLACEMENT_LABEL[r.placement].toLowerCase()}. ` : ""}
                      {r.level ? `Shown in review: ${LEVEL_LABEL[r.level].toLowerCase()}${r.established ? ", and holding" : ""}.` : ""}
                    </p>
                  </div>
                  <LitTopicPicker workspaceId={workspaceId} refKey={r.ref} />
                  <label className="lit-field">
                    <span>Your meaning <em className="lit-optional">in your own words, if you want it on the card</em></span>
                    <textarea className="lit-input lit-area" defaultValue={r.meaning} rows={2} maxLength={4000}
                      onBlur={(e) => void saveMeaning(r, e.target.value)} />
                  </label>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
