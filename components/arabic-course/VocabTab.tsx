"use client";
/** The vocabulary side of the bank (screen 25). The top bar is BankBar, in the bank layout. */
import { useEffect, useState } from "react";
import VocabBank from "./VocabBank";
import type { WordRow } from "@/lib/services/arabic-course/learner";
import type { WordStatus } from "@/lib/arabic-course/fsrs";

export default function VocabTab({ words, counts }: { words: WordRow[]; counts: Record<WordStatus, number> & { total: number } }) {
  const [searching, setSearching] = useState(false);
  // the search circle lives in the bank's shared top bar (BankBar)
  useEffect(() => {
    const on = () => setSearching((s) => !s);
    window.addEventListener("ac-bank-search", on);
    return () => window.removeEventListener("ac-bank-search", on);
  }, []);
  return (
    <div className="ac-page ac-page--flush">
      <h1 className="ac-h1" style={{ marginTop: 14 }}>Vocabulary</h1>
      <VocabBank words={words} counts={counts} searching={searching} onCloseSearch={() => setSearching(false)} />
    </div>
  );
}
