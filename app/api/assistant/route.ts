/**
 * POST /api/assistant — ask the corpus a question.
 *
 * Streams newline-delimited JSON events so the client can show the work as it
 * happens rather than after it. The trace is not decoration: every step it
 * reports is a step that actually ran, and the sources it names are the sources
 * the answer was built from. If the trace and the answer could ever disagree,
 * the trace would be theatre — so both are produced from the same objects.
 *
 * Events, in order:
 *   { step }      a stage started or finished
 *   { sources }   what was searched, and what came back
 *   { answer }    the selected sentences, each with its citation
 *   { passages }  the full retrieved passages, with translations
 *   { done }      totals, and any honest caveat
 *
 * The totals in `done` are named passageCount, not `passages` — a count and
 * the array of passages sharing one key let the number overwrite the array in
 * the client, which silently emptied the passages panel.
 *   { error }     something failed
 *
 * Passages come from two places: Qaf (lib/qaf, over 8,000 classical books) when
 * QAF_API_KEY is set, and this app's own tafsīr corpus, which is also the
 * fallback whenever Qaf cannot be used.
 *
 * A model DOES write the prose, and is only ever shown passages retrieved from
 * them plus the conversation so far. It is never asked what it knows.
 * Citations are checked after generation: a [n] that does not resolve to a
 * supplied passage is reported rather than displayed as fact.
 *
 * With no model configured the route falls back to extractive selection —
 * sentences quoted verbatim, `verifyExtractive` enforcing it. That answers
 * without a provider, and says which mode it used.
 */

import { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import * as Search from "@/lib/services/tafsir-search.service";
import * as Models from "@/lib/tafsir/model-client";
import { selectSentences, verifyExtractive, type Passage } from "@/lib/tafsir/answer";
import * as LLM from "@/lib/tafsir/llm";
import { parseReference, findReference } from "@/lib/quran-search";
import { findSurahInText } from "@/lib/tafsir/surah-names";
import * as Qaf from "@/lib/qaf";
import { memoryLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
/** Retrieval plus a cold Space can take a while; the default would cut it off. */
export const maxDuration = 60;

const MAX_QUESTION = 500;
/** Passages translated per answer. Each is a Space round trip. */
const TRANSLATE_LIMIT = 3;

/* What reaches the MODEL is bounded; what reaches the reader is not.

   Groq's free tier allows 8,000 tokens a minute, and a dozen passages of
   commentary is comfortably 6,000 of them — so the second question asked
   inside a minute came back 429 and silently dropped to quoting. Fewer,
   tighter passages also produce better answers: the model is weighing six
   things rather than skimming twelve.

   Notes keep a reserved share, so a full slate of tafsīr hits cannot crowd
   out the reader's own writing on their own page. */
/**
 * What to tell the reader when generation fails.
 *
 * "The model did not answer" is true and useless. The free tier allows 8,000
 * tokens a minute, so the overwhelmingly common failure is asking a second
 * question too quickly — which is a wait, not a fault, and the reader can act
 * on knowing that. Everything else stays generic on purpose: the specific
 * error text belongs in `reason`, for whoever is reading a trace, not in a
 * line addressed to someone studying.
 */
function generationFailure(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/429|rate.?limit/i.test(msg)) {
    return "Lab AI is at its limit for the moment, so here are the passages. Try again in a minute.";
  }
  return "The model did not answer, so here are the passages";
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
 * The query vector, computed in the reader's browser.
 *
 * The embedding model moved client-side when Hugging Face started charging for
 * Spaces, so this array now arrives over the wire and is exactly as trustworthy
 * as anything else a client sends. It is bound as a parameter and cast to
 * halfvec, so there is no injection to worry about — but a NaN, an Infinity or
 * a short array reaches pgvector as a malformed literal and comes back as an
 * opaque 500 from deep inside the search. Rejecting it here costs one pass and
 * degrades to keyword search, which is the behaviour every other embedding
 * failure already has.
 *
 * Not checked: whether the numbers mean anything. A well-formed vector of
 * nonsense returns poor results for the person who sent it and nobody else,
 * which is not worth a round trip to verify.
 */
const EMBED_DIM = 384;

function queryVector(v: unknown): number[] | null {
  if (!Array.isArray(v) || v.length !== EMBED_DIM) return null;
  const out = new Array<number>(EMBED_DIM);
  for (let i = 0; i < EMBED_DIM; i++) {
    const n = v[i];
    /* Number.isFinite rejects NaN, ±Infinity, and every non-number — including
       the numeric strings JSON.parse would have left alone. */
    if (typeof n !== "number" || !Number.isFinite(n)) return null;
    /* e5 output is L2-normalised, so every component sits well inside [-1, 1].
       A generous bound still catches a vector that was never one. */
    if (n < -10 || n > 10) return null;
    out[i] = n;
  }
  return out;
}

const LLM_MAX_PASSAGES  = 6;
const LLM_NOTE_SLOTS    = 2;
const LLM_MAX_CHARS_EACH = 900;
/** The most of a passage sent for the reader to open under the answer. */
const SHOWN_CHARS = 2500;
/** Searches of Qaf one reader gets an hour. The week's 2,500 are everyone's. */
const QAF_PER_HOUR = 40;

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

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    ({ userId } = await getSession());
  } catch {
    return new Response(JSON.stringify({ error: "Not signed in" }), {
      status: 401, headers: { "Content-Type": "application/json" },
    });
  }

  const body = await req.json().catch(() => ({})) as {
    question?: unknown; sources?: unknown; verseKey?: unknown; history?: unknown;
    surah?: unknown; pageId?: unknown; includeNotes?: unknown; selection?: unknown;
    surahName?: unknown; queryVector?: unknown;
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

  const sources = Array.isArray(body.sources)
    ? body.sources.filter((s): s is string => typeof s === "string").slice(0, 20)
    : undefined;

  const q = question.slice(0, MAX_QUESTION);

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: unknown) =>
        controller.enqueue(enc.encode(JSON.stringify(obj) + "\n"));

      try {
        // ── 1. Read the question ─────────────────────────────────────────
        // A reference in the question is a hard filter, not a hint: someone who
        // types 2:255 wants that verse, not passages that resemble it.
        // parseReference wants the WHOLE string to be a reference; findReference
        // pulls one out of a sentence. A question is a sentence, so try both.
        const ref = parseReference(q) ?? findReference(q);

        /* Page context scopes the search ONLY when the question is about the
           page. "What are the main themes here?" means this sūrah; "Who was
           al-Khidr?" does not, and filtering it to whatever happens to be open
           would return nothing and look like the corpus had no answer.
           A reference in the question always wins over both. */
        const DEICTIC = /(this|these|here|above|below|current|the page|this verse|this passage|my notes)/i;
        const aboutHere = DEICTIC.test(q);
        const ctxSurah = typeof body.surah === "number" ? body.surah : undefined;

        const verseKey = ref?.ayah != null ? `${ref.surah}:${ref.ayah}`
          : verseRef(body.verseKey);

        /* A sūrah named in words, where `ref` only ever understood numbers.
           "Surah saf main maqsad" resolved to nothing, so the search was not
           scoped, and a transliterated question went out across the whole
           corpus and came back with al-Baqarah on poetry. Asked for last, so
           an explicit reference and the page you are on both still win. */
        const namedSurah = verseKey || ref ? null : await findSurahInText(q);

        const surah = verseKey ? undefined
          : ref ? ref.surah
          : namedSurah ?? (aboutHere ? ctxSurah : undefined);


        send({
          step: "understand",
          detail: verseKey ? `Reading as a question about ${verseKey}`
            : namedSurah ? `Reading as a question about sūrah ${namedSurah}`
            : surah ? `Scoped to sūrah ${surah}, the one you have open`
            : "Reading as a general question",
          ...(sources?.length ? { pinned: sources } : {}),
        });

        /* The reader's own notes, when the panel asks for them. Fetched
           alongside the tafsir rather than instead of it, and kept clearly
           labelled: a note is the reader's thinking, not a source, and it must
           not acquire a commentary's authority by sitting in the same list. */
        const wantNotes = body.includeNotes !== false;
        const openPageId = typeof body.pageId === "string" ? body.pageId : undefined;
        let notes: Awaited<ReturnType<typeof Search.searchNotes>> = [];
        if (wantNotes) {
          /* The page in front of them and the annotations they have written
             elsewhere. The page is fetched whole and put first: "summarise my
             notes on this page" is a question about this page, and matching it
             on keywords used to return nothing, which is why the assistant kept
             saying it had no access to notes the reader was looking at. */
          const [openPage, matched] = await Promise.all([
            openPageId ? Search.pageDocument(userId, openPageId).catch(() => null) : null,
            Search.searchNotes(userId, q, { surah, verseKey, pageId: openPageId })
              .catch(() => []),
          ]);
          notes = openPage
            ? [openPage, ...matched.filter((m) => m.noteId !== openPage.noteId)]
            : matched;
          if (notes.length) {
            send({
              step: "notes",
              detail: openPage
                ? `Reading this page${notes.length > 1 ? ` and ${notes.length - 1} of your notes` : ""}`
                : `Found ${notes.length} of your own notes on this`,
            });
          }
        }

        // ── 2. Embed ─────────────────────────────────────────────────────
        send({ step: "embed", detail: "Working out what the question means" });
        /* The browser embeds the question now, and sends the vector with it.
           A Space is still consulted if one is configured, so a self-hosted or
           paid deployment keeps working — but nothing requires one. */
        const supplied = queryVector(body.queryVector);
        const embedding = supplied ?? (Models.isConfigured() ? await Models.embed(q) : null);

        if (!embedding) {
          send({
            step: "embed", state: "degraded",
            detail: body.queryVector !== undefined
              /* Sent, but not usable: the reader's browser produced something
                 malformed, or someone is poking at the endpoint. */
              ? "Matching our own library by words"
              : Models.isConfigured()
                ? "Matching our own library by words"
                /* The ordinary case, and not an error: the model is still
                   downloading in the browser and will be there next time. */
                : "Matching our own library by words while the search model loads",
          });
        }

        // ── 3. Retrieve ──────────────────────────────────────────────────
        /* Two libraries. Qaf's is far larger and covers every subject; ours is
           filed by āyah and holds the English editions. Ours is searched while
           the question is being turned into an Arabic search, so nothing waits
           for it. Pinned sources are ours by definition, and a question about
           the reader's own notes is nobody else's business. */
        const useQaf = Qaf.qafConfigured() && !sources?.length && !LLM.aboutOwnMaterial(q);
        send({ step: "search", detail: useQaf
          ? "Searching over 8,000 classical books"
          : "Searching the tafsīr library" });

        const place = { surahName: placeName(body.surahName), verseKey };
        const plan$ = LLM.planSearch(q, history, place);
        const qaf$ = (async (): Promise<Qaf.QafResult & { notice?: string }> => {
          if (!useQaf) return { passages: [] };
          const [plan, words] = await Promise.all([
            plan$, verseKey ? verseWords(verseKey) : null,
          ]);
          if (plan.chat) return { passages: [] };
          if (!memoryLimit(`qaf:${userId}`, QAF_PER_HOUR, 3_600_000)) {
            return { passages: [], notice: Qaf.qafNotice(new Qaf.QafError("busy", "hourly")) };
          }
          try {
            return await Qaf.searchQaf({
              /* The question itself only when there is nothing better: in
                 English it reaches less, and beside a verse it is noise. */
              query: [words, plan.arabic].filter(Boolean).join(" ") || q,
              author: plan.author, book: plan.book,
            });
          } catch (err) {
            console.error("[assistant]", err instanceof Error ? err.message : "qaf failed");
            return { passages: [], notice: Qaf.qafNotice(err) };
          }
        })();

        const [{ hits: ownHits, trace }, plan, qaf] = await Promise.all([
          Search.search(q, embedding, { sources, verseKey, surah, limit: 12 }),
          plan$, qaf$,
        ]);
        const smallTalk = plan.chat && !LLM.aboutOwnMaterial(q);
        if (qaf.notice && !smallTalk) {
          send({ step: "search", state: "degraded", detail: qaf.notice });
        } else if (qaf.within) {
          send({ step: "search", detail: `Looking in ${qaf.within}` });
        }

        /* One list, in the order the model is given it, so passage 3 is the
           same thing to the model, the citation and the reader. */
        const noteQuota = Math.min(notes.length, LLM_NOTE_SLOTS);
        const chosen = Qaf.chooseMix(qaf.passages, ownHits, {
          room: LLM_MAX_PASSAGES - noteQuota,
          scoped: !!(verseKey || surah),
          within: !!qaf.within,
        });
        const fromQaf = (p: Qaf.QafPassage) => ({
          chunkId: `qaf:${p.id}`, sourceSlug: `qaf:${p.bookId}`, sourceName: p.sourceName,
          language: "ar", verseKey: "", content: p.text, via: "qaf",
          url: p.url || undefined, printedUrl: p.printedUrl || undefined,
        });
        const fromOwn = (h: Search.SearchHit) => ({
          chunkId: h.chunkId, sourceSlug: h.sourceSlug, sourceName: h.sourceName,
          language: h.language, verseKey: h.verseKey, content: h.content,
          via: h.via as string, url: undefined, printedUrl: undefined,
        });
        const picked = [...chosen.qaf.map(fromQaf), ...chosen.own.map(fromOwn)];
        const pickedIds = new Set(picked.map((p) => p.chunkId));
        const hits = [
          ...picked,
          /* Found but not used. Not other people's books when one was named. */
          ...[...qaf.passages.map(fromQaf), ...(qaf.within ? [] : ownHits.map(fromOwn))]
            .filter((p) => !pickedIds.has(p.chunkId)).slice(0, 12 - picked.length),
        ].map((h, i) => ({ ...h, rank: i + 1 }));

        /* Two different things the reader experiences identically: nothing was
           found, or nothing was being looked for. Both mean talk back.

           Notes count as something found. "Summarise my notes on this page"
           retrieves little or no tafsīr by design — it is not a question about
           the corpus — and testing tafsīr hits alone sent it down the
           conversational path, which is handed no passages and so answered
           that it had no access to the notes that had just been read. */
        const conversational = smallTalk || (hits.length === 0 && notes.length === 0);

        /* Not sent for small talk. "Searched 12 sources" under a reply to
           "thanks" is the same mistake as answering it from the passages —
           reporting a search nobody asked for. */
        if (!conversational) send({
          sources: {
            searched: [...new Set(hits.map((h) => h.sourceName))],
            semantic: trace.semanticCount,
            /* How close the nearest passage actually was. Hit count cannot
               answer that — a vector space always has a nearest neighbour. */
            best:     trace.semanticBest,
            lexical:  trace.lexicalCount,
            hits: hits.map((h) => ({
              sourceName: h.sourceName, sourceSlug: h.sourceSlug,
              verseKey: h.verseKey, via: h.via, rank: h.rank,
              language: h.language,
            })),
          },
        });

        if (conversational) {
          /* Conversational mode may talk but may not teach: it is given no
             passages, so it cannot explain a verse or report what a scholar
             held, and the instruction it runs under says so. */
          const chatMode = LLM.provider();
          if (chatMode !== "none") {
            send({ step: "answer", detail: smallTalk
              ? "Replying directly"
              : "Nothing matched, so replying directly" });
            send({ answerStart: { mode: chatMode, cites: [] } });

            let spoke = false;
            try {
              for await (const piece of LLM.converse(q, history, {
                surahName: placeName(body.surahName),
                verseKey,
              })) {
                spoke = true;
                send({ token: piece });
              }
            } catch (err) {
              /* Fall through to the plain notice below rather than showing a
                 half-written greeting. */
              send({
                step: "answer", state: "degraded",
                detail: generationFailure(err).replace(", so here are the passages", ""),
                reason: err instanceof Error ? err.message : String(err),
              });
            }

            if (spoke) {
              send({ answerEnd: {} });
              send({ done: true, quoted: 0, passageCount: 0 });
              return;   // `finally` closes the controller; closing twice throws
            }
          }

          send({
            step: "answer", state: "empty",
            detail: "Nothing in the corpus matched that.",
          });
          send({
            done: true, quoted: 0, passageCount: 0,
            note: sources?.length
              ? "Nothing found in the sources you pinned. Try removing the filter, or asking about a specific verse."
              : "No passage matched, and Lab AI will not guess. Try asking about a verse, or in other words.",
          });
          return;   // `finally` closes the controller; closing twice throws
        }

        // ── 4. Answer ────────────────────────────────────────────────────
        const passages: Passage[] = hits.map((h) => ({
          sourceSlug: h.sourceSlug, sourceName: h.sourceName,
          language: h.language, verseKey: h.verseKey, content: h.content,
        }));

        const mode = LLM.provider();

        if (mode === "none") {
          /* No model configured. Rather than fail, fall back to quoting: the
             sentences that best match, verbatim, with verifyExtractive
             enforcing that every one is really in the corpus. Worse prose,
             same facts, and the client is told which mode produced it. */
          send({ step: "answer", detail: "Quoting the closest passages" });

          const selected = selectSentences(`${q} ${plan.arabic ?? ""}`, passages, { max: 6, perSource: 2 });
          const check = verifyExtractive(selected, passages);
          if (!check.ok) {
            send({
              error: "An internal check failed: a sentence did not match its source, " +
                     "so the answer was withheld rather than shown with a citation " +
                     "that might be wrong.",
              offending: check.offending,
            });
            return;
          }
          send({
            answer: {
              mode: "extractive",
              sentences: selected.map((s) => ({
                text: s.text, sourceName: s.sourceName,
                sourceSlug: s.sourceSlug, verseKey: s.verseKey,
              })),
            },
          });
        } else {
          send({
            step: "answer",
            detail: mode === "space"
              ? "Reading the passages. This takes a moment"
              : "Reading the passages",
          });

          // Numbered so the model can cite them and the numbers mean something
          // to the reader, who sees the same list.
          const chosenNotes = notes.slice(0, noteQuota);

          const numbered: LLM.Passage[] = [
            ...picked.map((h, i) => ({
              n: i + 1,
              sourceName: h.sourceName,
              verseKey: h.verseKey,
              language: h.language,
              content: h.content.slice(0, LLM_MAX_CHARS_EACH),
            })),
            ...chosenNotes.map((nt, i) => ({
              n: picked.length + i + 1,
              // Named so neither the model nor the reader can mistake the
              // reader's own note for a scholar's view.
              sourceName: `Your note: ${nt.title}`,
              verseKey: nt.verseKey ?? "",
              language: "en",
              content: nt.content.slice(0, LLM_MAX_CHARS_EACH),
            })),
          ];

          send({ answerStart: { mode, cites: numbered.map((p, i) => ({
            n: p.n, sourceName: p.sourceName, verseKey: p.verseKey,
            /* The passage itself, to open under the answer. Not for a note:
               the reader already has it. */
            ...(picked[i] ? {
              language: picked[i].language,
              text: picked[i].content.length > SHOWN_CHARS
                ? `${picked[i].content.slice(0, SHOWN_CHARS)}…` : picked[i].content,
              url: picked[i].url, printedUrl: picked[i].printedUrl,
            } : {}),
          })) } });

          let full = "";
          try {
            for await (const piece of LLM.answer(q, numbered, history)) {
              full += piece;
              send({ token: piece });
            }
          } catch (err) {
            /* Generation failed mid-stream. Fall back to quoting rather than
               leaving a half-written answer on screen — a truncated paraphrase
               is the least trustworthy thing this app could show. */
            send({
              step: "answer", state: "degraded",
              detail: generationFailure(err),
              reason: err instanceof Error ? err.message : String(err),
            });
            const selected = selectSentences(`${q} ${plan.arabic ?? ""}`, passages, { max: 6, perSource: 2 });
            if (verifyExtractive(selected, passages).ok) {
              send({
                answer: {
                  mode: "extractive",
                  sentences: selected.map((s) => ({
                    text: s.text, sourceName: s.sourceName,
                    sourceSlug: s.sourceSlug, verseKey: s.verseKey,
                  })),
                },
              });
            }
            full = "";
          }

          if (full) {
            // Citations are checked, not assumed. A [7] pointing at a passage
            // that was never supplied is exactly the failure a reader cannot
            // catch on their own.
            const cite = LLM.checkCitations(full, numbered);
            send({
              answerEnd: {
                mode,
                cited: cite.cited,
                invalid: cite.invalid,
                warning: cite.invalid.length
                  ? `The answer cited passage${cite.invalid.length > 1 ? "s" : ""} ${cite.invalid.join(", ")}, which ${cite.invalid.length > 1 ? "were" : "was"} not among those retrieved. Treat ${cite.invalid.length > 1 ? "those claims" : "that claim"} with suspicion.`
                  : cite.uncited
                    /* Not a warning any more. An answer with no citations is
                       the assistant teaching rather than quoting, which is
                       allowed — the reader only needs to know which of the two
                       they are reading. */
                    ? "Nothing here is quoted from a book. This is general teaching, not a source speaking."
                    : undefined,
              },
            });
          }
        }

        // ── 5. Translate the Arabic that is being shown ───────────────────
        const arabic = hits.filter((h) => h.language === "ar").slice(0, TRANSLATE_LIMIT);
        if (arabic.length && Models.isConfigured()) {
          send({ step: "translate", detail: `Translating ${arabic.length} Arabic passage(s)` });
        }

        const translations = new Map<string, string>();
        for (const h of arabic) {
          if (!Models.isConfigured()) break;
          const t = await Models.translate(h.content);
          if (t) translations.set(h.chunkId, t);
        }

        send({
          passages: hits.map((h) => ({
            chunkId: h.chunkId,
            sourceName: h.sourceName, sourceSlug: h.sourceSlug,
            language: h.language, verseKey: h.verseKey,
            content: h.content,
            translation: translations.get(h.chunkId) ?? null,
            via: h.via, rank: h.rank,
            /* Its number in the answer. The rest were found but not used, and
               a note takes the next number, so counting rows would be wrong. */
            n: h.rank <= picked.length ? h.rank : undefined,
            url: h.url, printedUrl: h.printedUrl,
          })),
        });

        send({
          done: true,
          // `quoted` belonged to the extractive path, which no longer always
          // runs; the passage count is the number that is true in both modes.
          passageCount: hits.length,
          note: qaf.notice ?? (picked.length && !qaf.passages.length ? trace.degraded : undefined),
        });
      } catch (err) {
        send({
          error: "Something went wrong answering that.",
          detail: err instanceof Error ? err.message : String(err),
        });
      } finally {
        // Defensive: a stream the client abandoned is already closed, and
        // throwing here would surface as "failed to pipe response" for a
        // request that had in fact completed.
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      // Nginx and some proxies buffer streamed responses, which would collapse
      // the whole point of showing the work as it happens.
      "X-Accel-Buffering": "no",
    },
  });
}
