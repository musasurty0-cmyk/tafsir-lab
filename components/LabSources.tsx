"use client";

/**
 * The books an answer in the docked panel used, under the answer.
 *
 * Only what was cited. Each row opens to the passage as the book has it, so a
 * reader can check the claim without leaving the page, with links to the same
 * passage on Qaf and to its printed page.
 */
import { ChevronRight } from "lucide-react";

export interface CiteRef {
  n: number; sourceName: string; verseKey: string;
  language?: string; text?: string; url?: string; printedUrl?: string;
}

/** The two ways out to the book itself. Shared with the full page. */
export function SourceLinks({ url, printedUrl }: { url?: string; printedUrl?: string }) {
  if (!url && !printedUrl) return null;
  return (
    <span className="src-links">
      {url && <a href={url} target="_blank" rel="noopener noreferrer">Open in Qaf<ChevronRight size={13} aria-hidden /></a>}
      {printedUrl && <a href={printedUrl} target="_blank" rel="noopener noreferrer">Printed page<ChevronRight size={13} aria-hidden /></a>}
    </span>
  );
}

export const sourceRowId = (turnId: string, n: number) => `src-${turnId}-${n}`;

/** Open a citation's row and bring it into view. */
export function openSource(turnId: string, n: number) {
  const row = document.getElementById(sourceRowId(turnId, n));
  if (!row) return;
  if (row instanceof HTMLDetailsElement) row.open = true;
  row.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

export default function LabSources({ turnId, text, cites }: {
  turnId: string; text: string; cites: CiteRef[];
}) {
  const used = cites.filter((c) => c.text && text.includes(`[${c.n}]`));
  if (!used.length) return null;
  return (
    <section className="src" aria-label="Sources">
      <p className="src-head">Sources</p>
      {used.map((c) => (
        <details key={c.n} id={sourceRowId(turnId, c.n)} className="src-row">
          <summary>
            <span className="as-passage-n">{c.n}</span>
            <span className="src-name">{c.sourceName}{c.verseKey ? `, on ${c.verseKey}` : ""}</span>
            <ChevronRight size={14} aria-hidden className="src-chev" />
          </summary>
          <div className="src-open">
            <p className="src-text" lang={c.language} dir={c.language === "ar" ? "rtl" : "ltr"}>{c.text}</p>
            <SourceLinks url={c.url} printedUrl={c.printedUrl} />
          </div>
        </details>
      ))}
    </section>
  );
}
