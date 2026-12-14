"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { api } from "./hooks";

/** Before a session: how many, which way round, scheduled or practice. */
export default function ReviewStart({ due, total, bookmarked, direction, size, nextLesson, topics, autoStart = false }: {
  autoStart?: boolean; due: number; total: number; bookmarked: number; direction: "ar-en" | "en-ar"; size: number; nextLesson: string | null; topics: { n: number; count: number }[];
}) {
  const router = useRouter();
  const [dir, setDir] = useState(direction);
  const [n, setN] = useState(size);
  const [mode, setMode] = useState<"scheduled" | "practice">(due > 0 ? "scheduled" : "practice");
  const [scope, setScope] = useState<"all" | "bookmarked" | `t${number}`>("all");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (): Promise<boolean> => {
    setBusy(true); setErr(null);
    try {
      const r = await api<{ session: { id: string } | null; reason?: string }>("review/start", {
        mode, size: n, direction: dir, ...(scope === "bookmarked" ? { bookmarked: true } : scope.startsWith("t") ? { topic: Number(scope.slice(1)) } : {}),
      });
      if (!r.session) { setErr(r.reason === "none_due" ? "Nothing in that set is due. Try practice instead." : "No words in that set yet."); setBusy(false); return false; }
      router.refresh();
      return true;
    } catch (e) { setErr((e as Error).message); setBusy(false); return false; }
  };
  // "Review Flashcards" goes straight into the cards, as in the reference; the custom button keeps this screen
  const auto = useRef(autoStart && total > 0);
  const [starting, setStarting] = useState(autoStart && total > 0);
  useEffect(() => { if (auto.current) { auto.current = false; void go().then((ok) => { if (!ok) setStarting(false); }); } });
  if (starting) return <div className="ac-page" aria-busy="true" />;
  if (total === 0) return (
    <div className="ac-page">
      <header className="ac-top"><Link transitionTypes={["nav-back"]} href="/arabic/bank" className="ac-circle" aria-label="Back"><ChevronLeft /></Link><div className="ac-top__title"><b>Review</b></div><span /></header>
      <div className="ac-empty"><h2>No words to review yet.</h2><p>Words join your reviews when you finish a lesson, or when you tap + on a word while reading.</p>
        {nextLesson && <Link className="ac-btn" href={`/arabic/lessons/${nextLesson}`}>Go to your next lesson</Link>}</div>
    </div>
  );
  return (
    <div className="ac-page">
      <header className="ac-top"><Link transitionTypes={["nav-back"]} href="/arabic/bank" className="ac-circle" aria-label="Back"><ChevronLeft /></Link><div className="ac-top__title"><b>Review</b></div><span /></header>
      <h1 className="ac-h1">{due > 0 ? `${due} ${due === 1 ? "word is" : "words are"} due` : "You are up to date"}</h1>
      <p className="ac-sub">{due > 0 ? "Oldest first, in batches. Each grade sets when the word comes back (FSRS)." : "Nothing is due right now. You can still practise; practice does not change the schedule."}</p>

      <div className="ac-eyebrow">Mode</div>
      <div className="ac-seg-ctl" role="tablist">
        <button role="tab" aria-selected={mode === "scheduled"} onClick={() => setMode("scheduled")} disabled={due === 0}>Due reviews</button>
        <button role="tab" aria-selected={mode === "practice"} onClick={() => setMode("practice")}>Practice</button>
      </div>
      <div className="ac-eyebrow">How many</div>
      <div className="ac-seg-ctl" role="tablist">
        {[10, 20, 0].map((x) => <button key={x} role="tab" aria-selected={n === x} onClick={() => setN(x)}>{x === 0 ? "All" : x}</button>)}
      </div>
      <div className="ac-eyebrow">Direction</div>
      <div className="ac-seg-ctl" role="tablist">
        <button role="tab" aria-selected={dir === "ar-en"} onClick={() => setDir("ar-en")}>Arabic → English</button>
        <button role="tab" aria-selected={dir === "en-ar"} onClick={() => setDir("en-ar")}>English → Arabic</button>
      </div>
      {dir === "en-ar" && <p className="ac-muted" style={{ fontSize: 13.5 }}>English to Arabic grades the same card as the other way round; it is one word, not two.</p>}
      <div className="ac-eyebrow">Which words</div>
      <select className="ac-select" style={{ width: "100%" }} value={scope} onChange={(e) => setScope(e.target.value as typeof scope)} aria-label="Which words">
        <option value="all">All my words</option>
        {bookmarked > 0 && <option value="bookmarked">Bookmarked ({bookmarked})</option>}
        {topics.map((t) => <option key={t.n} value={`t${t.n}`}>Topic {t.n} ({t.count})</option>)}
      </select>
      {err && <p className="ac-error" role="alert" style={{ marginTop: 14 }}>{err}</p>}
      <button className="ac-btn ac-btn--block" style={{ marginTop: 22 }} onClick={go} disabled={busy}>Start <ArrowRight size={20} /></button>
    </div>
  );
}
