/**
 * POST /api/assistant: ask Lab AI a question.
 *
 * Streams newline-delimited JSON, so the client can show the work as it
 * happens. Every step reported is one that ran, and the sources named are the
 * ones the answer was built from: both come from the same objects.
 *
 *   { step }         a stage started or went wrong
 *   { sources }      the passages found
 *   { answerStart }  the numbered passages the model was given
 *   { token }        a piece of the answer
 *   { answerEnd }    what checking its citations found
 *   { answer }       sentences quoted word for word, when no model could write
 *   { done }         the end, with anything worth telling the reader
 *   { error }
 *
 * Passages come from Qaf (lib/qaf, over 8,000 books), from this app's own
 * tafsīr when a verse is in question, and from the reader's notes when they ask
 * about them. A model writes the prose and is only shown those. A [n] that
 * matches none of them is reported rather than displayed as fact.
 */

import { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import * as Search from "@/lib/services/tafsir-search.service";
import { explainsAnother, surahContext } from "@/lib/tafsir/surah-context";
import {
  PASTED_BRIEF, asksForHadith, entriesOf, hadithMentioning, holding, openingsIn, openingsLine, pastedArabic,
  restoreQuotes,
  surahHadithQueries, translateList, withoutMarks, writeList,
} from "@/lib/tafsir/hadith-search";
import { surahNameOf } from "@/lib/tafsir/surah-names";
import { keptToSurah, listedSurah } from "@/lib/tafsir/asked-surah";
import { selectSentences, verifyExtractive } from "@/lib/tafsir/answer";
import * as LLM from "@/lib/tafsir/llm";
import { parseReference, findReference } from "@/lib/quran-search";
import * as Qaf from "@/lib/qaf";
import { tidyCites } from "@/lib/lab-markdown";
import { cutBack, declined, joiner, withoutRepeat } from "@/lib/lab-continue";
import { memoryLimit } from "@/lib/rate-limit";
import { ASKS_PER_HOUR, waitText } from "@/lib/lab-limits";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_QUESTION = 500;

/* What reaches the MODEL is bounded: Groq allows each model 8,000 tokens a
   minute, and six tight passages also make a better answer than twelve. */
const LLM_MAX_PASSAGES   = 6;
const LLM_NOTE_SLOTS     = 3;
const LLM_MAX_CHARS_EACH = 900;
/** The most of a passage sent for the reader to open under the answer. */
const SHOWN_CHARS = 2500;

/** What to tell the reader when nothing could be written. */
function generationFailure(err: unknown): string {
  return err instanceof LLM.LimitError
    ? `Lab AI has written all it can for now. Try again in ${waitText(err.retryAfter)}.`
    : "Lab AI could not write an answer just now. Try again in a moment.";
}

/**
 * A verse key the client says is open, or nothing.
 *
 * It is safe in SQL — every query parameterises it — but it also reaches the
 * SYSTEM message through converse(), and that is somewhere a caller must not
 * be able to write freely. A verse key has exactly one shape, so this checks
 * for it rather than truncating: 1–114, then an ayah, and nothing else.
 */
function verseRef(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(v.trim());
  if (!m) return undefined;
  const surah = Number(m[1]);
  const ayah  = Number(m[2]);
  if (surah < 1 || surah > 114 || ayah < 1 || ayah > 286) return undefined;
  return `${surah}:${ayah}`;
}

/**
 * The sūrah name the client says is open, made safe to put in a prompt.
 *
 * It lands in the SYSTEM message, which is the one place a caller must not be
 * able to write freely: newlines let it fake the turn structure, and there was
 * no length bound at all while every other client-supplied string here is
 * capped. A sūrah name is at most a few words.
 */
function placeName(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const clean = v.replace(/\s+/g, " ").trim().slice(0, 60);
  return clean.length ? clean : undefined;
}

/**
 * The opening words of a verse, to search Qaf with: its passages quote the
 * verse they explain and are not filed by number. Null is fine, the topic alone
 * still finds something.
 */
async function verseWords(verseKey: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.quran.com/api/v4/verses/by_key/${verseKey}?fields=text_imlaei_simple`,
      { next: { revalidate: 30 * 86_400 }, signal: AbortSignal.timeout(3000) },
    );
    if (!res.ok) return null;
    const { verse } = await res.json() as { verse?: { text_imlaei_simple?: string } };
    return verse?.text_imlaei_simple?.split(/\s+/).slice(0, 12).join(" ") || null;
  } catch { return null; }
}

interface Found {
  id: string; slug: string; sourceName: string; language: string; verseKey: string;
  content: string; book?: string; author?: string; at?: string;
  url?: string; printedUrl?: string;
  /** The part the model reads, where that is not simply the beginning. */
  read?: string;
  /** The same part as the book spells it. */
  quote?: string;
}

const fromQaf = (p: Qaf.QafPassage): Found => ({
  id: `qaf:${p.id}`, slug: `qaf:${p.bookId}`, sourceName: p.sourceName,
  language: "ar", verseKey: "", content: p.text,
  book: p.book, author: p.author, at: p.at,
  url: p.url || undefined, printedUrl: p.printedUrl || undefined,
});
const fromOwn = (h: Search.VerseTafsir): Found => ({
  id: h.id, slug: h.sourceSlug, sourceName: h.sourceName,
  language: h.language, verseKey: h.verseKey, content: h.content,
});

const fail = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json" } });

const NDJSON = {
  "Content-Type": "application/x-ndjson; charset=utf-8",
  "Cache-Control": "no-store",
  // Some proxies buffer, which would collapse the point of streaming.
  "X-Accel-Buffering": "no",
};

/**
 * The rest of an answer that ran out of room.
 *
 * From the passages the answer was written from, which come back with it.
 * Searching again could find others, and then [2] in the second half would not
 * be [2] in the first.
 */
function goOnWith(q: string, soFar: string, sent: unknown, open: string | undefined, history: LLM.ChatTurn[]): Response {
  const passages: LLM.Passage[] = (Array.isArray(sent) ? sent : []).slice(0, 12).flatMap((p) => {
    const { n, sourceName, verseKey, language, content } = (p ?? {}) as Record<string, unknown>;
    if (!Number.isInteger(n) || typeof content !== "string" || !content.trim()) return [];
    return [{
      n: n as number, sourceName: String(sourceName ?? "").slice(0, 300), verseKey: verseRef(verseKey) ?? "",
      language: language === "ar" ? "ar" : "en",
      // As the first half read them: a page of their notes whole, Arabic unmarked.
      content: (language === "ar" ? withoutMarks(content) : content).slice(0, LLM.aboutOwnMaterial(q) ? 4000 : LLM_MAX_CHARS_EACH),
    }];
  });
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: unknown) => controller.enqueue(enc.encode(JSON.stringify(obj) + "\n"));
      try {
        send({ step: "answer", detail: "Going on" });
        const number = await keptToSurah(q, history, open, undefined).catch(() => null);
        const ctx = number && await surahContext(number);
        const surah = ctx && ctx.verses ? { number: ctx.number, name: await surahNameOf(ctx.number), verses: ctx.verses } : undefined;

        /* The first words are held back until it is plain whether they say the
           last sentence over again, which has to be taken out before it shows. */
        const HOLD = 200;
        let raw = "", rest = "", started = false, cut = false;
        const start = () => {
          const own = withoutRepeat(soFar, raw);
          rest = own ? joiner(soFar, /^\s*\n/.test(raw) ? `\n${own}` : own) + own : "";
          started = true;
          if (rest) send({ token: rest });
        };
        for await (const piece of LLM.goOn(q, soFar, passages, {
          surah,
          onWait: (s) => send({ step: "answer", detail: `Busy just now. Going on in about ${Math.ceil(s / 5) * 5} seconds` }),
          onCut: () => { cut = true; },
        })) {
          if (started) { rest += piece; send({ token: piece }); continue; }
          raw += piece;
          if (raw.length >= HOLD) start();
        }
        if (!started) {
          if (declined(raw)) throw new Error("the model would not go on");
          start();
        }

        const whole = tidyCites(soFar + rest, Math.max(0, ...passages.map((p) => p.n)));
        const cite = LLM.checkCitations(whole, passages);
        send({ answerEnd: {
          text: cut && rest.trim() ? cutBack(whole) : whole, more: cut,
          // Only what can be judged here: a note of theirs is not sent back.
          warning: passages.length && cite.invalid.length
            ? "Part of this answer points to a source that was not found. Treat that part with care." : undefined,
        } });
        send({ done: true });
      } catch (err) {
        console.error("[assistant]", err instanceof Error ? err.message : "failed");
        send({ done: true, note: err instanceof LLM.LimitError
          ? `Lab AI has written all it can for now. Try again in ${waitText(err.retryAfter)}.`
          : "Lab AI could not go on just now. Try again in a moment." });
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, { headers: NDJSON });
}

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    ({ userId } = await getSession());
  } catch {
    return fail(401, "Not signed in");
  }

  const body = await req.json().catch(() => ({})) as {
    question?: unknown; verseKey?: unknown; history?: unknown; scope?: unknown;
    pageId?: unknown; surahName?: unknown; soFar?: unknown; passages?: unknown;
  };

  /* Prior turns, so a follow-up ("what about the second view?") has something
     to refer to. Trimmed and capped here rather than trusted: this arrives
     from the client and lands in a model prompt. */
  const history: LLM.ChatTurn[] = Array.isArray(body.history)
    ? (body.history as unknown[])
        .filter((t): t is { role: string; content: string } =>
          !!t && typeof t === "object" &&
          typeof (t as { content?: unknown }).content === "string")
        .slice(-8)
        .map((t) => ({
          role: t.role === "assistant" ? "assistant" as const : "user" as const,
          content: t.content.slice(0, 2000),
        }))
    : [];

  const question = typeof body.question === "string" ? body.question.trim() : "";
  /* Two, not three. "hi" is the commonest opener there is, and at three it
     was rejected here before it could ever reach planSearch — which exists
     precisely to answer greetings conversationally. The floor is only here
     to stop an empty or stray-keystroke submission becoming a model call. */
  if (question.length < 2) {
    return new Response(JSON.stringify({ error: "Ask a longer question." }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  /* The day's answers are everybody's, so one reader cannot spend them all. */
  if (!memoryLimit(`lab:${userId}`, ASKS_PER_HOUR, 3_600_000)) {
    return fail(429, `That is ${ASKS_PER_HOUR} questions in an hour, the most one person can ask. Try again a little later.`);
  }

  const q = question.slice(0, MAX_QUESTION);
  const scope = Qaf.asScope(body.scope);

  const soFar = typeof body.soFar === "string" ? body.soFar.slice(-20_000) : "";
  if (soFar.trim()) {
    return goOnWith(q, soFar, body.passages, placeName(body.surahName), history);
  }

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: unknown) =>
        controller.enqueue(enc.encode(JSON.stringify(obj) + "\n"));

      try {
        // ── 1. Read the question ─────────────────────────────────────────
        // parseReference wants the WHOLE string to be a reference; findReference
        // pulls one out of a sentence. A question is a sentence, so try both.
        const ref = parseReference(q) ?? findReference(q);
        const verseKey = ref?.ayah != null ? `${ref.surah}:${ref.ayah}`
          : verseRef(body.verseKey);
        /* Only when they ask. Their notes are private, and the page open beside
           a question about patience is not about patience. */
        const aboutNotes = LLM.aboutOwnMaterial(q);
        const place = { surahName: placeName(body.surahName), verseKey };

        send({
          step: aboutNotes ? "notes" : "understand",
          detail: aboutNotes ? "Reading your notes"
            : verseKey ? `Reading as a question about ${verseKey}`
            : "Reading your question",
        });

        // ── 2. Find passages ─────────────────────────────────────────────
        const pageId = typeof body.pageId === "string" ? body.pageId : undefined;
        const notes$ = (async (): Promise<Search.NoteHit[]> => {
          if (!aboutNotes) return [];
          const [page, matched] = await Promise.all([
            pageId ? Search.pageDocument(userId, pageId).catch(() => null) : null,
            Search.searchNotes(userId, q, { verseKey }).catch(() => []),
          ]);
          return page ? [page, ...matched.filter((m) => m.noteId !== page.noteId)] : matched;
        })();
        /* Some questions are for words and not a subject: the hadith that name a
           sūrah, or one the reader has pasted. Null when that is not it, or when
           nothing had the words, and then the usual search is made. */
        const names = async (found: { excerpt: string }[]) => openingsLine(await Promise.all(
          openingsIn(found.map((h) => h.excerpt).join("\n")).map(async (x) => ({ ...x, name: await surahNameOf(x.surah) }))));
        const words$ = (async () => {
          if (aboutNotes || !Qaf.qafConfigured()) return null;
          const pasted = pastedArabic(q);
          if (pasted) {
            send({ step: "search", detail: "Searching the books for those words" });
            const found = holding(pasted, await Qaf.searchWords(
              scope ? [{ query: pasted, scope }] : [{ query: pasted, scope: "hadith" }, { query: pasted }]), 12);
            return found.length ? { found, max: LLM_MAX_PASSAGES, 
              brief: `${PASTED_BRIEF}\n${await names(found.slice(0, LLM_MAX_PASSAGES))}` } : null;
          }
          if (ref?.ayah != null || !(asksForHadith(q) || scope === "hadith")) return null;
          const listed = await listedSurah(q, history, place.surahName);
          if (!listed) return null;
          const about = { number: listed, name: await surahNameOf(listed) };
          send({ step: "search", detail: `Searching the hadith books for ${about.name}` });
          const found = hadithMentioning(about.number, await Qaf.searchWords(surahHadithQueries(about.number)));
          return found.length ? { found, max: found.length,
            about, names: await names(found) } : null;
        })().catch((err: unknown) => {
          console.error("[assistant]", err instanceof Error ? err.message : "word search failed");
          return null;
        });
        const plan$: Promise<LLM.SearchPlan> = words$.then((w) => w || aboutNotes
          ? { chat: false, surah: null } : LLM.planSearch(q, history, place));
        const qaf$ = (async (): Promise<Qaf.QafResult & { notice?: string }> => {
          if (aboutNotes || !Qaf.qafConfigured() || await words$) return { passages: [] };
          const [plan, words] = await Promise.all([plan$, verseKey ? verseWords(verseKey) : null]);
          if (plan.chat) return { passages: [] };
          send({ step: "search", detail: plan.arabic
            ? `Searching the books for: ${plan.arabic}` : "Searching the books" });
          try {
            return await Qaf.searchQaf({
              /* The question itself only when there is nothing better: in
                 English it reaches less, and beside a verse it is noise. */
              query: [words, plan.arabic].filter(Boolean).join(" ") || q,
              author: plan.author, book: plan.book, scope, modern: plan.modern,
            });
          } catch (err) {
            console.error("[assistant]", err instanceof Error ? err.message : "qaf failed");
            return { passages: [], notice: Qaf.qafNotice(err) };
          }
        })();
        const surah$ = verseKey || aboutNotes ? null
          : plan$.then((plan) => plan.chat ? null : keptToSurah(q, history, place.surahName, plan.surah)).then(async (number) => {
              const ctx = number && await surahContext(number);
              return ctx ? { number, name: await surahNameOf(number), ctx } : null;
            }, () => null);
        const [notes, plan, qaf, ownFound, surah, words] = await Promise.all([
          notes$, plan$, qaf$,
          verseKey && !aboutNotes ? Search.verseTafsir(verseKey).catch(() => []) : [],
          surah$, words$,
        ]);
        const own = words ? [] : ownFound;

        if (qaf.notice) send({ step: "search", state: "degraded", detail: qaf.notice });
        else if (qaf.within) send({ step: "search", detail: `Looking in ${qaf.within}` });

        const usedNotes = notes.slice(0, LLM_NOTE_SLOTS);
        /* Passages on some other sūrah are not offered as being about this one. */
        const onIt = surah ? qaf.passages.filter((p) => !explainsAnother(surah.ctx, p.text)) : qaf.passages;
        const chosen = Qaf.chooseMix(onIt, own, {
          room: LLM_MAX_PASSAGES - usedNotes.length - (surah?.ctx.verses ? 1 : 0), within: !!qaf.within,
        });
        /* One list, in the order the model is given it, so passage 3 is the
           same thing to the model, the citation and the reader. */
        const worded: Found[] = (words?.found ?? []).map((h) => ({
          ...fromQaf(h.passage), read: withoutMarks(h.excerpt), quote: h.excerpt.trim(),
        }));
        const picked = words ? worded.slice(0, words.max)
          : [...chosen.qaf.map(fromQaf), ...chosen.own.map(fromOwn)];
        const taken = new Set(picked.map((p) => p.id));
        const others = [...worded, ...onIt.map(fromQaf), ...(qaf.within ? [] : own.map(fromOwn))]
          .filter((p) => !taken.has(p.id)).slice(0, 6);

        const mode = LLM.provider();

        // ── 3a. Nothing to read from: talk, or teach without sources ─────
        if (!picked.length && !usedNotes.length) {
          let spoke = false, said = "", cut = false;
          if (mode !== "none") {
            send({ step: "answer", detail: plan.chat ? "Replying" : "No passage found, so answering without one" });
            send({ answerStart: { mode, cites: [] } });
            try {
              for await (const piece of LLM.converse(q, history, place, () => { cut = true; })) {
                spoke = true; said += piece;
                send({ token: piece });
              }
            } catch (err) {
              console.error("[assistant]", err instanceof Error ? err.message : "failed");
              if (!spoke) { send({ done: true, note: generationFailure(err) }); return; }
            }
            if (cut) send({ answerEnd: { text: cutBack(said), more: true } });
          }
          send({ done: true, note: aboutNotes
            ? "There is nothing written on this page or in your notes about that yet."
            : spoke ? qaf.notice : "No passage matched. Try asking in other words." });
          return;   // `finally` closes the controller; closing twice throws
        }

        // ── 3b. Answer from the passages ─────────────────────────────────
        const show = (p: Found) => ({
          sourceName: p.sourceName, verseKey: p.verseKey, language: p.language,
          slug: p.book ? undefined : p.slug, quote: p.quote,
          book: p.book, author: p.author, at: p.at, url: p.url, printedUrl: p.printedUrl,
          text: p.content.length > SHOWN_CHARS ? `${p.content.slice(0, SHOWN_CHARS)}…` : p.content,
        });
        send({ sources: { count: picked.length + others.length, others: others.map(show) } });

        const numbered: LLM.Passage[] = [
          ...picked.map((p) => ({
            sourceName: p.sourceName, verseKey: p.verseKey, language: p.language, content: p.read ?? p.content,
          })),
          // Named so neither the model nor the reader can mistake the reader's
          // own note for a scholar's view.
          ...usedNotes.map((nt) => ({
            sourceName: `Your note: ${nt.title}`, verseKey: nt.verseKey ?? "", language: "en", content: nt.content,
          })),
        ].map((p, i) => ({
          ...p, n: i + 1,
          /* A page of notes is asked about whole. */
          content: p.content.slice(0, aboutNotes ? 4000 : LLM_MAX_CHARS_EACH),
        }));

        send({ step: "answer", detail: "Writing" });
        send({ answerStart: { mode, cites: numbered.map((p, i) => ({
          n: p.n,
          ...(picked[i] ? show(picked[i]) : { sourceName: p.sourceName, verseKey: p.verseKey, quote: p.content }),
        })) } });

        let full = "", problem: string | undefined, cut = false;
        try {
          if (mode === "none") throw new Error("no model configured");
          const waiting = (s: number) =>
            send({ step: "answer", detail: `Busy just now. Writing in about ${Math.ceil(s / 5) * 5} seconds` });
          const list = words?.about ? { ...words, entries: entriesOf(words.found) } : null;
          const writing = list?.about
            ? writeList(list.about.name, list.about.number, list.entries,
                LLM.translate(translateList(list.entries, list.names ?? ""), waiting), (err) => {
                  console.error("[assistant]", err instanceof Error ? err.message : "failed");
                  problem = "The reports are here as the books have them, but they could not be put into English just now.";
                })
            : LLM.answer(q, numbered, history, waiting,
                surah?.ctx.verses ? { name: surah.name, number: surah.number, verses: surah.ctx.verses } : undefined,
                words?.brief, () => { cut = true; });
          for await (const piece of writing) {
            full += piece;
            send({ token: piece });
          }
        } catch (err) {
          console.error("[assistant]", err instanceof Error ? err.message : "failed");
          problem = generationFailure(err);
          /* Quotes instead. A half-written paraphrase is the least trustworthy
             thing to leave on screen, so the client drops it. */
          full = "";
          const passages = picked.map((p) => ({
            sourceSlug: p.slug, sourceName: p.sourceName, language: p.language,
            verseKey: p.verseKey, content: p.content,
          }));
          const selected = selectSentences(`${q} ${plan.arabic ?? ""}`, passages, { max: 4, perSource: 1 });
          if (verifyExtractive(selected, passages).ok) {
            send({ answer: { sentences: selected.map((x) => ({
              text: x.text, sourceName: x.sourceName, verseKey: x.verseKey,
            })) } });
          }
        }

        if (full) {
          if (cut) full = cutBack(full);
          // Checked, not assumed. A [7] pointing at a passage that was never
          // supplied is exactly the failure a reader cannot catch.
          const cite = LLM.checkCitations(tidyCites(full, numbered.length), numbered);
          const quoted = words?.brief ? restoreQuotes(tidyCites(full, numbered.length), picked.map((p) => p.content)) : null;
          send({ answerEnd: {
            text: quoted?.text ?? (cut ? full : undefined), more: cut,
            cited: cite.cited, invalid: cite.invalid,
            warning: cite.invalid.length
              ? "Part of this answer points to a source that was not found. Treat that part with care."
              : quoted?.loose
              ? "Some of the Arabic here does not match its book word for word. Open the source before you quote it."
              : cite.uncited
                ? "Nothing here is quoted from a book. This is general teaching."
                : undefined,
          } });
        }
        send({ done: true, note: problem ?? qaf.notice });
      } catch (err) {
        console.error("[assistant]", err instanceof Error ? err.message : err);
        send({ error: "Something went wrong answering that. Try again." });
      } finally {
        // A stream the client abandoned is already closed.
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });

  return new Response(stream, {
    headers: NDJSON,
  });
}
