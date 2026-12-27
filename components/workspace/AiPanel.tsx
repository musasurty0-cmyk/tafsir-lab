"use client";

/**
 * Lab AI — the assistant, docked beside what you are reading.
 *
 * The point of it living here rather than on its own page is context. It knows
 * which sūrah and page you have open and what you have selected, so "what are
 * the main themes here?" has a referent, and it searches your own notes as
 * well as the tafsīr — the two things a standalone chat box cannot do.
 *
 * Laid out as a conversation, not a results page: your message sits in a
 * bubble on the right, the answer arrives on the left behind an avatar, and
 * the retrieval trace collapses into a single line you can open. The earlier
 * version put the trace, the answer and the passages in three equal stacked
 * slabs, which read as a report rather than a reply.
 *
 * Notes are retrieved and cited as "Your note", never as a source. A reader's
 * half-formed thought must not acquire a commentary's authority by appearing
 * in the same numbered list.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp, X, SquarePen, ChevronDown, AlertCircle,
  Search, BookOpen, FilePlus2, Check, Network, ScanLine,
} from "lucide-react";
import ThinkingOrb from "@/components/ThinkingOrb";
import { orbForStep, labelForStep } from "@/lib/orb-state";
import { useOverlayMotion } from "@/lib/use-overlay-motion";
import { useDismissable } from "@/lib/use-dismissable";
import { parseBlocks, type Inline } from "@/lib/lab-markdown";
import { embedQuery, prefetch } from "@/lib/tafsir/browser-embed";
import { useTypedText } from "@/lib/use-typed-text";
import { asksForNotes, asksForBoard, asksToReadBoard } from "@/lib/lab-intent";
import { labMarkdownToTiptap } from "@/lib/lab-to-tiptap";
import { mostlyArabic } from "@/lib/lab-markdown";
import LabSources, { openSource, type CiteRef } from "@/components/LabSources";

interface Step { step: string; detail: string; state?: string }

/** The last thing the pipeline told us it was doing. */
function lastStep(t: { steps: Step[] }): string | undefined {
  return t.steps.length ? t.steps[t.steps.length - 1].step : undefined;
}
interface HitRef { sourceName: string; verseKey: string; via: string; rank: number }

interface Turn {
  id: string;
  question: string;
  steps: Step[];
  hits: HitRef[];
  cites: CiteRef[];
  text: string;
  sentences: { text: string; sourceName: string; verseKey: string }[];
  warning?: string;
  note?: string;
  error?: string;
  /** Transcribed handwriting, when this turn read the board. */
  boardText?: string;
  running: boolean;
  openTrace: boolean;
}

/* Enough to scroll back through, bounded so a long session cannot fill a
   browser's storage quota with text nobody will read again. */
const KEEP_TURNS = 20;

/* And a ceiling on how many pages keep a conversation at all. One key per page
   ever opened grows without limit — a reader with hundreds of pages would
   eventually hit the storage quota, at which point saving throws and
   conversations stop being kept, silently. Oldest thread goes first. */
const KEEP_CHATS = 12;
const CHAT_PREFIX = "tl-lab-chat:";

/** Stored shape. `at` exists so the oldest can be identified for eviction. */
interface StoredChat { at: number; turns: Turn[] }

/* Passages are kept with the newest few answers only. They are most of the
   weight of a thread, and storage is shared with ink waiting to be sent. */
const KEEP_PASSAGES = 5;

function lighter(turns: Turn[]): Turn[] {
  return turns.map((t, i) => i >= turns.length - KEEP_PASSAGES ? t : {
    ...t, cites: t.cites.map(({ n, sourceName, verseKey }) => ({ n, sourceName, verseKey })),
  });
}

