"use client";

/**
 * The books an answer used, under the answer.
 *
 * Only what was cited is listed straight away. Each row opens to the passage as
 * the book has it, so a claim can be checked without leaving the page, with
 * links to the same passage on Qaf and to its printed page.
 */
import { ChevronRight } from "lucide-react";
import type { CiteRef, Source, Turn } from "@/lib/lab-chat";

export const sourceRowId = (turnId: string, n: number) => `src-${turnId}-${n}`;

/** Open a citation's row and bring it into view. */
export function openSource(turnId: string, n: number) {
  const row = document.getElementById(sourceRowId(turnId, n));
  if (!(row instanceof HTMLDetailsElement)) return;
  row.open = true;
  row.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function Row({ s, id, n }: { s: Source; id?: string; n?: number }) {
  const under = s.book
    ? [s.author, s.at].filter(Boolean).join(", ")
    : s.verseKey ? `On ${s.verseKey}` : "";
  return (
    <details id={id} className="src-row">
      <summary>
        {n !== undefined && <span className="src-n">{n}</span>}
        <span className="src-name">
          <strong>{s.book ?? s.sourceName}</strong>
          {under && <span>{under}</span>}
        </span>
        <ChevronRight size={15} aria-hidden className="src-chev" />
      </summary>
      <div className="src-open">
        <p className="src-text" lang={s.language} dir={s.language === "ar" ? "rtl" : "ltr"}>{s.text}</p>
        {(s.url || s.printedUrl) && (
          <span className="src-links">
            {s.url && <a href={s.url} target="_blank" rel="noopener noreferrer">Open in Qaf<ChevronRight size={13} aria-hidden /></a>}
            {s.printedUrl && <a href={s.printedUrl} target="_blank" rel="noopener noreferrer">Printed page<ChevronRight size={13} aria-hidden /></a>}
          </span>
        )}
      </div>
    </details>
  );
}

export default function LabSources({ turn }: { turn: Turn }) {
  const cited = (c: CiteRef) => turn.text.includes(`[${c.n}]`);
  const used = turn.cites.filter((c) => c.text && cited(c));
  /* With nothing cited there is still something to read. */
  const rest: Source[] = [...turn.cites.filter((c) => c.text && !cited(c)), ...turn.others.filter((o) => o.text)];
  if (!used.length && !rest.length) return null;
  return (
    <section className="src" aria-label="Sources">
      {used.length > 0 && <p className="src-head">Sources</p>}
      {used.map((c) => <Row key={c.n} s={c} n={c.n} id={sourceRowId(turn.id, c.n)} />)}
      {rest.length > 0 && (
        <details className="src-more">
          <summary>{used.length ? `${rest.length} more passages on this` : `${rest.length} passages on this`}</summary>
          {rest.map((s, i) => <Row key={i} s={s} />)}
        </details>
      )}
    </section>
  );
}
