"use client";
/**
 * Rich text from course content, rendered as React nodes only (never HTML):
 *   [هٰذَا] or [هٰذَا|this]  an inline Arabic chip
 *   **bold**  *italic*
 */
import { Fragment, type ReactNode } from "react";

export default function Rich({ text, onWord }: { text: string; onWord?: (ar: string) => void }) {
  return <>{parse(text, onWord)}</>;
}

export function parse(text: string, onWord?: (ar: string) => void): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]|]+)(?:\|([^\]]*))?\]|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0, k = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<Fragment key={k++}>{text.slice(last, m.index)}</Fragment>);
    if (m[1] !== undefined) {
      const ar = m[1], gloss = m[2];
      out.push(onWord
        ? <button key={k++} type="button" className="ar-inline" lang="ar" dir="rtl" title={gloss} onClick={() => onWord(ar)}>{ar}</button>
        : <span key={k++} className="ar-inline" lang="ar" dir="rtl" title={gloss}>{ar}</span>);
    } else if (m[3] !== undefined) out.push(<strong key={k++}>{m[3]}</strong>);
    else if (m[4] !== undefined) out.push(<em key={k++}>{m[4]}</em>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(<Fragment key={k++}>{text.slice(last)}</Fragment>);
  return out;
}

/** Plain text of a Rich string (for aria labels and comparisons). */
export const plain = (s: string) => s.replace(/\[([^\]|]+)(\|[^\]]*)?\]/g, "$1").replace(/\*\*?/g, "");