function evictOldChats(keep: string) {
  try {
    const rows: { key: string; at: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(CHAT_PREFIX) || key === keep) continue;
      let at = 0;
      try {
        const parsed = JSON.parse(localStorage.getItem(key) ?? "null");
        // A bare array is the older shape and has no timestamp; treat it as
        // ancient so it is evicted before anything written since.
        at = Array.isArray(parsed) ? 0 : Number(parsed?.at ?? 0);
      } catch { at = 0; }
      rows.push({ key, at });
    }
    rows.sort((a, b) => a.at - b.at);
    for (const r of rows.slice(0, Math.max(0, rows.length - (KEEP_CHATS - 1)))) {
      localStorage.removeItem(r.key);
    }
  } catch { /* private mode — nothing was being stored anyway */ }
}

interface Props {
  workspaceId: string;
  pageId:      string | null;
  surahNumber: number;
  surahName:   string;
  /**
   * Put an answer into the page as notes. Absent when there is nothing to
   * add to — the canvas and board modes have no document — and the control
   * is hidden rather than shown failing.
   */
  onAddToEditor?: (
    markdown: string,
    cites: { n: number; sourceName: string; verseKey: string }[],
  ) => boolean;
  /**
   * Draw an answer onto this page's whiteboard as a mindmap. Async because it
   * asks the model for a tree and then creates real board content; resolves
   * false when nothing could be drawn, which the card reports as a retry
   * rather than as breakage.
   */
  onAddToBoard?: (markdown: string, question: string) => Promise<boolean>;
  onClose:     () => void;
}

/* ── Markdown ──────────────────────────────────────────────────────────────
   Parsed in lib/lab-markdown (pure, tested without a DOM); this half only
   turns the resulting data into elements, and resolves each citation against
   the passages that were actually retrieved. A number with no passage behind
   it is marked rather than rendered as though it were real — that is the one
   failure a reader cannot catch unaided. */

function renderInline(
  kids: Inline[], cites: Map<number, CiteRef>, k: { i: number }, turnId: string,
) {
  return kids.map((n) => {
    switch (n.t) {
      case "text":   return <span key={k.i++}>{n.v}</span>;
      case "strong": return <strong key={k.i++}>{n.v}</strong>;
      case "em":     return <em key={k.i++}>{n.v}</em>;
      case "code":   return <code key={k.i++}>{n.v}</code>;
      case "cite": {
        const c = cites.get(n.n);
        const name = c && `${c.sourceName}${c.verseKey ? `, on ${c.verseKey}` : ""}`;
        return c
          ? c.text
            ? <button key={k.i++} type="button" className="as-cite" title={name}
                      aria-label={`Source ${n.n}: ${name}`}
                      onClick={() => openSource(turnId, n.n)}>{n.n}</button>
            : <span key={k.i++} className="as-cite" title={name}>{n.n}</span>
          : <span key={k.i++} className="as-cite as-cite--bad"
                  title="No such passage was retrieved">[{n.n}]</span>;
      }
    }
  });
}

/**
 * What Apply would actually insert, in one line.
 *
 * The reader is about to let something write into their document, so the offer
 * should say what — counted off the same conversion the button runs, not
 * guessed from the markdown, so the description cannot drift from the result.
 */
function describeInsert(text: string, cites: CiteRef[]): string {
  const nodes = labMarkdownToTiptap(text, (n) => {
    const c = cites.find((x) => x.n === n);
    return c ? `${c.sourceName} ${c.verseKey}`.trim() : null;
  });
  const paras = nodes.filter((n) => n.type === "paragraph").length;
  const heads = nodes.filter((n) => n.type === "heading").length;
  const lists = nodes.filter((n) => n.type.endsWith("List")).length;

  const bits: string[] = [];
  if (heads) bits.push(`${heads} heading${heads === 1 ? "" : "s"}`);
  if (paras) bits.push(`${paras} paragraph${paras === 1 ? "" : "s"}`);
  if (lists) bits.push(`${lists} list${lists === 1 ? "" : "s"}`);
  const shape = bits.length ? bits.join(", ") : "the answer";

  const sourced = new Set(cites.map((c) => c.sourceName)).size;
  return sourced
    ? `${shape}, with citations to ${sourced} source${sourced === 1 ? "" : "s"}.`
    : `${shape}.`;
}

