/**
 * POST /api/assistant/edit-page: what a request to change a page would do.
 *
 * Nothing is changed here. The page's text comes from the reader's own editor,
 * a plan goes back, and the editor makes the edit once they have pressed Apply
 * (lib/page-edit/edit has why the model only plans).
 *
 *   { open }     the page they named is another one: go there and ask again
 *   { needPage } this is the page, but its text was not sent
 *   { edit }     the plan, with the verses it needs
 *   { note }     something to tell them instead
 *   { notEdit }  it was a question after all
 */
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { openablePages } from "@/lib/services/pages.service";
import { surahNameOf, surahsNamed } from "@/lib/tafsir/surah-names";
import { LimitError, provider } from "@/lib/tafsir/llm";
import { memoryLimit } from "@/lib/rate-limit";
import { ASKS_PER_HOUR, waitText } from "@/lib/lab-limits";
import { KINDS, type Block, type Kind, type PageEdit, type Run } from "@/lib/page-edit/edit";
import { matchPage } from "@/lib/page-edit/find-page";
import { findVerses, onlyAQuote, type Found } from "@/lib/page-edit/find-verses";
import { planPageEdit } from "@/lib/page-edit/plan";
import { cardRows, quranIndex } from "@/lib/page-edit/quran";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BLOCKS = 600;
const MAX_CHARS = 300_000;
/** More cards than this and the page would not open comfortably. */
const MAX_CARDS = 400;

function blocksFrom(v: unknown): Block[] | null {
  if (!Array.isArray(v)) return null;
  return v.map((b: { kind?: unknown; text?: unknown }) => ({
    kind: (KINDS as readonly unknown[]).includes(b?.kind) ? b.kind as Kind : "other",
    text: typeof b?.text === "string" ? b.text : "",
  }));
}

const note = (text: string) => NextResponse.json({ note: text });

export async function POST(req: NextRequest) {
  let userId: string;
  try { ({ userId } = await getSession()); } catch { return NextResponse.json({ error: "Not signed in" }, { status: 401 }); }

  const body = await req.json().catch(() => ({})) as { question?: unknown; pageId?: unknown; blocks?: unknown };
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 800) : "";
  const pageId = typeof body.pageId === "string" ? body.pageId : null;
  const blocks = blocksFrom(body.blocks);
  if (!question) return NextResponse.json({ error: "Say what you want changed." }, { status: 400 });

  try {
    /* Where. The sūrah counts only when they are sending us to one: "delete
       the verses from al-Baqarah" is about this page. */
    const named = (await surahsNamed(question)).filter((s) => s.sure);
    const pages = await openablePages(userId);
    const found = matchPage(question, pages, pageId, named.length === 1 ? named[0].number : null);
    if ("page" in found) {
      const p = found.page;
      return NextResponse.json({ open: { pageId: p.id, title: p.title, href: `/workspaces/${p.workspaceId}/surahs/${p.surah}/pages/${p.id}` } });
    }
    if ("several" in found) {
      const names = await Promise.all(found.several.slice(0, 12).map(async (p) =>
        found.titled ? `“${p.title}” in ${await surahNameOf(p.surah)}` : `“${p.title}”`));
      return note(`${found.titled ? "More than one page has that title" : "Which page?"}: ${names.join(", ")}. Ask again with the ${found.titled ? "sūrah" : "title"}, or open it first.`);
    }
    if ("none" in found) {
      return note(found.none === "surah" && named[0]
        ? `You have no notes on ${await surahNameOf(named[0].number)} that I can find.`
        : "Open the page you want changed, or say its title.");
    }
    if (!blocks) return NextResponse.json({ needPage: true });

    // What.
    if (provider() === "none") return note("Lab AI cannot change pages just now.");
    if (blocks.length > MAX_BLOCKS || blocks.reduce((n, b) => n + b.text.length, 0) > MAX_CHARS) {
      return note("This page is too long for me to change in one go. Split it into two pages first.");
    }
    if (!memoryLimit(`lab:${userId}`, ASKS_PER_HOUR, 3_600_000)) {
      return note(`That is ${ASKS_PER_HOUR} questions in an hour, the most one person can ask. Try again a little later.`);
    }
    const ix = await quranIndex();
    const verses: Record<number, Run[]> = {}, seen = new Map<number, Found>();
    blocks.forEach((b, i) => {
      if (b.kind === "card" || b.kind === "tafsir" || !b.text) return;
      const f = findVerses(ix, b.text);
      if (f.runs.length) { verses[i + 1] = f.runs; seen.set(i + 1, f); }
    });

    const plan = await planPageEdit(question, blocks, verses);
    if (!plan) return NextResponse.json({ notEdit: true });

    const used = plan.cards ? [...seen].filter(([n]) => plan.cards!.blocks === "all" || plan.cards!.blocks.includes(n)) : [];
    const runs = [
      ...used.flatMap(([, f]) => f.runs),
      ...plan.insert.map((x) => x.run),
      // Cards already there are split or joined, so their text is needed too.
      ...(plan.cards ? blocks.filter((b) => b.kind === "card").map((b) => {
        const [surah, from, to] = b.text.split(/[:-]/).map(Number);
        return { surah, from, to: to || from };
      }) : []),
    ].filter((r) => r.surah >= 1 && r.surah <= 114 && r.from >= 1 && r.to - r.from < 287);
    if (runs.reduce((n, r) => n + r.to - r.from + 1, 0) > MAX_CARDS) {
      return note(`That is more than ${MAX_CARDS} āyāt, too many for one page. Try a section at a time.`);
    }
    const rows = runs.length ? await cardRows(runs) : {};
    const length = (rs: Run[]) => rs.reduce((n, r) => {
      for (let a = r.from; a <= r.to; a++) n += rows[`${r.surah}:${a}`]?.en.length ?? 0;
      return n;
    }, 0);
    const edit: PageEdit = {
      plan, verses, rows,
      quotes: used.filter(([n, f]) => onlyAQuote(blocks[n - 1], f, length(f.runs))).map(([n]) => n),
      unsure: used.filter(([, f]) => f.unsure).map(([n]) => n),
    };
    return NextResponse.json({ edit });
  } catch (err) {
    console.error("[edit-page]", err instanceof Error ? err.message : "failed");
    return note(err instanceof LimitError
      ? `Lab AI has done all it can for now. Try again in ${waitText(err.retryAfter)}. Nothing was changed.`
      : "I could not work that out just now. Nothing was changed. Try again in a moment.");
  }
}
