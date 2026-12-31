/**
 * The conversations with Lab AI, kept on this device.
 *
 * In localStorage rather than the database: they are worth nothing to anyone
 * else, and storage there is limited. Each one belongs to the account that had
 * it, because a list of chats on a shared computer must not show one person's
 * questions to the next.
 */
import type { Turn } from "@/lib/lab-chat";
import { cutBack } from "@/lib/lab-continue";
import { KEEP_CHATS, KEEP_TURNS } from "@/lib/lab-limits";

const PREFIX = "tl-lab-chat:";
/** Passages are most of a chat's weight, so only the newest answers keep them. */
const KEEP_PASSAGES = 5;

export interface Chat {
  id: string;
  at: number;
  owner?: string;
  /** The page it was had beside, and the sūrah that page is about. */
  pageId: string | null;
  place: string | null;
  turns: Turn[];
}

export const newChat = (owner: string, pageId: string | null, place: string | null): Chat =>
  ({ id: crypto.randomUUID(), at: 0, owner, pageId, place, turns: [] });

export const chatTitle = (c: Chat) => c.turns[0]?.question ?? "New chat";

function lighter(turns: Turn[]): Turn[] {
  return turns.map((t, i) => i >= turns.length - KEEP_PASSAGES ? t : {
    ...t, others: [],
    cites: t.cites.map(({ n, sourceName, verseKey }) => ({ n, sourceName, verseKey })),
  });
}

/** What an answer that ran out of room used to say, before there was a button. */
const OLD_ENDING = /…?\s*\*That is as much as one answer holds\. Ask me to go on\.\*\s*$/;

/** A saved chat, or null. Reads the shapes older versions wrote. */
export function readChat(id: string, raw: string | null): Chat | null {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<Chat> | Turn[] | null;
    const turns = Array.isArray(v) ? v : v?.turns;
    if (!Array.isArray(turns) || !turns.length) return null;
    const c = Array.isArray(v) ? {} : v!;
    return {
      id, at: Number(c.at) || 0, owner: c.owner,
      // Before there was a list, a chat was filed under its page's own id.
      pageId: c.pageId === undefined ? id : c.pageId,
      place: c.place ?? null,
      /* Nothing comes back mid-answer: the reply it waited for is long gone. */
      turns: turns.map((t) => ({
        ...t, running: false,
        cites: t.cites ?? [], others: t.others ?? [], sentences: t.sentences ?? [],
        ...(OLD_ENDING.test(t.text ?? "") ? { text: cutBack(t.text.replace(OLD_ENDING, "")), more: true } : {}),
      })),
    };
  } catch { return null; }
}

function all(): Chat[] {
  const out: Chat[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      const c = readChat(key.slice(PREFIX.length), localStorage.getItem(key));
      if (c) out.push(c);
    }
  } catch { /* private mode */ }
  return out.sort((a, b) => b.at - a.at);
}

/** Newest first. */
export const listChats = (owner: string) => all().filter((c) => c.owner === owner);

/** The last chat had beside this page. One from before chats had an owner is
 *  offered on its own page, as it always was, and nowhere else. */
export const chatForPage = (owner: string, pageId: string) =>
  all().find((c) => c.pageId === pageId && (c.owner === owner || c.owner === undefined)) ?? null;

export function saveChat(c: Chat): void {
  if (!c.turns.length) return;
  try {
    localStorage.setItem(PREFIX + c.id, JSON.stringify({
      ...c, id: undefined, turns: lighter(c.turns.slice(-KEEP_TURNS)),
    }));
    // Oldest out, or one day saving fails and nobody is told.
    for (const old of all().slice(KEEP_CHATS)) localStorage.removeItem(PREFIX + old.id);
  } catch { /* full, or private mode: it is still on screen */ }
}

export function deleteChat(id: string): void {
  try { localStorage.removeItem(PREFIX + id); } catch { /* private mode */ }
}