/**
 * The answer, revealed as it is written.
 *
 * Its own component so the hook has somewhere to live: turns render in a map,
 * and a hook cannot go there. The caret outlives `live` on purpose — the
 * stream closes before the last buffered characters have been typed, and a
 * caret that vanishes mid-word looks like the answer was cut off.
 */
function AnswerText(
  { text, cites, live, className, turnId }:
  { text: string; cites: CiteRef[]; live: boolean; className: string; turnId: string },
) {
  const shown = useTypedText(text, live);
  const typing = live || shown.length < text.length;
  return (
    <div className={className}>
      {renderMarkdown(shown, cites, turnId)}
      {typing && <span className="as-caret" aria-hidden />}
    </div>
  );
}

function renderMarkdown(text: string, cites: CiteRef[], turnId: string): React.ReactNode[] {
  const by = new Map(cites.map((c) => [c.n, c]));
  const k = { i: 0 };
  return parseBlocks(text).map((b) => {
    switch (b.t) {
      case "h": {
        const Tag = (`h${b.level}`) as "h3" | "h4" | "h5";
        return <Tag key={k.i++}>{renderInline(b.kids, by, k, turnId)}</Tag>;
      }
      case "ul":
        return <ul key={k.i++}>{b.items.map((it) => <li key={k.i++} dir={mostlyArabic(it) ? "rtl" : undefined}>{renderInline(it, by, k, turnId)}</li>)}</ul>;
      case "ol":
        return <ol key={k.i++}>{b.items.map((it) => <li key={k.i++} dir={mostlyArabic(it) ? "rtl" : undefined}>{renderInline(it, by, k, turnId)}</li>)}</ol>;
      default:
        return <p key={k.i++} dir={mostlyArabic(b.kids) ? "rtl" : undefined}>{renderInline(b.kids, by, k, turnId)}</p>;
    }
  });
}

// ── Component ──────────────────────────────────────────────────────────────

