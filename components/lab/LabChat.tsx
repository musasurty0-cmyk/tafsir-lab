"use client";

/**
 * Lab AI: a conversation, docked beside what you are reading or opened to the
 * full screen with your past chats down the side. The page at /assistant is the
 * same thing with nothing behind it.
 *
 * It answers on any subject. Docked, it also knows which sūrah and page are
 * open, so "what are the main themes here?" has a referent, and it can read your
 * own notes. Those are cited as
 * "Your note" and never as a source: a half-formed thought must not borrow a
 * commentary's authority by sitting in the same numbered list.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle, ArrowDown, BookOpen, FileText, History, Languages, Maximize2,
  Minimize2, Scale, ScanLine, ScrollText, SquarePen, X,
} from "lucide-react";
import ThinkingOrb from "@/components/ThinkingOrb";
import LabAbout from "./LabAbout";
import LabAnswer, { LabQuotes } from "./LabAnswer";
import LabComposer from "./LabComposer";
import LabEdit, { type Proposal } from "./LabEdit";
import LabHistory from "./LabHistory";
import LabMark from "./LabMark";
import LabOffers, { type OfferProps } from "./LabOffers";
import type { Scope } from "@/lib/qaf";
import { carry, takeCarried } from "@/lib/lab-carry";
import { asksToEditPage, asksToReadBoard } from "@/lib/lab-intent";
import { describe, type PageEdit } from "@/lib/page-edit/edit";
import type { Piece } from "@/lib/lab-pieces";
import { pushWithSplash } from "@/lib/nav-splash";
import type { PageEditing } from "@/components/workspace/editor/pageEditing";
import { labelForStep, orbForStep } from "@/lib/orb-state";
import { useDismissable } from "@/lib/use-dismissable";
import { dropOldModel, followReply, historyOf, newTurn, resumed, stillMore, stopTurn, type Turn } from "@/lib/lab-chat";
import { chatForPage, deleteChat, listChats, newChat, saveChat, type Chat } from "@/lib/lab-history";
import "./lab.css";

interface Props extends OfferProps {
  /** Whose chats these are. */
  owner:   string;
  pageId:  string | null;
  /** What is open beside it: a sūrah, or a hadith. */
  place:   string | null;
  hadith?: boolean;
  /** Always full screen: there is nothing to dock beside. */
  alone?:  boolean;
  /** The page's own document, for changing what is on it. */
  editing?: PageEditing;
  /** Show the document, when the board or the Mushaf is in its place. */
  onShowNotes?: () => void;
  /** Put a card in the notes. Absent when there is no document to add to. */
  onAdd?: (p: Piece) => boolean;
  onClose: () => void;
}

/** What /api/assistant/edit-page can answer. */
interface EditReply {
  open?: { pageId: string; title: string; href: string };
  needPage?: true; edit?: PageEdit; note?: string; notEdit?: true; error?: string;
}

const post = (url: string, body: object, signal: AbortSignal) => fetch(url, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
}).catch(() => null);

