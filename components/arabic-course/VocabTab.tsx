"use client";
/** The bank's top bar (screen 25): the Vocabulary | Grammar control centred, search on the right. */
import { useState } from "react";
import Link from "next/link";
import { Search, ListFilter } from "lucide-react";
import VocabBank from "./VocabBank";
import type { WordRow } from "@/lib/services/arabic-course/learner";
import type { WordStatus } from "@/lib/arabic-course/fsrs";

export function BankTabs({ grammar, right }: { grammar: boolean; right?: React.ReactNode }) {
  const tab = (on: boolean) => ({ display: "grid", placeItems: "center", height: 46, padding: "0 22px", borderRadius: 999, fontWeight: 600, ...(on ? { background: "var(--a-card-3)", color: "var(--a-ink)" } : { color: "var(--a-ink-2)" }) });
  return (
    <div style={{ display: "grid", gridTemplateColumns: "56px 1fr 56px", alignItems: "center" }}>
      <span />
      <div style={{ justifySelf: "center" }} className="ac-seg-ctl" role="tablist" aria-label="Bank">
        <Link role="tab" aria-selected={!grammar} href="/arabic/bank" style={tab(!grammar)}>Vocabulary</Link>
        <Link role="tab" aria-selected={grammar} href="/arabic/bank?tab=grammar" style={tab(grammar)}>Grammar</Link>
      </div>
      <span style={{ justifySelf: "end" }}>{right}</span>
    </div>
  );
}

export default function VocabTab({ words, counts }: { words: WordRow[]; counts: Record<WordStatus, number> & { total: number } }) {
  const [searching, setSearching] = useState(false);
  return (
    <div className="ac-page">
      <BankTabs grammar={false} right={<button className="ac-circle" style={{ width: 52, height: 52 }} aria-label="Search and filter your words" aria-expanded={searching} onClick={() => setSearching((s) => !s)}><Search /></button>} />
      <h1 className="ac-h1" style={{ marginTop: 22 }}>Vocabulary</h1>
      <VocabBank words={words} counts={counts} searching={searching} onCloseSearch={() => setSearching(false)} />
    </div>
  );
}
export { ListFilter };
