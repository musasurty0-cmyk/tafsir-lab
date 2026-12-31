"use client";

/**
 * What an edit would do to the page, before it is done. Counted off the same
 * code that makes it, and what would go is listed in the reader's own words,
 * because "13 paragraphs removed" is not enough to agree to.
 */
import { useMemo, useState } from "react";
import { Check, FilePen, Undo2, X } from "lucide-react";
import { buildEdit, type Block, type Json, type Kind, type Outcome, type PageEdit } from "@/lib/page-edit/edit";
import type { PageEditing } from "@/components/workspace/editor/pageEditing";

export interface Proposal { before: Json[]; edit: PageEdit; editing: PageEditing }

const NAMES: Partial<Record<Kind, [string, string]>> = {
  heading: ["heading", "headings"], text: ["paragraph", "paragraphs"], list: ["list", "lists"], quote: ["quotation", "quotations"],
  table: ["table", "tables"], card: ["āyah card", "āyah cards"], tafsir: ["tafsīr passage", "tafsīr passages"], other: ["block", "blocks"],
};
const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;
const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const tally = (blocks: Block[]) => {
  const n = new Map<Kind, number>();
  for (const b of blocks) n.set(b.kind, (n.get(b.kind) ?? 0) + 1);
  return listed([...n].map(([k, c]) => count(c, NAMES[k] ?? NAMES.other!)));
};

export function whatItDoes(out: Outcome): string[] {
  const lines: string[] = [];
  if (out.cards) lines.push(`${count(out.cards, NAMES.card!)}${out.replaced ? ` in place of ${count(out.replaced, ["quoted passage", "quoted passages"])}` : ""}.`);
  if (out.headed) lines.push(`${count(out.headed, ["line", "lines"])} made into ${out.headed === 1 ? "a heading" : "headings"}.`);
  if (out.moved) lines.push(`${count(out.moved, ["block", "blocks"])} moved.`);
  if (out.removed.length) lines.push(`${tally(out.removed)} removed.`);
  if (out.left.heading && (out.removed.length || out.replaced)) lines.push(`${count(out.left.heading, NAMES.heading!)} kept.`);
  return lines.length ? lines : ["Empty lines tidied."];
}

export default function LabEdit({ proposal, onDone }: { proposal: Proposal; onDone: (said: string) => void }) {
  const { before, edit, editing } = proposal;
  const out = useMemo(() => buildEdit(before, edit), [before, edit]);
  const [state, setState] = useState<"ready" | "made" | "undone" | "stale" | "kept" | "dismissed">("ready");
  const lines = useMemo(() => whatItDoes(out), [out]);

  if (state === "dismissed") return <p className="lab-note">Nothing was changed.</p>;
  if (!out.changed) return <p className="lab-note">The page is already like that, so there is nothing to change.</p>;
  const made = state === "made" || state === "kept";
  return (
    <div className="lab-act" data-done={made || undefined}>
      <div className="lab-act-head"><FilePen size={15} aria-hidden />
        {made ? "Page changed" : state === "undone" ? "Put back as it was" : "Change this page"}</div>
      {state !== "undone" && lines.map((l) => <p key={l} className="lab-act-what">{l}</p>)}
      {state === "ready" && edit.unsure.length > 0 && out.cards > 0 && (
        <p className="lab-act-hint">{count(edit.unsure.length, ["passage is", "passages are"])} word for word in more than one place in the Qurʾān. Check {edit.unsure.length === 1 ? "that card" : "those cards"}.</p>
      )}
      {state === "ready" && out.removed.length > 0 && (
        <details className="lab-goes">
          <summary>See what would go</summary>
          <ul>{out.removed.map((b, i) => <li key={i} dir="auto">{b.text ? b.text.slice(0, 140) : NAMES[b.kind]?.[0] ?? "block"}{b.text.length > 140 ? "…" : ""}</li>)}</ul>
        </details>
      )}
      {state === "stale" && <p className="lab-act-hint">The page has changed since you asked. Ask again, so that nothing new is lost.</p>}
      {state === "kept" && <p className="lab-act-hint">The page has been written on since, so use Ctrl + Z to step back.</p>}
      {state === "ready" && (
        <>
          <p className="lab-act-hint">Everyone on this page will see it. You can undo it until you leave the page.</p>
          <div className="lab-act-row">
            <button type="button" className="lab-act-apply" onClick={() => {
              if (!editing.apply(before, edit)) { setState("stale"); return; }
              setState("made");
              onDone(`Changed the page. ${lines.join(" ")}`);
            }}><Check size={14} aria-hidden /> Apply</button>
            <button type="button" className="lab-act-x" aria-label="Dismiss" onClick={() => setState("dismissed")}><X size={14} aria-hidden /></button>
          </div>
        </>
      )}
      {state === "made" && (
        <div className="lab-act-row">
          <button type="button" className="lab-again" onClick={() => {
            if (editing.undo()) { setState("undone"); onDone("Changed the page, then put it back."); } else setState("kept");
          }}><Undo2 size={14} aria-hidden /> Undo</button>
        </div>
      )}
    </div>
  );
}
