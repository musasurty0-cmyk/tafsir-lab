/**
 * One question to Lab AI and what came back, shared by the docked panel and
 * the full page so the same conversation reads the same in both.
 */

import { tidyCites } from "@/lib/lab-markdown";

export interface Source {
  sourceName: string; verseKey: string;
  language?: string; text?: string;
  /** Set for a passage from Qaf; ours has only its name and verse. */
  book?: string; author?: string; at?: string;
  url?: string; printedUrl?: string;
  /** Which tafsīr of ours it is, so it can be put in a page as a card. */
  slug?: string;
  /** Just the report or lines that matter, where the passage is a whole page. */
  quote?: string;
}
export interface CiteRef extends Source { n: number }

export interface Turn {
  id:        string;
  question:  string;
  /** The last thing the server said it was doing. */
  step?:     { step: string; detail: string };
  cites:     CiteRef[];
  /** Found but not used. */
  others:    Source[];
  text:      string;
  /** Quoted word for word, when no model could write. */
  sentences: Source[];
  warning?:  string;
  note?:     string;
  error?:    string;
  /** Transcribed handwriting, when this turn read the board. */
  boardText?: string;
  /** It ran out of room, and can be gone on with. */
  more?:     boolean;
  /** Being gone on with, from this many characters. */
  from?:     number;
  running:   boolean;
}

export const newTurn = (question: string): Turn => ({
  id: crypto.randomUUID(), question, cites: [], others: [], text: "", sentences: [], running: true,
});

/** The reader pressed Stop, or left while it was writing. */
export const stopTurn = (t: Turn): Turn =>
  t.running ? { ...t, running: false, note: "Stopped.", more: t.from === t.text.length || undefined } : t;

/** Set to go on from the end of what is there. */
export const resumed = (t: Turn): Turn =>
  ({ ...t, running: true, more: undefined, from: t.text.length, note: undefined, error: undefined, step: undefined });

/** Nothing came of going on, so it can still be asked for. */
export const stillMore = (t: Turn): Turn =>
  t.from === t.text.length && !t.running ? { ...t, more: true } : t;

/** The conversation so far, so a follow-up has something to refer to. */
export function historyOf(turns: Turn[]) {
  return turns.flatMap((t) => {
    const a = t.text || t.sentences.map((s) => s.text).join(" ");
    return a
      ? [{ role: "user" as const, content: t.question }, { role: "assistant" as const, content: a }]
      : [];
  }).slice(-6);
}

/** One event from the server, applied to the turn it belongs to. */
export function applyEvent(t: Turn, ev: Record<string, unknown>): Turn {
  const next = { ...t };
  if (typeof ev.step === "string") next.step = { step: ev.step, detail: String(ev.detail ?? "") };
  if (ev.sources) next.others = (ev.sources as { others?: Source[] }).others ?? [];
  if (ev.answerStart) {
    next.cites = (ev.answerStart as { cites: CiteRef[] }).cites;
    next.text = "";
  }
  // Added rather than replaced: this is a piece, not the whole.
  if (typeof ev.token === "string") next.text = tidyCites(next.text + ev.token, next.cites.length);
  /* What was read off the board, kept apart from the answer: handwriting is
     misread, and only the reader can tell. */
  if (typeof ev.boardText === "string") next.boardText = ev.boardText;
  if (ev.answer) {
    next.sentences = (ev.answer as { sentences: Source[] }).sentences;
    next.text = "";
  }
  if (ev.answerEnd) {
    const end = ev.answerEnd as { warning?: string; text?: string; more?: boolean };
    next.more = end.more || undefined;
    next.from = undefined;
    if (end.warning) next.warning = end.warning;
    // The same answer, with its quotations put back as the books spell them.
    if (end.text) next.text = end.text;
  }
  if (ev.error) next.error = String(ev.error);
  if (ev.done) {
    next.running = false;
    if (typeof ev.note === "string") next.note = ev.note;
  }
  return next;
}

/** Read a reply to the end, handing over each change as it arrives. */
export async function followReply(
  res: Response | null, change: (fn: (t: Turn) => Turn) => void, signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) { change(stopTurn); return; }
  if (!res?.ok || !res.body) {
    /* The server's own words where it has any: a refused question is not an
       unreachable service. */
    let message = "Could not reach Lab AI. Check your connection and try again.";
    const said = await res?.json().then((j: { error?: unknown }) => j?.error, () => undefined);
    if (typeof said === "string" && said.trim()) message = said.trim();
    change((t) => ({ ...t, running: false, error: message }));
    return;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    // A chunk can split a line, so the remainder waits for its newline.
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        let ev: Record<string, unknown>;
        try { ev = JSON.parse(line); } catch { continue; }
        change((t) => applyEvent(t, ev));
      }
    }
  } catch {
    if (signal?.aborted) { change(stopTurn); return; }
    change((t) => ({ ...t, error: t.text ? undefined : "The connection dropped. Ask again.",
      note: t.text ? "The connection dropped, so this answer may be cut short." : t.note }));
  }
  change((t) => (t.running ? { ...t, running: false } : t));
}

/** An answer with the books it cites written out, for pasting elsewhere. */
export function answerForCopy(t: Turn): string {
  const used = t.cites.filter((c) => t.text.includes(`[${c.n}]`));
  const text = t.text.replace(/\*\*/g, "");
  return used.length
    ? `${text}\n\nSources\n${used.map((c) => `[${c.n}] ${c.sourceName}${c.verseKey ? `, on ${c.verseKey}` : ""}${c.url ? ` ${c.url}` : ""}`).join("\n")}`
    : text;
}

/**
 * Lab AI used to keep a 135 MB search model in the reader's browser. Nothing
 * uses it now, so hand the space back.
 */
export function dropOldModel(): void {
  try { void caches.delete("transformers-cache").catch(() => {}); } catch { /* no cache storage */ }
}
