"use client";

/**
 * Knowledge: what has been acquired, revisited and connected. In this first
 * slice it holds the inbox: everything captured, waiting to be dealt with.
 * Each line says where it stands as a source, so a hadith heard in a lecture
 * never reads as one checked against its collection.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2, RotateCcw } from "lucide-react";
import { CAPTURE_LABEL, STATUS_LABEL, type CaptureKind, type SourceStatus } from "@/lib/literacy/status";
import LitIndexSearch from "./LitIndexSearch";
import LitSortCapture from "./LitSortCapture";

export interface CaptureView {
  id: string; status: SourceStatus; createdAt: string; text: string; kind: CaptureKind | null; processed: boolean;
  resource: { id: string; title: string; unitLabel: string; unit: number | null } | null;
}

function when(iso: string) {
  const d = new Date(iso), now = new Date();
  const days = Math.floor((now.getTime() - d.getTime()) / 86_400_000);
  if (days < 1 && d.getDate() === now.getDate()) return "Today";
  if (days < 2) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export default function LitKnowledge({ workspaceId, captures: initial, showingDone }: { workspaceId: string; captures: CaptureView[]; showingDone: boolean }) {
  const router = useRouter();
  const [captures, setCaptures] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [sorting, setSorting] = useState<string | null>(null);

  async function patch(c: CaptureView, body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/captures/${c.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!res.ok) { setError("That wasn’t saved. Try again."); return false; }
    return true;
  }

  async function done(c: CaptureView) {
    const processed = !c.processed;
    if (!(await patch(c, { processed }))) return;
    setCaptures((cs) => (showingDone ? cs.map((x) => (x.id === c.id ? { ...x, processed } : x)) : cs.filter((x) => x.id !== c.id)));
    router.refresh();
  }

  async function remove(c: CaptureView) {
    if (!window.confirm("Delete this capture? It can’t be brought back.")) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/literacy/captures/${c.id}`, { method: "DELETE" });
    if (!res.ok) { setError("That wasn’t deleted. Try again."); return; }
    setCaptures((cs) => cs.filter((x) => x.id !== c.id));
    router.refresh();
  }

  const open = captures.filter((c) => !c.processed).length;

  return (
    <div className="lit-knowledge">
      <h1 className="lit-h1">Knowledge.</h1>
      <p className="lit-lede">Everything you have studied, by theme and situation, and what you have captured.</p>
      <LitIndexSearch workspaceId={workspaceId} />

      <div className="lit-tiles">
        <a href={`/workspaces/${workspaceId}/literacy/knowledge/people`} className="lit-tile">
          <p className="lit-k">People</p>
          <p className="lit-tile-t">The Companions and others</p>
          <p className="lit-tile-m">Who they were, why they matter, and where they appear.</p>
        </a>
        <a href={`/workspaces/${workspaceId}/literacy/knowledge/themes`} className="lit-tile">
          <p className="lit-k">Qurʾān</p>
          <p className="lit-tile-t">Themes</p>
          <p className="lit-tile-m">What the Qurʾān says about a subject, and its āyāt.</p>
        </a>
        <a href={`/workspaces/${workspaceId}/literacy/knowledge/narratives`} className="lit-tile">
          <p className="lit-k">Qurʾān</p>
          <p className="lit-tile-t">Stories</p>
          <p className="lit-tile-m">Where each story is told, and what each telling brings out.</p>
        </a>
        <a href={`/workspaces/${workspaceId}/literacy/study/seerah`} className="lit-tile">
          <p className="lit-k">Seerah</p>
          <p className="lit-tile-t">The timeline</p>
          <p className="lit-tile-m">Everything you have written, in order.</p>
        </a>
      </div>

      <div className="lit-section-head">
        <h2 className="lit-h2">Inbox{open ? <span className="lit-count">{open}</span> : null}</h2>
        <a className="lit-more" href={showingDone ? "?" : "?done=1"}>{showingDone ? "Hide what’s done" : "Show what’s done"}</a>
      </div>

      {captures.length === 0 ? (
        <p className="lit-empty">Nothing waiting. Press C anywhere in this workspace to capture a hadith, a name or a question in one line.</p>
      ) : (
        <ul className="lit-list">
          {captures.map((c) => (
            <li key={c.id} className="lit-cap" data-done={c.processed ? "true" : undefined}>
              <div className="lit-cap-main">
                <p className="lit-cap-t" dir="auto">{c.text}</p>
                <p className="lit-cap-m">
                  {c.kind && <span>{CAPTURE_LABEL[c.kind]}</span>}
                  <span className="lit-status" data-status={c.status}>{STATUS_LABEL[c.status]}</span>
                  {c.resource && <span>{c.resource.title}{c.resource.unit ? `, ${c.resource.unitLabel.toLowerCase()} ${c.resource.unit}` : ""}</span>}
                  <span>{when(c.createdAt)}</span>
                </p>
              </div>
              <div className="lit-cap-actions">
                {!c.processed && (
                  <button type="button" className="lit-link-btn" aria-expanded={sorting === c.id} onClick={() => setSorting(sorting === c.id ? null : c.id)}>Sort it</button>
                )}
                <button type="button" className="lit-icon-btn" onClick={() => void done(c)} title={c.processed ? "Back to the inbox" : "Done with it"} aria-label={c.processed ? "Back to the inbox" : "Done with it"}>
                  {c.processed ? <RotateCcw size={15} aria-hidden /> : <Check size={15} aria-hidden />}
                </button>
                <button type="button" className="lit-icon-btn" onClick={() => void remove(c)} title="Delete" aria-label="Delete">
                  <Trash2 size={15} aria-hidden />
                </button>
              </div>
              {sorting === c.id && (
                <LitSortCapture workspaceId={workspaceId} id={c.id} text={c.text} kind={c.kind}
                  onDone={() => { setSorting(null); setCaptures((cs) => (showingDone ? cs.map((x) => (x.id === c.id ? { ...x, processed: true, status: "primary" as SourceStatus } : x)) : cs.filter((x) => x.id !== c.id))); router.refresh(); }} />
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="lit-error" role="alert">{error}</p>}
    </div>
  );
}
