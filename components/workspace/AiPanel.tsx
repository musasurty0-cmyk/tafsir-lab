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
  ArrowUp, X, SquarePen, AlertCircle, Info,
  BookOpen, FilePlus2, Check, Network, ScanLine,
} from "lucide-react";
import ThinkingOrb from "@/components/ThinkingOrb";
import LabAnswer, { LabQuotes } from "@/components/lab/LabAnswer";
import LabAbout from "@/components/lab/LabAbout";
import LabComposer from "@/components/lab/LabComposer";
import { orbForStep, labelForStep } from "@/lib/orb-state";
import { useDismissable } from "@/lib/use-dismissable";
import { asksForNotes, asksForBoard, asksToReadBoard } from "@/lib/lab-intent";
import { labMarkdownToTiptap } from "@/lib/lab-to-tiptap";
import { KEEP_TURNS } from "@/lib/lab-limits";
import {
  dropOldModel, followReply, historyOf, newTurn, type CiteRef, type Turn,
} from "@/lib/lab-chat";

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
    ...t, others: [],
    cites: t.cites.map(({ n, sourceName, verseKey }) => ({ n, sourceName, verseKey })),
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

// ── Component ──────────────────────────────────────────────────────────────

export default function AiPanel({ pageId, surahName, onAddToEditor, onAddToBoard, onClose }: Props) {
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
        restored = saved.map((t) => ({
          ...t, running: false, cites: t.cites ?? [], others: t.others ?? [], sentences: t.sentences ?? [],
        }));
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

  const [about, setAbout] = useState(false);
  const busy = turns.some((t) => t.running);
  const endRef = useRef<HTMLDivElement>(null);

  /* Escape closes it, and focus returns to the control that opened it — the
     same contract every other overlay in the app honours. It matters most on a
     phone, where the panel is the whole screen and the only other way out is
     to find the X. */
  useDismissable(onClose);

  useEffect(() => { dropOldModel(); }, []);

  /* Follow a new question down once. Not on every letter that arrives: that
     pulled the page away from somebody reading the start of the answer. */
  const asked = turns.length;
  useEffect(() => {
    if (asked) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [asked]);

  const patch = useCallback((id: string, fn: (t: Turn) => Turn) => {
    setTurns((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));
  }, []);

  const ask = useCallback(async (question: string, scope = "") => {
    if (!question || busy) return;
    const history = historyOf(turns);
    const turn = newTurn(question);
    setAbout(false);
    setTurns((ts) => [...ts, turn]);
    const change = (fn: (t: Turn) => Turn) => patch(turn.id, fn);
    const post = (url: string, body: object) => fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }).catch(() => null);

    /* Asking about your own handwriting is a different job: a picture instead
       of a search. The board is only photographed when the question asked for
       it, because that uploads the reader's private writing. */
    if (pageId && asksToReadBoard(question)) {
      change((t) => ({ ...t, step: { step: "read", detail: "Looking at your board" } }));
      const { snapshotBoard } = await import("@/lib/board-snapshot");
      const shot = await snapshotBoard(pageId).catch(() => null);
      if (!shot) {
        change((t) => ({ ...t, running: false, note: "There is no handwriting on this board yet." }));
        return;
      }
      await followReply(await post("/api/assistant/read-board", { image: shot.base64, question, history }), change);
      return;
    }
    await followReply(await post("/api/assistant", {
      question, history, surahName, pageId, scope: scope || undefined,
    }), change);
  }, [busy, turns, surahName, pageId, patch]);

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
        <button type="button" className="lab-icon" onClick={() => setAbout((v) => !v)}
                title="How it works and its limits" aria-label="How Lab AI works and its limits"
                aria-expanded={about}>
          <Info size={16} />
        </button>
        <button type="button" className="lab-icon" onClick={() => { setTurns([]); setAbout(false); }}
                title="New chat" aria-label="New chat">
          <SquarePen size={15} />
        </button>
        <button type="button" className="lab-icon" onClick={onClose} title="Close" aria-label="Close Lab AI">
          <X size={16} />
        </button>
      </header>

      <div className="lab-body">
        {about && <LabAbout onDone={() => setAbout(false)} />}
        {!about && turns.length === 0 && (
          <div className="lab-empty">
            {/* The mark is the orb, idling. A sparkle in a tinted tile said
                "AI feature" the way 2018 said it; this says what the panel
                actually does, in the same ink as everything it will draw. */}
            <ThinkingOrb state="breathing" size={64} displaySize={54} className="lab-empty-orb" aria-hidden />
            <p className="lab-empty-title">Ask about {surahName}.</p>
            <p className="lab-empty-sub">
              It searches over 8,000 books and shows you the passage and page
              behind every answer. It can read your notes too.
            </p>
            <div className="lab-suggest">
              {SUGGESTIONS.map((sg, i) => (
                <button type="button" key={sg} style={{ animationDelay: `${90 + i * 60}ms` }}
                        onClick={() => void ask(sg)}>
                  <span>{sg}</span>
                  <ArrowUp size={14} aria-hidden className="lab-suggest-go" />
                </button>
              ))}
            </div>
            <button type="button" className="lab-limits" onClick={() => setAbout(true)}>
              How it works, and its limits
            </button>
          </div>
        )}

        {!about && turns.map((t) => (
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
                {t.running && !t.text && !t.sentences.length ? (
                  /* The server's own account of what it is doing, so a long
                     wait says which part is long. */
                  <div className="lab-thinking" role="status">
                    <ThinkingOrb
                      size={64} displaySize={44} state={orbForStep(t.step?.step)}
                      className="lab-orb" aria-hidden
                    />
                    <span dir="auto">{t.step?.detail || labelForStep()}</span>
                  </div>
                ) : (
                  <>
                    {t.error && (
                      <p className="lab-bubble lab-error">
                        <AlertCircle size={14} aria-hidden /> {t.error}
                      </p>
                    )}
                    {t.text && <LabAnswer turn={t} />}
                    {t.sentences.length > 0 && <LabQuotes turn={t} />}
                    {t.note && <p className="lab-note">{t.note}</p>}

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
                  </>
                )}
              </div>
            </div>
          </article>
        ))}
        <div ref={endRef} />
      </div>

      <LabComposer
        busy={busy} placeholder="Ask a question"
        onAsk={(question, scope) => void ask(question, scope)}
      />
    </aside>
  );
}
