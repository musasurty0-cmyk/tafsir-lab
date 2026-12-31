"use client";

/**
 * Drawing an answer on the board, when the question asked for a map of it. A
 * card rather than a link, because it is an offer to write on the reader's own
 * board and should say what it will do. The notes take cards only (LabAdd).
 */
import { useState } from "react";
import { Check, Network, X } from "lucide-react";
import { asksForBoard } from "@/lib/lab-intent";
import type { Turn } from "@/lib/lab-chat";

export interface OfferProps {
  /** Resolves false when nothing could be drawn, which is offered again. */
  onAddToBoard?: (markdown: string, question: string) => Promise<boolean>;
}

function Card({ icon, title, what, hint, action, done, busy, onApply, onDismiss }: {
  icon: React.ReactNode; title: string; what: string; hint: string; action: string;
  done: boolean; busy?: boolean; onApply: () => void; onDismiss: () => void;
}) {
  return (
    <div className="lab-act" data-done={done}>
      <div className="lab-act-head">{icon}{title}</div>
      <p className="lab-act-what">{what}</p>
      {!done && (
        <>
          <p className="lab-act-hint">{hint}</p>
          <div className="lab-act-row">
            <button type="button" className="lab-act-apply" disabled={busy} onClick={onApply}>
              <Check size={14} aria-hidden /> {action}
            </button>
            <button type="button" className="lab-act-x" aria-label="Dismiss" onClick={onDismiss}>
              <X size={14} aria-hidden />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function LabOffers({ turn, onAddToBoard }: OfferProps & { turn: Turn }) {
  const [state, setState] = useState<"applied" | "dismissed" | "working" | "failed" | null>(null);
  // Only once it is finished: half a paragraph is not worth filing.
  if (!turn.text || turn.running || state === "dismissed") return null;
  const done = state === "applied";

  if (!asksForBoard(turn.question) || !onAddToBoard) return null;
  return (
    <Card
      icon={<Network size={15} aria-hidden />} done={done} busy={state === "working"}
      title={done ? "Added to your whiteboard" : state === "working" ? "Drawing it…" : "Add to your whiteboard"}
      what="A mindmap of this answer, as movable boxes joined by arrows."
      hint={state === "failed"
        ? "That did not come back as a map. Try again?"
        : "Lands below what is already on the board. Everything stays editable."}
      action={state === "working" ? "Drawing…" : "Draw it"}
      onApply={async () => {
        setState("working");
        setState(await onAddToBoard(turn.text, turn.question) ? "applied" : "failed");
      }}
      onDismiss={() => setState("dismissed")}
    />
  );
}
