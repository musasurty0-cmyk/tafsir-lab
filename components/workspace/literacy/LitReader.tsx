"use client";

/**
 * Reading mode: one hadith at a time, Arabic first, built for reading 50 to
 * 75 a week. Continue is one tap (or Space): it records the hadith as read,
 * once, and moves on. Nothing else is asked for.
 *
 * Only for what the reader wants to keep: "Save for review" (to know it) or
 * "Memorise" (to know it by heart), each one tap, then an optional topic and
 * meaning in their own words. The chain of narrators is shown smaller than
 * the words themselves, which are what is memorised.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { typingInField } from "./LitShell";
import { LEVEL_LABEL } from "@/lib/literacy/levels";
import LitTopicPicker from "./LitTopicPicker";

interface Reading {
  book: { id: string; title: string; titleAr: string; total: number };
  index: number;
  hadith: { ref: string; id: number; n: number; sanad: string; matn: string; grade: string; url: string; part: string; chapter: string; chapterKey: string };
  prev: number | null; next: number | null;
  read: boolean; intent: string | null; level: string | null;
  meaning: string; topic: string; weekRead: number;
}

const AIMS: { id: string; label: string }[] = [
  { id: "familiar", label: "Know it" }, { id: "recall", label: "Recall it" }, { id: "memorised", label: "Memorise" },
];

export default function LitReader({ workspaceId, initial, weekTarget }: { workspaceId: string; initial: Reading; weekTarget: string | null }) {
  const [r, setR] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [studying, setStudying] = useState(!!initial.intent);
  const [topic, setTopic] = useState(initial.topic || initial.hadith.chapter.replace(/^باب\s*/, ""));
  const [meaning, setMeaning] = useState(initial.meaning);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/workspaces/${workspaceId}/literacy`;

  const go = useCallback(async (at: number) => {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`${base}/books/${r.book.id}/read?at=${at}`);
      const d = await res.json() as Reading & { error?: string };
      if (!res.ok) { setError(d.error ?? "That didn’t load."); return; }
      setR(d); setStudying(!!d.intent); setNote(null);
      setTopic(d.topic || d.hadith.chapter.replace(/^باب\s*/, "")); setMeaning(d.meaning);
      window.history.replaceState(null, "", `?at=${d.hadith.id}`);
      window.scrollTo({ top: 0 });
    } catch { setError("You seem to be offline."); }
    finally { setBusy(false); }
  }, [base, r.book.id]);

  const cont = useCallback(async () => {
    if (busy) return;
    if (!r.read) {
      fetch(`${base}/books/${r.book.id}/read`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: r.hadith.ref }) })
        .catch(() => {});
    }
    if (r.next != null) await go(r.next);
    else setNote("That is the end of the book.");
  }, [busy, r, base, go]);

  async function aim(intent: string) {
    setError(null);
    const res = await fetch(`${base}/intent`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: r.hadith.ref, intent }),
    });
    if (!res.ok) { setError("That wasn’t saved."); return; }
    setR({ ...r, intent, read: true });
    setStudying(true);
    setNote(intent === "memorised" ? "Saved to memorise. It will come back in review." : "Saved. It will come back in review.");
  }

  async function saveNotes() {
    const res = await fetch(`${base}/meaning`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: r.hadith.ref, topic, meaning }),
    });
    setNote(res.ok ? "Kept." : null);
    if (!res.ok) setError("That wasn’t saved.");
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (typingInField(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " " || e.key === "ArrowRight") { e.preventDefault(); void cont(); }
      else if (e.key === "ArrowLeft" && r.prev != null) { e.preventDefault(); void go(r.prev); }
      else if ((e.key === "s" || e.key === "S") && !r.intent) { e.preventDefault(); void aim("familiar"); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const h = r.hadith;
  return (
    <div className="lit-reader">
      <p className="lit-k">
        <Link href={`/workspaces/${workspaceId}/literacy/study/${r.book.id}`} className="lit-back">‹ {r.book.title}</Link>
        <span className="lit-reader-count"> · {r.weekRead} read this week{weekTarget ? ` of ${weekTarget}` : ""}</span>
      </p>
      <p className="lit-reader-where" lang="ar" dir="rtl">{h.part} · {h.chapter}</p>

      <article className="lit-hadith" aria-busy={busy}>
        {h.sanad && <p className="lit-sanad" lang="ar" dir="rtl">{h.sanad}</p>}
        <p className="lit-ar lit-matn" lang="ar" dir="rtl">{h.matn}</p>
        <p className="lit-src">
          <span className="lit-status" data-status="primary">Primary text</span> · {r.book.title} {h.n}
          {h.grade ? <> · {h.grade}</> : r.book.id !== "riyad" ? <> · No grading in this edition</> : null}
          {h.url && <> · <a href={h.url} target="_blank" rel="noopener noreferrer">Read in English on sunnah.com <ExternalLink size={11} aria-hidden /></a></>}
          {r.level && r.level !== "encountered" && <> · {LEVEL_LABEL[r.level]}</>}
        </p>
      </article>

      <div className="lit-reader-actions">
        <button type="button" className="lit-primary" disabled={busy} onClick={() => void cont()}>Continue</button>
        {!r.intent ? (<>
          <button type="button" className="lit-soft" onClick={() => void aim("familiar")}>Save for review</button>
          <button type="button" className="lit-soft" onClick={() => void aim("memorised")}>Memorise</button>
        </>) : (
          <button type="button" className="lit-link-btn" onClick={() => setStudying(!studying)}>{studying ? "Hide notes" : "Notes"}</button>
        )}
        <span className="lit-spacer" />
        {r.prev != null && <button type="button" className="lit-link-btn" onClick={() => void go(r.prev!)}>‹ Previous</button>}
        <span className="lit-hint lit-reader-pos">{r.index + 1} of {r.book.total}</span>
      </div>
      {note && <p className="lit-hint" role="status">{note}</p>}
      {error && <p className="lit-error" role="alert">{error}</p>}

      {studying && r.intent && (
        <section className="lit-study-panel">
          <div className="lit-seg" role="radiogroup" aria-label="Aim">
            {AIMS.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={r.intent === a.id} className="lit-seg-btn" onClick={() => void aim(a.id)}>{a.label}</button>
            ))}
          </div>
          <label className="lit-field"><span>Topic <em className="lit-optional">what you would ask for it by</em></span>
            <input className="lit-input" value={topic} maxLength={200} dir="auto" onChange={(e) => setTopic(e.target.value)} onBlur={() => void saveNotes()} />
          </label>
          <label className="lit-field"><span>Its meaning <em className="lit-optional">in your own words, optional</em></span>
            <textarea className="lit-input lit-area" rows={2} value={meaning} maxLength={4000} dir="auto" onChange={(e) => setMeaning(e.target.value)} onBlur={() => void saveNotes()} />
          </label>
          <LitTopicPicker key={h.ref} workspaceId={workspaceId} refKey={h.ref} />
        </section>
      )}
      <p className="lit-hint lit-keys">Space or → to continue · ← back · S to save</p>
    </div>
  );
}