export default function AiPanel({ pageId, surahNumber, surahName, onAddToEditor, onAddToBoard, onClose }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  /* What has become of each notes offer. Absent means still standing. */
  const [offers, setOffers] = useState<Record<string,
    "applied" | "dismissed" | "working" | "failed">>({});

  /* The conversation survives closing the panel.
     It is per page, because that is what the answers are about: a thread on
     al-Baqarah means nothing reopened on al-Kahf. Kept in localStorage rather
     than the database — it belongs to this reader on this device, it is worth
     nothing to anyone else, and the database is near its free-tier ceiling.

     Restored in an effect, never during render: reading localStorage while
     rendering makes the server and client disagree and React throws the tree
     away. */
  const storeKey = pageId ? `tl-lab-chat:${pageId}` : null;

  useEffect(() => {
    if (!storeKey) return;
    /* Always assigns, never falls through. Moving between pages of one sūrah
       reuses this component, so storeKey changes without a remount: returning
       early when the new page has nothing saved would leave the previous
       page's thread in state, and the save effect below would then write it
       under the new page's key. The conversation would follow the reader
       around and be persisted where it does not belong. */
    let restored: Turn[] = [];
    try {
      const raw = localStorage.getItem(storeKey);
      const parsed = raw ? JSON.parse(raw) as StoredChat | Turn[] : null;
      // Accepts the older bare-array shape as well as the current wrapper.
      const saved = Array.isArray(parsed) ? parsed : parsed?.turns ?? null;
      if (Array.isArray(saved)) {
        /* Nothing is ever restored mid-flight. A turn saved while streaming
           would come back with running: true and a spinner that never stops,
           because the response it was waiting for is long gone. */
        restored = saved.map((t) => ({ ...t, running: false, openTrace: false }));
      }
    } catch { /* private mode, or a shape from an older build */ }
    /* Restoring is exactly the case this rule cannot derive: the value
       lives in the browser's storage, which does not exist until the
       browser does. */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTurns(restored);
  }, [storeKey]);

  useEffect(() => {
    if (!storeKey) return;
    // Only once the exchange has settled, so a half-streamed answer is never
    // what gets written down.
    if (turns.some((t) => t.running)) return;
    try {
      if (turns.length === 0) {
        localStorage.removeItem(storeKey);
        return;
      }
      const payload: StoredChat = { at: Date.now(), turns: lighter(turns.slice(-KEEP_TURNS)) };
      localStorage.setItem(storeKey, JSON.stringify(payload));
      evictOldChats(storeKey);
    } catch { /* quota, or private mode — the conversation is still on screen */ }
  }, [turns, storeKey]);

  const [q, setQ] = useState("");
  const busy = turns.some((t) => t.running);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  /* Escape closes it, and focus returns to the control that opened it — the
     same contract every other overlay in the app honours. It matters most on a
     phone, where the panel is the whole screen and the only other way out is
     to find the X. */
  useDismissable(onClose);

  /* Start pulling the embedding model as soon as the panel is opened, since
     this component only mounts when it is. Opening the assistant is the first
     clear signal that someone intends to ask something, and the download wants
     the head start — a question asked before it lands is answered by keyword
     rather than made to wait. Declines on a metered connection. */
  useEffect(() => { prefetch(); }, []);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [turns]);

  const patch = useCallback((id: string, fn: (t: Turn) => Turn) => {
    setTurns((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));
  }, []);

  const ask = useCallback(async (raw?: string) => {
    const question = (raw ?? q).trim();
    if (!question || busy) return;

    const history = turns.flatMap((t) => {
      const a = t.text || t.sentences.map((s) => s.text).join(" ");
      return a
        ? [{ role: "user" as const, content: t.question },
           { role: "assistant" as const, content: a }]
        : [];
    }).slice(-6);

    const id = crypto.randomUUID();
    setTurns((ts) => [...ts, {
      id, question, steps: [], hits: [], cites: [], text: "",
      sentences: [], running: true, openTrace: false,
    }]);
    setQ("");

    /* Asking about your own handwriting is a different pipeline: no corpus,
       no embedding, a picture instead. The board is only ever photographed
       when the question asked for it — reading it costs a vision call and
       uploads the reader's private notes, so it is never done speculatively. */
    let res: Response | null = null;
    if (pageId && asksToReadBoard(question)) {
      patch(id, (t) => ({
        ...t,
        steps: [...t.steps, { step: "read", detail: "Photographing your board" }],
      }));
      const { snapshotBoard } = await import("@/lib/board-snapshot");
      const shot = await snapshotBoard(pageId).catch(() => null);
      if (!shot) {
        patch(id, (t) => ({
          ...t, running: false,
          note: "There is no handwriting on this board yet.",
        }));
        return;
      }
      res = await fetch("/api/assistant/read-board", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: shot.base64, question, history }),
      }).catch(() => null);
    } else {
      /* The question is embedded here, in the browser, and the vector travels
         with it. Null is an ordinary outcome — the model is still downloading —
         and the server answers by keyword when it sees no vector. */
      const vector = await embedQuery(question);

      res = await fetch("/api/assistant", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question, history,
          queryVector: vector ?? undefined,
          // What you have open. The server treats this as a default that a
          // reference inside the question can override.
          surah: surahNumber,
          surahName,
          pageId,
          includeNotes: true,
        }),
      }).catch(() => null);
    }

    if (!res?.ok || !res.body) {
      /* Prefer the server's own words. It usually explains itself, and a
         rejected question is not an unreachable service: reporting every
         non-OK response as "could not reach" sent a validation error to the
         reader as a connection failure, which is unfixable-looking advice
         for something they could fix by typing more. */
      let message = "Could not reach Lab AI.";
      if (res) {
        const said = await res.json().then(
          (j: unknown) => (j as { error?: unknown })?.error,
          () => undefined,
        );
        if (typeof said === "string" && said.trim()) message = said.trim();
      }
      patch(id, (t) => ({ ...t, running: false, error: message }));
      return;
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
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

        patch(id, (t) => {
          const next = { ...t };
          if (typeof ev.step === "string") next.steps = [...next.steps, ev as unknown as Step];
          if (ev.sources) next.hits = (ev.sources as { hits: HitRef[] }).hits;
          if (ev.answerStart) {
            const a = ev.answerStart as { cites: CiteRef[] };
            next.cites = a.cites; next.text = "";
          }
          if (typeof ev.token === "string") next.text = next.text + ev.token;
          /* What was actually read off the board, kept separate from the
             answer: handwriting recognition is fallible, and a conclusion
             drawn from a misread word is indistinguishable from a correct one
             unless the reader can see the reading. */
          if (typeof ev.boardText === "string") next.boardText = ev.boardText;
          if (ev.answer) {
            next.sentences = (ev.answer as { sentences: Turn["sentences"] }).sentences;
          }
          if (ev.answerEnd) {
            const a = ev.answerEnd as { warning?: string };
            if (a.warning) next.warning = a.warning;
          }
          if (ev.error) next.error = String(ev.error);
          if (ev.done) {
            next.running = false;
            if (typeof ev.note === "string") next.note = ev.note;
          }
          return next;
        });
      }
    }
    patch(id, (t) => (t.running ? { ...t, running: false } : t));
  }, [q, busy, turns, surahNumber, surahName, pageId, patch]);

  /* Prompts that only make sense because the panel knows what is open. A
     generic "ask me anything" would not need a page to sit beside. */
  const SUGGESTIONS = [
    `What are the main themes in ${surahName}?`,
    "Summarise my notes on this page",
    "Explain this passage simply",
  ];

  return (
    <aside className="lab" aria-label="Lab AI">
      {/* A title and a plain line saying what it is looking at. The sūrah was
          an outlined pill beside the name; it is context, not a control. */}
      <header className="lab-head">
        <div className="lab-head-titles">
          <span className="lab-brand">Lab AI</span>
          <span className="lab-context" title="What Lab AI is looking at">
            <BookOpen size={11} aria-hidden /> Reading {surahName}
          </span>
        </div>
        <span className="lab-head-sp" />
        <button type="button" className="lab-icon" onClick={() => setTurns([])}
                title="New chat" aria-label="New chat">
          <SquarePen size={15} />
        </button>
        <button type="button" className="lab-icon" onClick={onClose} title="Close" aria-label="Close Lab AI">
          <X size={16} />
        </button>
      </header>

      <div className="lab-body">
        {turns.length === 0 && (
          <div className="lab-empty">
            {/* The mark is the orb, idling. A sparkle in a tinted tile said
                "AI feature" the way 2018 said it; this says what the panel
                actually does, in the same ink as everything it will draw. */}
            <ThinkingOrb state="breathing" size={64} displaySize={54} className="lab-empty-orb" aria-hidden />
            <p className="lab-empty-title">Ask about {surahName}.</p>
            <p className="lab-empty-sub">
              Ask about any verse, or about your notes. Answers quote classical
              books, and every source opens to the passage itself.
            </p>
            <div className="lab-suggest">
              {SUGGESTIONS.map((sg, i) => (
                <button type="button" key={sg} style={{ animationDelay: `${90 + i * 60}ms` }}
                        onClick={() => ask(sg)}>
                  <span>{sg}</span>
                  <ArrowUp size={14} aria-hidden className="lab-suggest-go" />
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((t) => (
          <article key={t.id} className="lab-turn">
            <div className="lab-row lab-row--you">
              <p className="lab-bubble lab-bubble--you">{t.question}</p>
            </div>

            <div className="lab-row lab-row--ai">
              {/* No avatar: the answer is the text on the page side of the
                  column, and the layout already says who wrote it. */}
              {/* Announced once, when it is finished. aria-busy holds the
                  region while tokens are still arriving — without it a screen
                  reader narrates the answer a word at a time as it streams,
                  which is unusable. */}
              <div className="lab-said" aria-live="polite" aria-busy={t.running}>
                {t.running && !t.text && t.sentences.length === 0 ? (
                  /* Orb and label both come from the pipeline's own last step,
                     so a long wait says WHICH part is long — searching your
                     notes reads differently from writing. */
                  <div className="lab-bubble lab-thinking" role="status">
                    <ThinkingOrb
                      size={64} displaySize={54}
                      state={orbForStep(lastStep(t))}
                      className="lab-orb"
                      aria-hidden
                    />
                    <span>{labelForStep(lastStep(t))}</span>
                  </div>
                ) : (
                  <>
                    {(t.hits.length > 0 || t.steps.length > 0) && (
                      <Trace turn={t} onToggle={() =>
                        patch(t.id, (x) => ({ ...x, openTrace: !x.openTrace }))} />
                    )}

                    {t.error && (
                      <p className="lab-bubble lab-error">
                        <AlertCircle size={14} aria-hidden /> {t.error}
                      </p>
                    )}

                    {t.text && (
                      <AnswerText
                        className="lab-bubble lab-answer"
                        text={t.text} cites={t.cites} live={t.running} turnId={t.id}
                      />
                    )}

                    {t.text && !t.running && (
                      <LabSources turnId={t.id} text={t.text} cites={t.cites} />
                    )}

                    {/* Offered only when it was asked for, and only once the
                        answer is finished — half a paragraph is not worth
                        filing, and the text arrives until running goes false. */}
                    {t.text && !t.running && onAddToEditor
                      && asksForNotes(t.question) && !asksForBoard(t.question)
                      && offers[t.id] !== "dismissed" && (
                      <div className="lab-act" data-done={offers[t.id] === "applied" ? "true" : "false"}>
                        <div className="lab-act-head">
                          <FilePlus2 size={13} aria-hidden />
                          {offers[t.id] === "applied" ? "Added to your notes" : "Add to your notes"}
                        </div>
                        <p className="lab-act-what">{describeInsert(t.text, t.cites)}</p>
                        {offers[t.id] !== "applied" && (
                          <>
                            <p className="lab-act-hint">
                              Goes in where your cursor is. Undo with Ctrl&nbsp;+&nbsp;Z.
                            </p>
                            <div className="lab-act-row">
                              <button
                                type="button"
                                className="lab-act-apply"
                                onClick={() => {
                                  const ok = onAddToEditor(t.text, t.cites);
                                  setOffers((o) => ({ ...o, [t.id]: ok ? "applied" : o[t.id] }));
                                }}
                              >
                                <Check size={13} aria-hidden /> Apply
                              </button>
                              <button
                                type="button"
                                className="lab-act-x"
                                aria-label="Dismiss"
                                onClick={() => setOffers((o) => ({ ...o, [t.id]: "dismissed" }))}
                              >
                                <X size={13} aria-hidden />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* What was read off the board, shown before whatever was
                        concluded from it. Presented as a quotation of the
                        reader's own writing — monospaced and preformatted,
                        because the arrangement of a mindmap is part of what
                        it says and reflowing it would destroy that. */}
                    {t.boardText && (
                      <div className="lab-board-read">
                        <div className="lab-board-read-head">
                          <ScanLine size={13} aria-hidden /> Read from your board
                        </div>
                        <pre className="lab-board-read-text" dir="auto">{t.boardText}</pre>
                      </div>
                    )}

                    {/* The board's own offer. Same shape as the notes card so
                        the two read as one idea with two destinations, and
                        gated the same way: asked for, and only once the answer
                        has finished arriving. */}
                    {t.text && !t.running && onAddToBoard
                      && asksForBoard(t.question)
                      && offers[t.id] !== "dismissed" && (
                      <div className="lab-act" data-done={offers[t.id] === "applied" ? "true" : "false"}>
                        <div className="lab-act-head">
                          <Network size={13} aria-hidden />
                          {offers[t.id] === "applied" ? "Added to your whiteboard"
                            : offers[t.id] === "working" ? "Drawing it…"
                            : "Add to your whiteboard"}
                        </div>
                        <p className="lab-act-what">
                          A mindmap of this answer, as movable boxes joined by arrows.
                        </p>
                        {offers[t.id] !== "applied" && (
                          <>
                            <p className="lab-act-hint">
                              {offers[t.id] === "failed"
                                ? "That did not come back as a map. Try again?"
                                : "Lands below what is already on the board. Everything stays editable."}
                            </p>
                            <div className="lab-act-row">
                              <button
                                type="button"
                                className="lab-act-apply"
                                disabled={offers[t.id] === "working"}
                                onClick={async () => {
                                  setOffers((o) => ({ ...o, [t.id]: "working" }));
                                  const ok = await onAddToBoard(t.text, t.question);
                                  setOffers((o) => ({ ...o, [t.id]: ok ? "applied" : "failed" }));
                                }}
                              >
                                <Check size={13} aria-hidden />
                                {offers[t.id] === "working" ? "Drawing…" : "Draw it"}
                              </button>
                              <button
                                type="button"
                                className="lab-act-x"
                                aria-label="Dismiss"
                                onClick={() => setOffers((o) => ({ ...o, [t.id]: "dismissed" }))}
                              >
                                <X size={13} aria-hidden />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {t.sentences.length > 0 && (
                      <div className="lab-bubble lab-answer">
                        {t.sentences.map((s, i) => (
                          <blockquote key={i} className="as-quote" dir="auto">
                            <p>{s.text}</p>
                            <cite>{[s.sourceName, s.verseKey].filter(Boolean).join(" · ")}</cite>
                          </blockquote>
                        ))}
                      </div>
                    )}

                    {t.warning && (
                      <p className="lab-warn">
                        <AlertCircle size={13} aria-hidden /> {t.warning}
                      </p>
                    )}
                    {t.note && <p className="lab-note">{t.note}</p>}
                  </>
                )}
              </div>
            </div>
          </article>
        ))}
        <div ref={endRef} />
      </div>

      <div className="lab-composer">
        <textarea
          ref={inputRef}
          className="lab-input"
          rows={1}
          placeholder="Ask anything, or search your notes"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            // Grow with the question, up to a point — a long paste should not
            // push the conversation off screen.
            const el = e.target;
            el.style.height = "auto";
            el.style.height = Math.min(el.scrollHeight, 132) + "px";
            // A scrollbar only once it has stopped growing.
            el.style.overflowY = el.scrollHeight > 132 ? "auto" : "hidden";
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); }
          }}
          aria-label="Ask Lab AI"
        />
        <button
          type="button"
          className="lab-send" onClick={() => ask()}
          disabled={busy || !q.trim()} aria-label="Send"
        >
          <ArrowUp size={15} aria-hidden />
        </button>
      </div>
    </aside>
  );
}

/** The retrieval trace: one line by default, the working underneath if asked. */
function Trace({ turn, onToggle }: { turn: Turn; onToggle: () => void }) {
  const { mounted, state } = useOverlayMotion(turn.openTrace, 160);
  return (
    <div
      className="lab-trace"
      data-open={turn.openTrace ? "true" : "false"}
      data-empty={turn.hits.length === 0 && !turn.running ? "true" : "false"}
    >
      <button type="button" className="lab-trace-head" onClick={onToggle} aria-expanded={turn.openTrace}>
        <Search size={12} aria-hidden />
        <span>
          {/* Three states, not two. A greeting retrieves nothing and finishes,
              so "Searching…" with no count left the line reading as though it
              were still working long after the answer had arrived. */}
          {turn.hits.length > 0
            ? `Found ${turn.hits.length} passage${turn.hits.length === 1 ? "" : "s"}`
            : turn.running
              ? "Searching…"
              : "Answered without sources"}
        </span>
        <ChevronDown size={13} aria-hidden className="lab-trace-chev" />
      </button>
      {mounted && (
        <div className="lab-trace-body" data-state={state}>
          <ol className="lab-steps">
            {turn.steps.map((s, i) => (
              <li key={i} data-state={s.state ?? "ok"}>{s.detail}</li>
            ))}
          </ol>
          {turn.hits.length > 0 && (
            <ul className="lab-hits">
              {turn.hits.slice(0, 8).map((h, i) => (
                <li key={i}>
                  <span className="lab-hit-rank">{h.rank}</span>
                  <span className="lab-hit-src">{h.sourceName}</span>
                  <span className="lab-hit-verse">{h.verseKey}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
