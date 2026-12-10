"use client";

/**
 * Notes, drawn from the blocks lib/alevel/notes/parse.ts makes on the server
 * (their text is already HTML, maths included). Checks and choices answer
 * straight away; worked examples reveal one step at a time; widgets are the
 * interactives in ./widgets.
 */

import "katex/dist/katex.min.css";
import { useState } from "react";
import { AlertTriangle, BookMarked, Brain, Check, ChevronDown, Lightbulb, PenLine, Target, X } from "lucide-react";
import { check } from "@/lib/alevel/check";
import type { Block } from "@/lib/alevel/notes/parse";
import Widget from "./widgets";

const H = ({ html, as: As = "span", className }: { html: string; as?: "span" | "p" | "h3" | "li" | "td" | "th"; className?: string }) =>
  <As className={className} dangerouslySetInnerHTML={{ __html: html }} />;

const BOX = {
  tip: { label: "Tip", Icon: Lightbulb },
  exam: { label: "In the exam", Icon: Target },
  mistake: { label: "Common mistake", Icon: AlertTriangle },
  key: { label: "Definition", Icon: BookMarked },
  example: { label: "Example", Icon: PenLine },
  remember: { label: "Remember", Icon: Brain },
} as const;

export default function NoteBlocks({ blocks, workspaceId }: { blocks: Block[]; workspaceId: string }) {
  return <div className="ax-notes">{blocks.map((b, i) => <One key={i} b={b} workspaceId={workspaceId} />)}</div>;
}

function One({ b, workspaceId }: { b: Block; workspaceId: string }) {
  switch (b.t) {
    case "p": return <H as="p" html={b.html} />;
    case "h": return <H as="h3" className="ax-notes-h" html={b.html} />;
    case "ul": return <ul className="ax-notes-ul">{b.items.map((x, i) => <H key={i} as="li" html={x} />)}</ul>;
    case "ol": return <ol className="ax-notes-ol">{b.items.map((x, i) => <H key={i} as="li" html={x} />)}</ol>;
    case "math": return <div className="ax-notes-math" dangerouslySetInnerHTML={{ __html: b.html }} />;
    case "table": return (
      <div className="ax-notes-tablewrap">
        <table className="ax-table ax-notes-table">
          <thead><tr>{b.head.map((h, i) => <H key={i} as="th" html={h} />)}</tr></thead>
          <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <H key={j} as="td" html={c} />)}</tr>)}</tbody>
        </table>
      </div>
    );
    case "box": {
      const { label, Icon } = BOX[b.kind];
      return (
        <aside className="ax-box" data-kind={b.kind}>
          <p className="ax-box-t"><Icon size={15} aria-hidden /> {b.title ? <span dangerouslySetInnerHTML={{ __html: b.title }} /> : label}</p>
          <NoteBlocks blocks={b.body} workspaceId={workspaceId} />
        </aside>
      );
    }
    case "widget": return (
      <figure className="ax-widget">
        <Widget name={b.name} props={b.props} workspaceId={workspaceId} />
        {b.caption && <figcaption dangerouslySetInnerHTML={{ __html: b.caption }} />}
      </figure>
    );
    case "check": return <CheckBlock b={b} workspaceId={workspaceId} />;
    case "choose": return <ChooseBlock b={b} workspaceId={workspaceId} />;
    case "steps": return <StepsBlock b={b} workspaceId={workspaceId} />;
  }
}

function CheckBlock({ b, workspaceId }: { b: Extract<Block, { t: "check" }>; workspaceId: string }) {
  const [v, setV] = useState("");
  const [r, setR] = useState<"correct" | "wrong" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  function go(e: React.FormEvent) {
    e.preventDefault();
    const out = check(v, b.expected);
    if (out.result === "unreadable") { setNote(out.note ?? "Type just the answer, e.g. 2.5 or -891."); setR(null); return; }
    setNote(out.note ?? null); setR(out.result);
  }
  return (
    <section className="ax-q" data-r={r ?? undefined}>
      <p className="ax-q-k">Quick check</p>
      <NoteBlocks blocks={b.question} workspaceId={workspaceId} />
      <form className="ax-row" onSubmit={go}>
        <input className="ax-input ax-q-in" value={v} onChange={(e) => { setV(e.target.value); setR(null); }} aria-label="Your answer" placeholder="Your answer" />
        <button type="submit" className="ax-btn ax-btn--ink" disabled={!v.trim()}>Check</button>
        {r !== "correct" && <button type="button" className="ax-quiet" onClick={() => setShown(!shown)}>{shown ? "Hide the working" : "Show the working"}</button>}
      </form>
      {r && <p className="ax-q-r">{r === "correct" ? <><Check size={15} aria-hidden /> Right.</> : <><X size={15} aria-hidden /> Not quite. Have another go, or look at the working.</>}</p>}
      {note && <p className="ax-note">{note}</p>}
      {(r === "correct" || shown) && b.explain.length > 0 && <div className="ax-q-ex"><NoteBlocks blocks={b.explain} workspaceId={workspaceId} /></div>}
    </section>
  );
}

function ChooseBlock({ b, workspaceId }: { b: Extract<Block, { t: "choose" }>; workspaceId: string }) {
  const [pick, setPick] = useState<number | null>(null);
  const right = pick != null && b.options[pick].right;
  return (
    <section className="ax-q" data-r={pick == null ? undefined : right ? "correct" : "wrong"}>
      <p className="ax-q-k">Quick check</p>
      <NoteBlocks blocks={b.question} workspaceId={workspaceId} />
      <div className="ax-q-opts" role="radiogroup">
        {b.options.map((o, i) => (
          <button key={i} type="button" role="radio" aria-checked={pick === i} className="ax-q-opt"
            data-state={pick == null ? undefined : o.right && (pick === i || right) ? "right" : pick === i ? "wrong" : undefined}
            onClick={() => setPick(i)} dangerouslySetInnerHTML={{ __html: o.html }} />
        ))}
      </div>
      {pick != null && <p className="ax-q-r">{right ? <><Check size={15} aria-hidden /> Right.</> : <><X size={15} aria-hidden /> Not that one. Try again.</>}</p>}
      {right && b.explain.length > 0 && <div className="ax-q-ex"><NoteBlocks blocks={b.explain} workspaceId={workspaceId} /></div>}
    </section>
  );
}

function StepsBlock({ b, workspaceId }: { b: Extract<Block, { t: "steps" }>; workspaceId: string }) {
  const [n, setN] = useState(1);
  return (
    <section className="ax-steps">
      <p className="ax-q-k">{b.title ? <span dangerouslySetInnerHTML={{ __html: b.title }} /> : "Worked example"}</p>
      <ol className="ax-steps-list">
        {b.steps.slice(0, n).map((s, i) => <li key={i} className="ax-step" data-first={i === 0 || undefined}><NoteBlocks blocks={s} workspaceId={workspaceId} /></li>)}
      </ol>
      {n < b.steps.length
        ? <div className="ax-row"><button type="button" className="ax-btn ax-btn--c" onClick={() => setN(n + 1)}><ChevronDown size={15} aria-hidden /> {n === 1 ? "Start" : "Next step"}</button>
            <button type="button" className="ax-quiet" onClick={() => setN(b.steps.length)}>Show all</button></div>
        : null}
    </section>
  );
}
