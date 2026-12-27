"use client";

/**
 * An answer: revealed as it is written, its citations opening the passage and
 * its verse numbers opening the verse.
 *
 * Markdown is parsed in lib/lab-markdown; a [n] with no passage behind it is
 * marked rather than drawn as though it were real, because that is the one
 * failure a reader cannot catch unaided.
 */
import { Fragment, useState } from "react";
import { Check, Copy, FilePlus2, RotateCcw } from "lucide-react";
import { parseBlocks, mostlyArabic, type Block, type Inline } from "@/lib/lab-markdown";
import { splitVerseRefs, type VerseRef } from "@/lib/verse-refs";
import { useTypedText } from "@/lib/use-typed-text";
import { answerForCopy, type CiteRef, type Turn } from "@/lib/lab-chat";
import LabSources, { sourceCount, sourceRowId } from "./LabSources";
import LabVerse from "./LabVerse";

/** What closes a clause, and so must not start a line of its own. */
const CLOSERS = /^[.,;:!?)\]”’»…]+/;

function Words({ kids, cites, onCite, onVerse }: {
  kids: Inline[]; cites: CiteRef[]; onCite: (n: number) => void; onVerse: (v: VerseRef) => void;
}) {
  /* A line may break after a button, which left a full stop alone on the next
     one. So the closing marks after a button are kept with it. */
  const held = (key: number, button: React.ReactNode, marks: string) =>
    marks ? <span key={key} className="lab-keep">{button}{marks}</span> : <Fragment key={key}>{button}</Fragment>;
  const plain = (text: string) => {
    const pieces = splitVerseRefs(text);
    return pieces.map((p, i) => {
      if (typeof p === "string") return <Fragment key={i}>{i > 0 ? p.replace(CLOSERS, "") : p}</Fragment>;
      const next = pieces[i + 1];
      return held(i,
        <button type="button" className="lab-ref" title="Show the verse" onClick={() => onVerse(p)}>{p.label}</button>,
        typeof next === "string" ? next.match(CLOSERS)?.[0] ?? "" : "");
    });
  };
  const marksAfter = (i: number) => {
    const next = kids[i + 1];
    return next?.t === "text" ? next.v.match(CLOSERS)?.[0] ?? "" : "";
  };
  return kids.map((n, i) => {
    switch (n.t) {
      case "text":   return <Fragment key={i}>{plain(kids[i - 1]?.t === "cite" ? n.v.replace(CLOSERS, "") : n.v)}</Fragment>;
      case "strong": return <strong key={i}>{plain(n.v)}</strong>;
      case "em":     return <em key={i}>{plain(n.v)}</em>;
      case "code":   return <code key={i}>{n.v}</code>;
      case "cite": {
        const c = cites.find((x) => x.n === n.n);
        if (!c) return held(i, <span className="as-cite as-cite--bad" title="No such passage was found">{n.n}</span>, marksAfter(i));
        const name = `${c.sourceName}${c.verseKey ? `, on ${c.verseKey}` : ""}`;
        return held(i, c.text
          ? <button type="button" className="as-cite" title={name}
                    aria-label={`Source ${n.n}: ${name}`} onClick={() => onCite(n.n)}>{n.n}</button>
          : <span className="as-cite" title={name}>{n.n}</span>, marksAfter(i));
      }
    }
  });
}

export default function LabAnswer({ turn, onRetry, onAddToNotes }: {
  turn: Turn;
  /** Only the last answer can be asked again. */
  onRetry?: () => void;
  /** False when there was nowhere to put it. */
  onAddToNotes?: () => boolean;
}) {
  const shown = useTypedText(turn.text, turn.running);
  /* The caret outlives `running`: the stream closes before the last buffered
     letters are typed, and losing it mid-word looks like the answer was cut. */
  const typing = turn.running || shown.length < turn.text.length;
  const [done, setDone] = useState<"copied" | "added" | null>(null);
  const [sources, setSources] = useState(false);
  const [verse, setVerse] = useState<{ block: number; ref: VerseRef } | null>(null);

  const say = (what: "copied" | "added") => {
    setDone(what);
    setTimeout(() => setDone(null), 1600);
  };
  const openCite = (n: number) => {
    setSources(true);
    // The list may only now be opening, so wait for it to be on the page.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const row = document.getElementById(sourceRowId(turn.id, n));
      if (!(row instanceof HTMLDetailsElement)) return;
      row.open = true;
      row.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }));
  };

  const block = (b: Block, i: number) => {
    const words = (kids: Inline[]) => (
      <Words kids={kids} cites={turn.cites} onCite={openCite}
             onVerse={(ref) => setVerse((v) => (v?.block === i && v.ref.label === ref.label ? null : { block: i, ref }))} />
    );
    const dir = (kids: Inline[]) => (mostlyArabic(kids) ? "rtl" as const : undefined);
    switch (b.t) {
      case "h": {
        const Tag = (`h${b.level}`) as "h3" | "h4" | "h5";
        return <Tag>{words(b.kids)}</Tag>;
      }
      case "ul": return <ul>{b.items.map((it, j) => <li key={j} dir={dir(it)}>{words(it)}</li>)}</ul>;
      case "ol": return <ol>{b.items.map((it, j) => <li key={j} dir={dir(it)}>{words(it)}</li>)}</ol>;
      default:   return <p dir={dir(b.kids)}>{words(b.kids)}</p>;
    }
  };
  const count = sourceCount(turn);

  return (
    <>
      <div className="lab-answer" data-typing={typing || undefined}>
        {parseBlocks(shown).map((b, i) => (
          <Fragment key={i}>
            {block(b, i)}
            {verse?.block === i && (
              <LabVerse key={verse.ref.label} verse={verse.ref} onClose={() => setVerse(null)} />
            )}
          </Fragment>
        ))}
      </div>
      {!typing && (
        <>
          {turn.warning && <p className="lab-note">{turn.warning}</p>}
          <div className="lab-tools">
            <button type="button" className="lab-tool" title="Copy" aria-label="Copy answer"
                    onClick={() => { navigator.clipboard.writeText(answerForCopy(turn)).then(() => say("copied"), () => {}); }}>
              {done === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
            </button>
            {onAddToNotes && (
              <button type="button" className="lab-tool" title="Add to notes" aria-label="Add answer to notes"
                      onClick={() => { if (onAddToNotes()) say("added"); }}>
                {done === "added" ? <Check size={16} aria-hidden /> : <FilePlus2 size={16} aria-hidden />}
              </button>
            )}
            {onRetry && (
              <button type="button" className="lab-tool" title="Answer again" aria-label="Answer again" onClick={onRetry}>
                <RotateCcw size={16} aria-hidden />
              </button>
            )}
            {count > 0 && (
              <button type="button" className="lab-tool lab-tool--sources" aria-expanded={sources}
                      onClick={() => setSources((v) => !v)}>
                {count === 1 ? "1 source" : `${count} sources`}
              </button>
            )}
            <span className="sr-only" role="status">{done === "copied" ? "Copied" : done === "added" ? "Added to your notes" : ""}</span>
          </div>
          {sources && <LabSources turn={turn} />}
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
