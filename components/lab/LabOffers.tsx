"use client";

/**
 * What can be done with an answer, when the question asked for it: put it into
 * the notes, or draw it on the board. A card rather than a link, because it is
 * an offer to write into the reader's own page and should say what it will do.
 */
import { useState } from "react";
import { Check, FilePlus2, Network, X } from "lucide-react";
import { asksForBoard, asksForNotes } from "@/lib/lab-intent";
import { labMarkdownToTiptap } from "@/lib/lab-to-tiptap";
import type { CiteRef, Turn } from "@/lib/lab-chat";

export interface OfferProps {
  /** Absent when there is no document to add to (canvas and board modes). */
  onAddToEditor?: (
    markdown: string, cites: { n: number; sourceName: string; verseKey: string }[],
  ) => boolean;
  /** Resolves false when nothing could be drawn, which is offered again. */
  onAddToBoard?: (markdown: string, question: string) => Promise<boolean>;
}

/**
 * What Apply would actually insert, in one line.
 *
 * The reader is about to let something write into their document, so the offer
 * should say what — counted off the same conversion the button runs, not
 * guessed from the markdown, so the description cannot drift from the result.
 */
function describeInsert(text: string, cites: CiteRef[]): string {
  const nodes = labMarkdownToTiptap(text, (n) => {
    const c = cites.find((x) => x.n === n);
    return c ? `${c.sourceName} ${c.verseKey}`.trim() : null;
  });
  const paras = nodes.filter((n) => n.type === "paragraph").length;
  const heads = nodes.filter((n) => n.type === "heading").length;
  const lists = nodes.filter((n) => n.type.endsWith("List")).length;

  const bits: string[] = [];
  if (heads) bits.push(`${heads} heading${heads === 1 ? "" : "s"}`);
  if (paras) bits.push(`${paras} paragraph${paras === 1 ? "" : "s"}`);
  if (lists) bits.push(`${lists} list${lists === 1 ? "" : "s"}`);
  const shape = bits.length ? bits.join(", ") : "the answer";

  const sourced = new Set(cites.map((c) => c.sourceName)).size;
  return sourced
    ? `${shape}, with citations to ${sourced} source${sourced === 1 ? "" : "s"}.`
    : `${shape}.`;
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

export default function LabOffers({ turn, onAddToEditor, onAddToBoard }: OfferProps & { turn: Turn }) {
  const [state, setState] = useState<"applied" | "dismissed" | "working" | "failed" | null>(null);
  // Only once it is finished: half a paragraph is not worth filing.
  if (!turn.text || turn.running || state === "dismissed") return null;
  const done = state === "applied";

  if (asksForBoard(turn.question)) {
    if (!onAddToBoard) return null;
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
  if (!asksForNotes(turn.question) || !onAddToEditor) return null;
  return (
    <Card
      icon={<FilePlus2 size={15} aria-hidden />} done={done}
      title={done ? "Added to your notes" : "Add to your notes"}
      what={describeInsert(turn.text, turn.cites)}
      hint="Goes in where your cursor is. Undo with Ctrl + Z."
      action="Apply"
      onApply={() => { if (onAddToEditor(turn.text, turn.cites)) setState("applied"); }}
      onDismiss={() => setState("dismissed")}
    />
  );
}
