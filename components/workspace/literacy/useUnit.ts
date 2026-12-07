"use client";

/**
 * Mark a resource's next unit done, or take the last one back: one action,
 * safe to retry. Each press gets its own key, and the same key is reused if
 * the press has to be retried, so a slow network never counts it twice.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";

export interface LitResource {
  id: string; kind: string; title: string; url: string | null; subject: string;
  unitLabel: string; units: number | null; done: number; finishedAt: string | null; lastAt: string | null;
}

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function useUnit(workspaceId: string, onChange: (r: LitResource) => void) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function mark(r: LitResource, delta: 1 | -1) {
    if (busy) return;
    setBusy(r.id); setError(null);
    const key = newKey();
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(`/api/workspaces/${workspaceId}/literacy/resources/${r.id}/unit`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ delta, key }),
        });
        const d = await res.json().catch(() => ({})) as { resource?: LitResource; error?: string };
        if (!res.ok || !d.resource) { setError(d.error ?? "That wasn’t saved. Try again."); break; }
        onChange(d.resource);
        /* The capture sheet files under the unit just done: refresh what the
           shell knows, or it says "chapter 2" a moment after chapter 3. */
        router.refresh();
        break;
      } catch {
        if (attempt === 2) setError("You seem to be offline. Try again in a moment.");
        else await new Promise((ok) => setTimeout(ok, 800 * (attempt + 1)));
      }
    }
    setBusy(null);
  }

  return { mark, busy, error };
}

/** "Lecture 9 of 30", "Chapter 3", "Finished". */
export function progressLabel(r: LitResource): string {
  if (r.finishedAt) return "Finished";
  if (r.done === 0) return r.units ? `${r.units} ${r.unitLabel.toLowerCase()}s` : "Not started";
  return r.units ? `${r.unitLabel} ${r.done} of ${r.units}` : `${r.unitLabel} ${r.done}`;
}

/** The next unit's name, for the button that marks it: "Lecture 10". */
export function nextUnit(r: LitResource): string {
  return r.kind === "lecture" ? "Lecture" : `${r.unitLabel} ${r.done + 1}`;
}
