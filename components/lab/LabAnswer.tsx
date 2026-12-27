"use client";

/**
 * An answer: revealed as it is written, with its citations as buttons that open
 * the passage below. One component for the docked panel and the full page.
 *
 * Markdown is parsed in lib/lab-markdown; a [n] with no passage behind it is
 * marked rather than drawn as though it were real, because that is the one
 * failure a reader cannot catch unaided.
 */
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { parseBlocks, mostlyArabic, type Inline } from "@/lib/lab-markdown";
import { useTypedText } from "@/lib/use-typed-text";
import { answerForCopy, type CiteRef, type Turn } from "@/lib/lab-chat";
import LabSources, { openSource } from "./LabSources";

function render(text: string, cites: CiteRef[], turnId: string): React.ReactNode[] {
  const by = new Map(cites.map((c) => [c.n, c]));
  const k = { i: 0 };
  const dir = (kids: Inline[]) => (mostlyArabic(kids) ? "rtl" as const : undefined);
  const inline = (kids: Inline[]) => kids.map((n) => {
    switch (n.t) {
      case "text":   return <span key={k.i++}>{n.v}</span>;
      case "strong": return <strong key={k.i++}>{n.v}</strong>;
      case "em":     return <em key={k.i++}>{n.v}</em>;
      case "code":   return <code key={k.i++}>{n.v}</code>;
      case "cite": {
        const c = by.get(n.n);
        if (!c) return <span key={k.i++} className="as-cite as-cite--bad" title="No such passage was found">{n.n}</span>;
        const name = `${c.sourceName}${c.verseKey ? `, on ${c.verseKey}` : ""}`;
        return c.text
          ? <button key={k.i++} type="button" className="as-cite" title={name}
                    aria-label={`Source ${n.n}: ${name}`} onClick={() => openSource(turnId, n.n)}>{n.n}</button>
          : <span key={k.i++} className="as-cite" title={name}>{n.n}</span>;
      }
    }
  });
  return parseBlocks(text).map((b) => {
    switch (b.t) {
      case "h": {
        const Tag = (`h${b.level}`) as "h3" | "h4" | "h5";
        return <Tag key={k.i++}>{inline(b.kids)}</Tag>;
      }
      case "ul": return <ul key={k.i++}>{b.items.map((it) => <li key={k.i++} dir={dir(it)}>{inline(it)}</li>)}</ul>;
      case "ol": return <ol key={k.i++}>{b.items.map((it) => <li key={k.i++} dir={dir(it)}>{inline(it)}</li>)}</ol>;
      default:   return <p key={k.i++} dir={dir(b.kids)}>{inline(b.kids)}</p>;
    }
  });
}

export default function LabAnswer({ turn }: { turn: Turn }) {
  const shown = useTypedText(turn.text, turn.running);
  /* The caret outlives `running`: the stream closes before the last buffered
     letters are typed, and losing it mid-word looks like the answer was cut. */
  const typing = turn.running || shown.length < turn.text.length;
  const [copied, setCopied] = useState(false);

  return (
    <>
      <div className="lab-bubble lab-answer">
        {render(shown, turn.cites, turn.id)}
        {typing && <span className="as-caret" aria-hidden />}
      </div>
      {!typing && (
        <>
          {turn.warning && <p className="lab-note">{turn.warning}</p>}
          <LabSources turn={turn} />
          <button
            type="button" className="lab-copy"
            onClick={() => {
              navigator.clipboard.writeText(answerForCopy(turn)).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }, () => {});
            }}
          >
            {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
        </>
      )}
    </>
  );
}

/** Quoted word for word, when no model could write. */
export function LabQuotes({ turn }: { turn: Turn }) {
  return (
    <div className="lab-quotes">
      {turn.sentences.map((s, i) => (
        <blockquote key={i}>
          <p dir="auto" className="src-text">{s.text}</p>
          <cite>{s.sourceName}{s.verseKey ? `, on ${s.verseKey}` : ""}</cite>
        </blockquote>
      ))}
      <LabSources turn={turn} />
    </div>
  );
}
