"use client";

/**
 * Quick capture: one line, kept, back to the lecture.
 *
 * Built for several in a row: Enter keeps the line and clears the box for the
 * next, so three things from a lecture take seconds, not a form each. What it
 * is (a hadith, a person…) is optional, and so is the resource it came from;
 * both can be settled later in the inbox. A hadith, duʿāʾ or āyah heard in a
 * lecture is kept as "Not yet checked" until it is matched to its source.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDismissable } from "@/lib/use-dismissable";
import { CAPTURE_KINDS, CAPTURE_LABEL, type CaptureKind } from "@/lib/literacy/status";

export interface CaptureResource { id: string; title: string; unitLabel: string; done: number }

interface Props {
  workspaceId: string;
  resources: CaptureResource[];
  resourceId: string | null;
  onClose: () => void;
  onSaved: (n: number) => void;
}

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export default function LitCapture({ workspaceId, resources, resourceId, onClose, onSaved }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<CaptureKind | null>(null);
  const [from, setFrom] = useState<string>(resourceId ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kept, setKept] = useState<string[]>([]);
  /* One key per line, made when the line starts and kept through retries, so
     pressing Enter twice on a slow connection keeps it once. */
  const key = useRef(newKey());

  useEffect(() => { const t = window.setTimeout(() => input.current?.focus({ preventScroll: true }), 60); return () => window.clearTimeout(t); }, []);

  function close() {
    if (kept.length) { onSaved(kept.length); router.refresh(); }
    onClose();
  }
  useDismissable(close);

  async function save() {
    const t = text.trim();
    if (!t || saving) return;
    setSaving(true); setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/literacy/captures`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: key.current, text: t, kind, resourceId: from || null }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({})) as { error?: string };
        setError(d.error ?? "That wasn’t kept. Try again.");
        return;
      }
      setKept((k) => [...k, t]);
      setText(""); setKind(null);
      key.current = newKey();
      input.current?.focus();
    } catch {
      setError("You seem to be offline. Try again in a moment.");
    } finally { setSaving(false); }
  }

  const src = resources.find((r) => r.id === from);

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="lit-sheet" role="dialog" aria-modal="true" aria-labelledby="lit-cap-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="lit-cap-title" className="lit-sheet-title">Capture</h2>
        <p className="lit-sheet-sub">One line is enough. Sort it out later in Knowledge.</p>

        <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <input
            ref={input}
            className="lit-input lit-cap-input"
            dir="auto"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="A hadith mentioned, a name, a question…"
            maxLength={1000}
            aria-label="What to capture"
          />

          <div className="lit-chips" role="group" aria-label="What it is (optional)">
            {CAPTURE_KINDS.map((k) => (
              <button
                key={k} type="button" className="lit-chip" aria-pressed={kind === k}
                onClick={() => setKind(kind === k ? null : k)}
              >
                {CAPTURE_LABEL[k]}
              </button>
            ))}
          </div>

          <label className="lit-field">
            <span>From</span>
            <select className="lit-input" value={from} onChange={(e) => setFrom(e.target.value)}>
              <option value="">Nowhere in particular</option>
              {resources.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </label>
          {src && src.done > 0 && <p className="lit-hint">Filed under {src.unitLabel.toLowerCase()} {src.done}.</p>}
          {(kind === "hadith" || kind === "dua" || kind === "ayah") && (
            <p className="lit-hint">Kept as not yet checked until you match it to its source.</p>
          )}
          {error && <p className="lit-error" role="alert">{error}</p>}

          {kept.length > 0 && (
            <ul className="lit-kept" aria-label="Kept so far">
              {kept.map((k, i) => <li key={i} dir="auto">{k}</li>)}
            </ul>
          )}

          <div className="lit-sheet-actions">
            <button type="button" className="lit-link-btn" onClick={close}>{kept.length ? "Done" : "Cancel"}</button>
            <button type="submit" className="lit-primary" disabled={!text.trim() || saving}>
              {saving ? "Keeping…" : "Keep"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
