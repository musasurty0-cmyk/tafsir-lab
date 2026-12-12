"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck, Check, Plus } from "lucide-react";
import { api } from "./hooks";

/** Add / remove (hand-saved words only, after a confirm) and bookmark, without leaving the page. */
export default function WordActions({ itemId, inVocab, origin, bookmarked }: { itemId: string; inVocab: boolean; origin: string | null; bookmarked: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (action: string) => {
    if (action === "remove" && !confirm("Take this word out of your vocabulary? Its review history is kept, and adding it again picks up where you left off.")) return;
    setBusy(true); setErr(null);
    try { await api("words", { action, itemId }); router.refresh(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="ac-row" style={{ flexWrap: "wrap", marginTop: 14 }}>
      {!inVocab && <button className="ac-btn ac-btn--sm" disabled={busy} onClick={() => run("add")}><Plus size={16} /> Add to my vocabulary</button>}
      {inVocab && <span className="ac-row" style={{ gap: 6, color: "var(--a-green)", fontWeight: 600 }}><Check size={18} /> In your vocabulary{origin === "lesson" ? " (from a lesson)" : ""}</span>}
      {inVocab && <button className="ac-btn ac-btn--quiet ac-btn--sm" disabled={busy} onClick={() => run(bookmarked ? "unbookmark" : "bookmark")} aria-pressed={bookmarked}>{bookmarked ? <BookmarkCheck size={16} /> : <Bookmark size={16} />} {bookmarked ? "Bookmarked" : "Bookmark"}</button>}
      {inVocab && origin === "manual" && <button className="ac-link" disabled={busy} onClick={() => run("remove")}>Remove</button>}
      {err && <p className="ac-error" role="alert" style={{ width: "100%" }}>{err}</p>}
    </div>
  );
}