export default function LabChat({ owner, pageId, place, hadith = false, alone = false, onAdd, onAddToBoard, editing, onShowNotes, onClose }: Props) {
  const router = useRouter();
  const [chat, setChat] = useState<Chat>(() => newChat(owner, pageId, place));
  const [chats, setChats] = useState<Chat[]>([]);
  const [scope, setScope] = useState<Scope | "">("");
  const [wide, setWide] = useState(alone);
  /* What fills the panel in place of the conversation. */
  const [view, setView] = useState<"chat" | "about" | "history">("chat");
  const [asked, setAsked] = useState<string | null>(null);
  const [below, setBelow] = useState(false);
  /* Kept out of the chat, which is saved: an edit is only good for the page as
     it was when it was asked for. */
  const [proposals, setProposals] = useState<Record<string, Proposal>>({});
  const page = useRef(editing);
  useEffect(() => { page.current = editing; }, [editing]);

  const { turns } = chat;
  const busy = turns.some((t) => t.running);
  const body = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const unsaved = useRef(false);
  const latest = useRef(chat);
  useEffect(() => { latest.current = chat; }, [chat]);

  /** Put the current chat away as it stands, before showing another. */
  const leave = useCallback(() => {
    abort.current?.abort();
    if (!unsaved.current) return;
    unsaved.current = false;
    saveChat({ ...latest.current, at: Date.now(), turns: latest.current.turns.map(stopTurn) });
  }, []);

  const show = useCallback((c: Chat) => {
    leave();
    setChat(c);
    setAsked(null);
    setView("chat");
    setChats(listChats(owner));
  }, [leave, owner]);

  /* Each page keeps its own conversation. Moving between pages of one sūrah
     reuses this component, so this must always assign: otherwise the last
     page's chat would follow the reader and be saved in the wrong place.
     In an effect, because the browser's storage is not there on the server. */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    show((pageId && chatForPage(owner, pageId)) || newChat(owner, pageId, place));
    return leave;
  }, [owner, pageId, place, show, leave]);

  useEffect(() => {
    if (busy || !unsaved.current) return;
    unsaved.current = false;
    saveChat({ ...chat, owner, at: Date.now() });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChats(listChats(owner));
  }, [chat, busy, owner]);

  useEffect(() => { dropOldModel(); }, []);
  useDismissable(() => {
    if (view !== "chat") setView("chat");
    else if (wide && !alone) setWide(false);
    else onClose();
  });

  /* A question goes to the top and its answer fills the space under it, so the
     page never moves while somebody is reading. A chat reopened starts at its
     end instead. */
  useLayoutEffect(() => {
    const el = body.current;
    if (!el || view !== "chat") return;
    if (!asked) { el.scrollTop = el.scrollHeight; return; }
    el.style.setProperty("--lab-room", `${el.clientHeight}px`);
    const turn = el.querySelector<HTMLElement>(`[data-turn="${asked}"]`);
    if (turn) el.scrollTo({ top: turn.offsetTop - 12, behavior: "smooth" });
  }, [asked, chat.id, view]);

  const measure = useCallback(() => {
    const el = body.current;
    if (el) setBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 140);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(measure, [measure, turns, view, wide]);

  const patch = useCallback((id: string, fn: (t: Turn) => Turn) => {
    setChat((c) => ({ ...c, turns: c.turns.map((t) => (t.id === id ? fn(t) : t)) }));
  }, []);

  /** Try a request as a change to the page. False when it was a question. */
  const changePage = async (question: string, change: (fn: (t: Turn) => Turn) => void, id: string, signal: AbortSignal): Promise<boolean> => {
    const step = (detail: string) => change((t) => ({ ...t, step: { step: "notes", detail } }));
    const end = (note: string) => { change((t) => ({ ...t, running: false, note })); return true; };
    const send = async (before: ReturnType<PageEditing["read"]> | undefined): Promise<EditReply | null> => {
      const res = await post("/api/assistant/edit-page", {
        question, pageId: chat.pageId ?? undefined, blocks: before ? describe(before) : undefined,
      }, signal);
      return res ? res.json().catch(() => null) : null;
    };
    step("Reading the page");
    let target = page.current, before = target?.read();
    let reply = await send(before);
    if (reply?.needPage && !signal.aborted) {
      /* The notes are not up yet, or the board is showing. A page is
         read-only until its live copy has arrived, so that is waited for. */
      onShowNotes?.();
      for (let i = 0; i < 60 && !signal.aborted; i++) {
        target = page.current; before = target?.read();
        if (before) break;
        await new Promise((r) => setTimeout(r, 250));
      }
      if (signal.aborted) return true;
      if (!before) return end("I cannot change this page. It may be read-only for you, or still opening.");
      reply = await send(before);
    }
    if (signal.aborted) return true;
    if (!reply || reply.error) return end(reply?.error ?? "Could not reach Lab AI. Nothing was changed.");
    if (reply.notEdit) return false;
    if (reply.open) {
      const { pageId: to, title, href } = reply.open;
      carry(to, question);
      end(`Opened “${title}” to do it there.`);
      pushWithSplash(router, href);
      return true;
    }
    if (reply.edit && before && target) {
      const made = { before, edit: reply.edit, editing: target };
      setProposals((p) => ({ ...p, [id]: made }));
      change((t) => ({ ...t, running: false }));
      return true;
    }
    return end(reply.note ?? "I could not work out what to change. Nothing was changed.");
  };

  const ask = async (question: string, again = false) => {
    if (!question || busy) return;
    const before = again ? turns.slice(0, -1) : turns;
    const history = historyOf(before);
    const turn = newTurn(question);
    const { signal } = abort.current = new AbortController();
    unsaved.current = true;
    setView("chat");
    setChat((c) => ({ ...c, turns: [...before, turn] }));
    setAsked(turn.id);
    const change = (fn: (t: Turn) => Turn) => patch(turn.id, fn);

    /* Handwriting is a different job: a picture instead of a search. The board
       is only photographed when the question asked for it, because that sends
       the reader's private writing. */
    if (chat.pageId && asksToReadBoard(question)) {
      change((t) => ({ ...t, step: { step: "read", detail: "Looking at your board" } }));
      const { snapshotBoard } = await import("@/lib/board-snapshot");
      const shot = await snapshotBoard(chat.pageId).catch(() => null);
      if (!shot) {
        change((t) => ({ ...t, running: false, note: "There is no handwriting on this board yet." }));
        return;
      }
      await followReply(await post("/api/assistant/read-board", { image: shot.base64, question, history }, signal), change, signal);
      return;
    }
    if (!hadith && asksToEditPage(question) && await changePage(question, change, turn.id, signal)) return;
    await followReply(await post("/api/assistant", {
      question, history, scope: scope || undefined,
      surahName: chat.place ?? undefined, pageId: chat.pageId ?? undefined,
    }, signal), change, signal);
  };

  /* Sent here from another page with something to do. After the chat for this
     page is up, which the effects above see to. */
  const askNow = useRef(ask);
  useEffect(() => { askNow.current = ask; });
  useEffect(() => {
    if (!pageId) return;
    const t = setTimeout(() => {
      const question = takeCarried(pageId);
      if (question) void askNow.current(question);
    }, 200);
    return () => clearTimeout(t);
  }, [pageId]);

  /** The rest of an answer that ran out of room, written on to its end. */
  const goOn = async (t: Turn) => {
    if (busy) return;
    const { signal } = abort.current = new AbortController();
    unsaved.current = true;
    const change = (fn: (x: Turn) => Turn) => patch(t.id, fn);
    change(resumed);
    await followReply(await post("/api/assistant", {
      question: t.question, soFar: t.text, history: historyOf(turns.filter((x) => x.id !== t.id)),
      surahName: chat.place ?? undefined,
      // What it was written from, so that [2] is still the same book.
      passages: t.cites.map((c) => ({ ...c, content: c.quote ?? c.text ?? t.boardText, text: undefined, quote: undefined })),
    }, signal), change, signal);
    change(stillMore);
  };

  const stop = () => {
    abort.current?.abort();
    setChat((c) => ({ ...c, turns: c.turns.map(stopTurn) }));
  };
  const change = (id: string, note: string) => patch(id, (t) => ({ ...t, note }));
  const fresh = () => show(newChat(owner, pageId, place));
  const remove = (id: string) => {
    if (id === chat.id) { unsaved.current = false; abort.current?.abort(); }
    deleteChat(id);
    setChats(listChats(owner));
    if (id === chat.id) setChat(newChat(owner, pageId, place));
  };

  const about = chat.place;
  const ideas = about && hadith ? [
    { icon: ScrollText, text: `What does ${about}, teach?` },
    { icon: BookOpen,   text: "What do scholars say about sincerity?" },
    { icon: FileText,   text: "Summarise my notes on this page" },
  ] : about ? [
    { icon: BookOpen,   text: `What are the main themes in ${about}?` },
    { icon: ScrollText, text: `Which hadith mention ${about}?` },
    { icon: Scale,      text: "Can I combine prayers when travelling?" },
    { icon: FileText,   text: "Summarise my notes on this page" },
  ] : [
    { icon: BookOpen,   text: "What does Āyat al-Kursī mean?" },
    { icon: ScrollText, text: "What does Ibn Hajar say about patience?" },
    { icon: Languages,  text: "What does the word taqwā mean?" },
    { icon: Scale,      text: "Can I combine prayers when travelling?" },
  ];
  const history = <LabHistory chats={chats} current={chat.id} onOpen={show} onDelete={remove} />;
  const empty = view === "chat" && !turns.length;

  return (
    <aside className="lab" data-wide={wide || undefined} data-alone={alone || undefined} aria-label="Lab AI">
      {wide && (
        <div className="lab-side">
          <div className="lab-side-head"><LabMark size={24} /><span className="lab-brand">Lab AI</span></div>
          <button type="button" className="lab-side-new" onClick={fresh}><SquarePen size={17} aria-hidden /> New chat</button>
          {history}
        </div>
      )}

      <div className="lab-main" data-empty={empty || undefined}>
        <header className="lab-head">
          <button type="button" className="lab-icon lab-only-narrow" onClick={() => setView((v) => (v === "history" ? "chat" : "history"))}
                  aria-expanded={view === "history"} title="Past chats" aria-label="Past chats"><History size={18} /></button>
          <div className="lab-head-titles">
            <span className="lab-brand">{view === "history" ? "Chats" : "Lab AI"}</span>
            {about && view !== "history" && <span className="lab-context">{about} is open</span>}
          </div>
          <button type="button" className="lab-icon lab-only-narrow" onClick={fresh} title="New chat" aria-label="New chat"><SquarePen size={18} /></button>
          {!alone && (
            <button type="button" className="lab-icon lab-size" onClick={() => { setWide((w) => !w); setView("chat"); }}
                    title={wide ? "Back beside the page" : "Full screen"} aria-label={wide ? "Back beside the page" : "Full screen"}>
              {wide ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          )}
          <button type="button" className="lab-icon" onClick={onClose} title="Close" aria-label="Close Lab AI"><X size={19} /></button>
        </header>

        <div className="lab-body" ref={body} onScroll={measure}>
          <div className="lab-col">
            {view === "history" && history}
            {view === "about" && <LabAbout onDone={() => setView("chat")} />}
            {empty && (
              <div className="lab-empty">
                <LabMark size={40} />
                <h2>Assalāmu ʿalaykum.</h2>
                <p>{about ? `Ask about ${hadith ? "this hadith" : about}, or anything else.` : "What would you like to learn today?"}</p>
              </div>
            )}
            {view === "chat" && turns.map((t, i) => {
              const last = i === turns.length - 1;
              return (
                <article key={t.id} className="lab-turn" data-turn={t.id} data-fresh={(last && t.id === asked) || undefined}>
                  <p className="lab-you" dir="auto">{t.question}</p>
                  {/* aria-busy holds it until it is finished, or a screen
                      reader narrates the answer a word at a time. */}
                  <div className="lab-said" aria-live="polite" aria-busy={t.running}>
                    {t.boardText && (
                      /* Kept apart from the answer: handwriting is misread, and
                         only the reader can tell. */
                      <div className="lab-board-read">
                        <div className="lab-act-head"><ScanLine size={15} aria-hidden /> Read from your board</div>
                        <pre dir="auto">{t.boardText}</pre>
                      </div>
                    )}
                    {t.running && !t.text && !t.sentences.length && (
                      /* The server's own account of what it is doing, so a long
                         wait says which part is long. */
                      <div className="lab-thinking" role="status">
                        <ThinkingOrb size={64} displaySize={36} state={orbForStep(t.step?.step)} className="lab-orb" aria-hidden />
                        <span dir="auto">{t.step?.detail || labelForStep()}</span>
                      </div>
                    )}
                    {t.error && <p className="lab-error"><AlertCircle size={16} aria-hidden /> {t.error}</p>}
                    {t.text && (
                      <LabAnswer
                        turn={t}
                        onRetry={last && !busy ? () => void ask(t.question, true) : undefined}
                        onContinue={last && !busy ? () => void goOn(t) : undefined}
                        onAdd={onAdd}
                      />
                    )}
                    {t.sentences.length > 0 && <LabQuotes turn={t} />}
                    {proposals[t.id]
                      ? <LabEdit proposal={proposals[t.id]} onDone={(said) => { unsaved.current = true; change(t.id, said); }} />
                      : t.note && <p className="lab-note">{t.note}</p>}
                    {last && !t.running && !t.text && !proposals[t.id] && (
                      <button type="button" className="lab-again" onClick={() => void ask(t.question, true)}>Ask again</button>
                    )}
                    <LabOffers turn={t} onAddToBoard={onAddToBoard} />
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {empty && (
          <div className="lab-ideas">
            {ideas.map(({ icon: Icon, text }) => (
              <button type="button" key={text} onClick={() => void ask(text)}>
                <Icon size={17} aria-hidden /><span>{text}</span>
              </button>
            ))}
          </div>
        )}
        <div className="lab-dock">
          {below && view === "chat" && turns.length > 0 && (
            <button type="button" className="lab-down" aria-label="Go to the end" title="Go to the end"
                    onClick={() => body.current?.scrollTo({ top: body.current.scrollHeight, behavior: "smooth" })}>
              <ArrowDown size={17} aria-hidden />
            </button>
          )}
          <LabComposer
            busy={busy} scope={scope} onScope={setScope} onStop={stop}
            placeholder="Ask anything"
            onAsk={(question) => void ask(question)}
          />
        </div>
        <p className="lab-foot">
          Lab AI can make mistakes. Open the sources to check.{" "}
          <button type="button" onClick={() => setView((v) => (v === "about" ? "chat" : "about"))}>Limits</button>
        </p>
      </div>
    </aside>
  );
}
