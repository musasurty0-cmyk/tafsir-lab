"use client";
/** The bank's top bar (screen 25): the Vocabulary | Grammar control centred, search on the right. */
import { useState } from "react";
import Link from "next/link";
import { Search, ListFilter } from "lucide-react";
import VocabBank from "./VocabBank";
import type { WordRow } from "@/lib/services/arabic-course/learner";
import type { WordStatus } from "@/lib/arabic-course/fsrs";

export function BankTabs({ grammar, right }: { grammar: boolean; right?: React.ReactNode }) {
  const tab = (on: boolean) => ({ display: "grid", placeItems: "center", height: 42, minWidth: 97, padding: "0 16px", borderRadius: 999, fontWeight: 500, fontSize: 14.5, color: "var(--a-ink)", background: on ? "var(--a-seg-on)" : "transparent", transition: "background .3s cubic-bezier(.32,.72,0,1)" });
  return (
    <div style={{ display: "grid", gridTemplateColumns: "47px 1fr 47px", alignItems: "center" }}>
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
      <BankTabs grammar={false} right={<button className="ac-circle" style={{ width: 47, height: 47 }} aria-label="Search and filter your words" aria-expanded={searching} onClick={() => setSearching((s) => !s)}><Search /></button>} />
      <h1 className="ac-h1" style={{ marginTop: 14 }}>Vocabulary</h1>
      <VocabBank words={words} counts={counts} searching={searching} onCloseSearch={() => setSearching(false)} />
    </div>
  );
}
export { ListFilter };
