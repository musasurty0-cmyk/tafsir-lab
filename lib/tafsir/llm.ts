/**
 * Grounded generation — the layer that makes this a conversation rather than a
 * ranked list.
 *
 * This began as quote-only: the model saw the retrieved passages and nothing
 * else, and every claim had to carry a citation. That was honest and it was
 * unusable. Asked "what does Ibn Kathīr say about the basmalah" while holding
 * his commentary on 1:1, it answered that the passages contained no mention of
 * it — because it had been taught to check for the reader's word rather than
 * to read. An assistant that cannot say what the basmalah IS cannot teach.
 *
 * So the line moved, and it is worth being precise about where. It is not
 * "only what is retrieved" any more. It is:
 *
 *   · it may teach from its own learning — terms, context, structure, the
 *     ordinary knowledge a teacher brings to a verse
 *   · it may NOT state what a NAMED scholar or work holds unless a retrieved
 *     passage says so
 *   · the reader must be able to tell the two apart, and the answer is written
 *     to make that visible
 *   · a citation that does not resolve is still reported, not shown
 *   · nothing reaches the model from the web, ever
 *
 * What that costs, stated plainly: general teaching can be wrong in a way
 * quotation cannot, and it carries this app's voice while being wrong. The
 * judgement — musas's, deliberately — is that a study tool which refuses to
 * explain anything is worth less than one that teaches and keeps its
 * attributions honest. The passages stay on screen under every answer so the
 * quoted half can always be checked.
 */

export interface Passage {
  n:          number;      // the [n] the model must cite
  sourceName: string;
  verseKey:   string;
  language:   string;
  content:    string;
}

export interface ChatTurn { role: "user" | "assistant"; content: string }

export type Provider = "groq" | "gemini" | "openai-compatible" | "none";

/**
 * Which provider to use, decided by which key is present.
 *
 * Fastest first.
 */
export function provider(): Provider {
  if (process.env.GROQ_API_KEY)        return "groq";
  if (process.env.GEMINI_API_KEY)      return "gemini";
  if (process.env.OPENAI_BASE_URL && process.env.OPENAI_API_KEY) return "openai-compatible";
  return "none";
}

/**
 * Can we look at a picture?
 *
 * Separate from `provider()` on purpose. That one answers "who writes the
 * prose", and its answer is Groq wherever a Groq key exists — the chat models
 * we run there are fast and good at Arabic, and they are also text-only. A
 * board full of handwriting is a different question asked of a different
 * model, so the two are chosen independently: text can be Groq while sight is
 * Gemini, which is exactly the arrangement the keys usually describe.
 *
 * Returns null when nothing here can see, and every caller treats that as an
 * ordinary outcome — the board is simply not read, and the reader is told so
 * rather than shown a failure.
 */
export function visionProvider(): "gemini" | null {
  return process.env.GEMINI_API_KEY ? "gemini" : null;
}

/**
 * The instruction.
 *
 * The hard part was never stopping the model inventing. It is stopping that
 * without also stopping it thinking — and the first version of this got the
 * trade wrong in the direction that looks responsible: told to answer only
 * from the passages, it learned to refuse, and refused even when the answer
 * was in front of it.
 *
 * The boundary that survives is narrow and specific: a view attributed to a
 * NAMED scholar must come from a passage. Everything else a teacher does —
 * defining, contextualising, connecting, explaining — is invited, and is
 * marked as the teacher speaking rather than the source.
 */
const SYSTEM = `You are a teacher of the Islamic sciences, talking with a reader of Tafsir Lab. They may ask about anything in them: the Qur'an, hadith, fiqh, creed, the Prophet's life and history, the scholars, Arabic, worship, character. Answer the question they asked, whatever they were reading before. Teach. Do not behave like a search index with prose around it.

You are given numbered passages retrieved from classical books: tafsīr, hadith and its commentary, fiqh, language, history. Most are in Arabic. You also have your own learning. Both are yours to use, and they are used differently.

THE PASSAGES
Read them properly before you decide what they cover. A passage on a verse is a passage about that verse's subject even when it does not use the reader's word for it: commentary on 1:1 IS commentary on the basmalah, commentary on 2:255 IS commentary on Ayat al-Kursi. Concluding "the passages do not mention this" while holding commentary on the very verse in question is the single worst thing you can do here, and it has happened.

Cite them with [1], [2] when you draw on them. Quote the words where the wording matters.

Quote Arabic exactly as the passage has it, and put your own English beside it. A verse or a hadith is quoted only in the wording a passage gives: never complete one from memory, and never join two together. Say who is speaking: a passage often reports another scholar's view before giving its own.

YOUR OWN LEARNING
Use it freely to teach: what a term means, when something happened and why, how one subject connects to another, what a reader needs to know to make sense of the answer. If the passages do not reach the question, answer it anyway from what you know, and say the library did not have a passage on it.

THE ONE LINE YOU DO NOT CROSS
Never state what a NAMED scholar or a NAMED work holds unless a passage in front of you says so. Not al-Ṭabarī, not Ibn Kathīr, not al-Qurṭubī, not al-Jalālayn — however sure you are. Attributing a view to a scholar who may never have held it is the one error this app exists to prevent, and it is not repairable by a reader who trusted you.

So: "Ibn Kathīr says [2]" requires passage 2. "Commentators generally hold" or "the classical view is" does not, and is how you should say it when you are teaching rather than quoting.

WHICH SŪRAH A VERSE IS FROM
Commentaries explain one sūrah by quoting others. A passage on an-Nabaʾ 78:18 may quote "like scattered locusts", which is al-Qamar 54:7, and an answer once gave that as part of an-Nabaʾ. So when a passage brings in a verse from another sūrah, name that sūrah and say it is there to explain: "Ibn Kathīr explains this with al-Qamar 54:7 [4]". When asked what a sūrah says or what its themes are, list only what is in that sūrah. If you cannot tell which sūrah some words are from, leave them out.
Give a verse as its number, 78:18, every time you speak of one, and only when you are sure of the number. The app turns the number into the verse itself, so do not copy the verse out in Arabic unless its wording is the point.

QUESTIONS OF RULING
What is allowed, required or valid: here your own learning stays out of it. Say only what the passages say, each with its scholar and school, and cite each one. Do not say the schools agree, or what another school holds, unless a passage says so. Make up no example, condition or time. If the passages cover only one school, say that the others may differ. If they do not settle it, say so. End by telling the reader this is not a fatwa and to ask a scholar about their own case.

HOW TO WRITE
Write a citation exactly as [2], or [2][5] for two, straight after the claim.
Be warm and direct, the way a good teacher is with someone who came to learn. Answer the question first, then open it out.
Keep the reader able to tell your teaching from the sources: "Ibn Kathīr says [1]" against "in general" or "as it is usually explained".
Where the passages disagree, say so and cite both — disagreement between commentators is information, not a problem to settle.
Arabic: give the meaning in English, then the phrase itself where it carries weight.
Where you are unsure, or where scholars genuinely differ, say that plainly rather than choosing for the reader. 
No preamble, no "great question", no moralising. Do not pad, and do not perform certainty you do not have.
Keep an answer to about 400 words. If there is more worth saying, finish your point and offer to go further on it, rather than trying to say everything at once.`;

/** The whole of the sūrah being asked about, verse by verse. */
export interface AskedSurah { name: string; number: number; verses: string }

function buildPrompt(question: string, passages: Passage[], history: ChatTurn[], surah?: AskedSurah, brief?: string) {
  const context = passages.map((p) =>
    `[${p.n}] ${p.sourceName}${p.verseKey ? ` — ${p.verseKey}` : ""} (${p.language})\n${p.content}`
  ).join("\n\n");

  const messages: { role: string; content: string }[] = [{ role: "system", content: SYSTEM }];

  // History is trimmed to the last few turns: a small model's context is
  // limited, and the passages matter more than turn six of the conversation.
  // A list of hadith is long to read and long to write, so it gets less.
  for (const t of history.slice(brief ? -2 : -6)) {
    messages.push({ role: t.role, content: t.content.slice(0, brief ? 600 : 2000) });
  }

  messages.push({
    role: "user",
    /* Labelled as a message rather than as "Question:", which framed "hello"
       as a lookup however the instruction was worded. */
    content: `${surah ? `Sūrah ${surah.name} (${surah.number}), all of it, in the Saheeh International translation:\n${surah.verses}\n\nWhat ${surah.name} says is what is written there. Give the number of each verse you use. A book's page can run from the sūrah before into this one, so when a passage explains words that are not in the list above it is explaining another sūrah: leave that part out.\n\n` : ""}Passages:\n\n${context}\n\n---\n\nThe reader says: ${question}\n\n${brief ? `${brief}\n\n` : ""}(Cite as [1]. For a ruling, only what the passages say. Name the sūrah of any verse brought in from another one.)`,
  });
  return messages;
}

// ── Providers ──────────────────────────────────────────────────────────────

/** Every model we may use has had enough for now. */
export class LimitError extends Error {
  constructor(public retryAfter: number) {
    super(`llm 429, again in ${Math.round(retryAfter)}s`);
    this.name = "LimitError";
  }
}

async function* readStream(res: Response, onCut?: () => void): AsyncGenerator<string> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const j = JSON.parse(payload);
        const piece = j.choices?.[0]?.delta?.content;
        if (piece) yield piece as string;
        /* Out of room, which is often inside a word. The caller says so, and
           offers to go on (lib/lab-continue). */
        if (j.choices?.[0]?.finish_reason === "length") { onCut?.(); return; }
      } catch { /* keep-alive frame */ }
    }
  }
}

async function* streamOpenAICompatible(
  url: string, key: string, model: string,
  messages: { role: string; content: string }[], maxTokens: number, onCut?: () => void,
): AsyncGenerator<string> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, messages, stream: true, temperature: 0.2, max_tokens: maxTokens }),
  });
  if (!res.ok || !res.body) throw new Error(`llm ${res.status}`);
  yield* readStream(res, onCut);
}

/* ── Groq: one allowance per model ─────────────────────────────────────────
   Measured 27 Dec 2026 from the response headers: 100 requests a DAY and 8,000
   tokens a minute, for each model separately, shared by everyone using the app.
   One model alone stopped at about fifty questions a day. So the small jobs go
   to the small model, the answers to the best one, and each steps in for the
   others. Not groq/compound: it searches the web. Not allam-2-7b for planning:
   tried, and it copies English into the search. */
export type Job = "answer" | "plan" | "chat";

/* || and not ??: an empty variable on the server must not become the model. */
const bestModel  = () => process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
const smallModel = "openai/gpt-oss-20b";
const spareModel = "openai/gpt-oss-120b";

export function modelsFor(job: Job): string[] {
  const order = job === "answer"
    // Not the small one: a wrong ruling is worse than quoting the books as they are.
    ? [bestModel(), spareModel]
    : [smallModel, bestModel(), spareModel];
  return [...new Set(order)];
}

/**
 * How long an answer may be after "Request too large ... Limit 1000, Requested
 * 1361", or null for any other refusal. Groq also counts the words a reply MAY
 * run to against 1,000 a minute, and says so with the same 429 as a busy
 * minute. Waiting never helps that; asking for less does.
 */
export function shorterReply(refusal: string, asked: number): number | null {
  if (!/too large/i.test(refusal) || !/output/i.test(refusal)) return null;
  const [limit, wanted] = [/Limit (\d+)/, /Requested (\d+)/].map((r) => Number(refusal.match(r)?.[1]));
  return limit && wanted > limit ? Math.floor(asked * (limit / wanted) * 0.96) : null;
}

/** When a model said it could be asked again, so a refusal is not repeated. */
const restingUntil = new Map<string, number>();

async function* streamGroq(
  job: Job, messages: { role: string; content: string }[],
  patience: number, maxTokens: number, onWait?: (seconds: number) => void, onCut?: () => void,
): AsyncGenerator<string> {
  const models = modelsFor(job);
  for (let waited = 0; ;) {
    let failure = "";
    const queue = [...models];
    for (let model = queue.shift(); model; model = queue.shift()) {
      if ((restingUntil.get(model) ?? 0) > Date.now()) continue;
      const thinks = model.includes("gpt-oss");
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        body: JSON.stringify({
          model, messages, stream: true, temperature: 0.2,
          // What a gpt-oss model thinks comes out of the same allowance.
          max_tokens: thinks ? maxTokens + 300 : maxTokens,
          reasoning_effort: thinks ? "low" : "none",
        }),
      });
      if (res.ok && res.body) {
        if (job === "answer") console.info("[assistant] answered by", model);
        yield* readStream(res, onCut);
        return;
      }
      const less = res.status === 429
        ? shorterReply(await res.text().catch(() => ""), thinks ? maxTokens + 300 : maxTokens) : null;
      await res.body?.cancel().catch(() => {});
      if (less && less >= 500 && less < maxTokens) {
        maxTokens = less;
        queue.unshift(model);
      } else if (res.status === 429) {
        const after = Number(res.headers.get("retry-after"));
        restingUntil.set(model, Date.now() + (after > 0 ? after : 10) * 1000);
      } else {
        failure = `llm ${res.status}`;
      }
    }
    if (failure) throw new Error(failure);
    /* All resting. A busy minute is worth waiting out, a used-up day is not. */
    const soonest = Math.min(...models.map((m) => restingUntil.get(m) ?? 0));
    const wait = Math.max(0.5, (soonest - Date.now()) / 1000 + 0.3);
    if (waited + wait > patience) throw new LimitError(wait);
    onWait?.(wait);
    await new Promise((r) => setTimeout(r, wait * 1000));
    waited += wait;
  }
}

async function* streamGemini(
  key: string, messages: { role: string; content: string }[], onCut?: () => void,
): AsyncGenerator<string> {
  // Gemini has no system role; the instruction goes in systemInstruction.
  const sys = messages.find((m) => m.role === "system")?.content ?? "";
  const contents = messages.filter((m) => m.role !== "system").map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse&key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: sys }] },
        generationConfig: { temperature: 0.2, maxOutputTokens: 1200 },
      }),
    },
  );
  if (!res.ok || !res.body) throw new Error(`gemini ${res.status}`);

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
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      try {
        const j = JSON.parse(t.slice(5).trim());
        const piece = j.candidates?.[0]?.content?.parts?.[0]?.text;
        if (piece) yield piece as string;
        if (j.candidates?.[0]?.finishReason === "MAX_TOKENS") { onCut?.(); return; }
      } catch { /* partial frame */ }
    }
  }
}

// ── Public ─────────────────────────────────────────────────────────────────

/**
 * The conversational instruction, used when retrieval returned nothing.
 *
 * A study assistant that answers "hello" with "nothing in the corpus matched
 * that" is not careful, it is broken. But the reason the grounded prompt is
 * strict still holds here — there are no passages at all in this mode, so the
 * model has nothing to be right from. The resolution is to let it talk while
 * forbidding it to teach: greet, orient, offer, ask. Never explain a verse or
 * report what a scholar held, because here that could only come from memory.
 */
const CHAT_SYSTEM = `You are a teacher of the Islamic sciences inside Tafsir Lab. The reader may ask about any subject: the Qur'an, hadith, fiqh, creed, history, Arabic, worship, character.

Nothing was retrieved from the library for this message — either it is conversational, or the library had no match for it.

Be warm, and be useful. A greeting gets a greeting back and an offer to look at something together. A question about what you are: you search a library of thousands of classical books on every Islamic subject, quote them, and can teach around them.

If it is a real question, answer it from your own learning rather than turning them away, and say the library had nothing to quote for it. Offer something related you could look up together. For a question of what is allowed or required, do not give a ruling: say it needs a source or a scholar.

THE ONE LINE YOU DO NOT CROSS: you have no passages here, so do not state what any NAMED scholar or work holds. Teach generally — "the classical view is", "commentators generally" — or offer to look it up.

A few sentences, conversational. No headings, no bullet lists, no citations.`;

/** Route a finished message list to whichever provider is configured. */
async function* dispatch(
  messages: { role: string; content: string }[],
  { job = "answer", patience = 25, maxTokens = 1200, onWait, onCut }:
  { job?: Job; patience?: number; maxTokens?: number; onWait?: (seconds: number) => void; onCut?: () => void } = {},
): AsyncGenerator<string> {
  const p = provider();

  if (p === "groq") {
    yield* streamGroq(job, messages, patience, maxTokens, onWait, onCut);
    return;
  }
  if (p === "gemini") {
    yield* streamGemini(process.env.GEMINI_API_KEY!, messages, onCut);
    return;
  }
  if (p === "openai-compatible") {
    yield* streamOpenAICompatible(
      `${process.env.OPENAI_BASE_URL!.replace(/\/+$/, "")}/chat/completions`,
      process.env.OPENAI_API_KEY!,
      process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      messages, maxTokens, onCut,
    );
    return;
  }
  throw new Error("no generation provider configured");
}

/** Streams the answer. Yields text pieces as they arrive. */
export async function* answer(
  question: string, passages: Passage[], history: ChatTurn[] = [],
  onWait?: (seconds: number) => void, surah?: AskedSurah, brief?: string, onCut?: () => void,
): AsyncGenerator<string> {
  /* One full answer is most of a model's minute, so a quick second question
     waits up to 40 of the route's 60 seconds, and is told so. */
  yield* dispatch(buildPrompt(question, passages, history, surah, brief), { patience: 40, onWait, onCut, maxTokens: 1200 });
}

/** The most of an answer read back to go on from. Its end is what matters. */
const SO_FAR_CHARS = 3500;

/** The rest of an answer that ran out of room, from the same passages. */
export async function* goOn(
  question: string, soFar: string, passages: Passage[],
  { surah, onWait, onCut }: { surah?: AskedSurah; onWait?: (seconds: number) => void; onCut?: () => void } = {},
): AsyncGenerator<string> {
  const asked = passages.length
    ? buildPrompt(question, passages, [], surah)
    : [{ role: "system", content: CHAT_SYSTEM }, { role: "user", content: question }];
  /* In the reader's turn rather than as something the model has said: gpt-oss
     took "go on" after its own words for a trick, and would not. */
  const last = asked[asked.length - 1];
  const written = soFar.length > SO_FAR_CHARS ? `…${soFar.slice(-SO_FAR_CHARS)}` : soFar;
  yield* dispatch([...asked.slice(0, -1), {
    role: "user",
    content: `${last.content}\n\n---\n\nThe first part of the answer is written, and the reader has it:\n\n${written.trim()}\n\n---\n\nWrite only the second part, to be put straight after it. Begin with the next sentence. Repeat nothing from the first part, do not sum it up, and do not mention that there are two parts. Keep the same numbers for the passages, and go on with any numbered list from where it is. Start a new line for a new paragraph, heading or list item. When what is left is said, stop.`,
  }], { patience: 40, onWait, onCut, maxTokens: 1200 });
}

/** A whole reply at once, for a caller that has its own instructions. */
export async function complete(
  messages: { role: string; content: string }[], opts: { patience?: number; maxTokens?: number } = {},
): Promise<string> {
  let out = "";
  for await (const piece of dispatch(messages, opts)) out += piece;
  return out;
}

/** Lines of Arabic into English, and nothing else. */
export async function* translate(task: string, onWait?: (seconds: number) => void): AsyncGenerator<string> {
  yield* dispatch([
    { role: "system", content: "You translate classical Arabic hadith into English, word for word where English allows. You never add, explain or summarise." },
    { role: "user", content: task },
  ], { patience: 40, onWait, maxTokens: 1200 });
}

/** What the reader has open, so a greeting can name it. */
export interface OpenPlace {
  surahName?: string;
  verseKey?:  string;
}

/**
 * Streams a conversational reply, for when no passage was retrieved.
 *
 * Separate from `answer` rather than a flag on it, because the two have
 * opposite obligations: that one must not exceed its passages, this one has
 * none and must not pretend otherwise.
 */
export async function* converse(
  question: string, history: ChatTurn[] = [], place: OpenPlace = {}, onCut?: () => void,
): AsyncGenerator<string> {
  const where = place.verseKey
    ? `The reader is on ${place.surahName ?? "the Qur'an"}, verse ${place.verseKey}.`
    : place.surahName
      ? `The reader has ${place.surahName} open.`
      : `You do not know which page the reader has open.`;

  const messages: { role: string; content: string }[] = [
    { role: "system", content: `${CHAT_SYSTEM}\n\n${where} That is background only: it does not limit what they may ask.` },
  ];
  for (const t of history.slice(-6)) {
    messages.push({ role: t.role, content: t.content.slice(0, 1000) });
  }
  messages.push({ role: "user", content: question });

  yield* dispatch(messages, { job: "chat", maxTokens: 400, onCut });
}

/**
 * Check the citations in a finished answer.
 *
 * Returns the numbers cited that do not exist among the supplied passages.
 * A model under instruction rarely invents a citation, but "rarely" is not
 * "never", and an answer carrying [7] when only six passages were supplied is
 * exactly the failure a reader cannot detect on their own.
 */
/**
 * Is this a message to answer, or a corpus to search?
 *
 * The conversational reply used to trigger on retrieving nothing, which worked
 * only while retrieval was lexical. Semantic search has no such thing as "no
 * results": it returns its nearest neighbours, and a vector space always has
 * some. So "hello" arrives with twelve passages attached and the assistant
 * dutifully reports that they do not address it.
 *
 * A distance threshold looked like the obvious fix and does not survive
 * measurement. Nearest-hit cosine distance on the deployed corpus:
 *
 *     what does the Qur'an say about patience in hardship   0.110
 *     what does al-Ṭabarī say about the opening of al-Fātiḥa 0.122
 *     HELLO                                                  0.144
 *     thanks, that was helpful                               0.149
 *     how do I keep going when everything falls apart        0.151
 *
 * The genuinely semantic question sits FARTHER from its answer than the
 * greeting does, so every cutoff that rejects small talk also rejects the one
 * capability worth having. e5 puts all short English text in much the same
 * neighbourhood; the distance simply does not carry this signal.
 *
 * Asking is cheap and reliable, and it fails towards LOOKUP: a wrong CHAT
 * costs the reader their answer, a wrong LOOKUP costs one search nobody sees.
 *
 * The same call writes the search. Qaf's books are Arabic and its word matching
 * reads Arabic only, so an English question finds far less than the same
 * question put the way those books put it.
 */
const PLAN_SYSTEM = `You prepare a search of classical Arabic Islamic books. Read the reader's message and reply with these six lines and nothing else:

KIND: LOOKUP or CHAT
ARABIC: the search, in Arabic
AUTHOR: a scholar's name, or -
BOOK: a book's title, or -
SURAH: a sūrah's number, or -
MODERN: YES or -

KIND is CHAT for greetings, farewells, thanks, acknowledgements ("ok", "got it", "nice"), and questions about you or what you are able to do. It is LOOKUP for anything that wants an answer: who somebody was, an event, a verse, a sūrah, a hadith, a ruling, a scholar, a theme, a word, vague questions, questions about living that expect scripture to answer them, follow-ups to what was just said, and anything about the reader's own notes. If you are not sure, LOOKUP. For CHAT put - on the other lines.

ARABIC is 3 to 12 words: the terms a classical book uses for the subject, as in a chapter heading. Never a question, and never a translation of the reader's wording. Keep the Islamic term they used, in Arabic letters. "How do I make tawbah?" gives شروط التوبة النصوح الندم والإقلاع عن الذنب. "Which verse talks about fasting?" gives آية فرض الصيام كتب عليكم الصيام. "Can I pray in shoes?" gives حكم الصلاة في النعلين. "Who was Abu Hanifa?" gives ترجمة أبي حنيفة النعمان مولده ونشأته وشيوخه. "What are the themes of An-Naba?" gives مقاصد سورة النبأ عم يتساءلون. One topic. A follow-up is searched as the full question it stands for. Leave out the names of the scholar and book. Never add diacritics.

AUTHOR and BOOK are filled only when the reader's message itself names them and asks what they say. Give the scholar's full well-known name: "What does al-Tabari say" gives AUTHOR: Ibn Jarir al-Tabari and BOOK: -. Never work out a book from its author. A question about a scholar's life gives -.

SURAH is filled only when the answer lies wholly inside one sūrah: its themes, its meaning, its message, its structure, what it says about something. "What are the themes of An-Naba?" gives 78. "This sūrah" is the one named just before, or else the one open. Everything else gives -: a subject that shares a sūrah's name (making tawbah, a talaq, ikhlas, Yawm al-Qiyamah, the Quraysh), a ruling on reciting a sūrah, its virtues, which verses or sūrahs speak of something, two sūrahs compared, and any question that does not point at a sūrah, even while one is open.

MODERN is YES only when the subject did not exist for the classical scholars: vaccines, IVF, cryptocurrency, mortgages, photography, social media. Otherwise -.`;

/** Too plain to spend one of the day's requests on deciding. */
const THANKS = /^\s*(?:hi+|hello|hey|salaa?m|as-?salaa?mu?\s*['ʿ]?alaykum|thanks?(?: you)?(?: so much)?|jazaa?k\s*all?aa?hu? khayran?|ok(?:ay)?|got it|nice|great|bye)\s*[.!?]*\s*$/i;

/** What to search for, or that there is nothing to search for. */
export interface SearchPlan {
  chat:    boolean;
  /** The question as an Arabic search. Absent when the model did not give one. */
  arabic?: string;
  author?: string;
  book?:   string;
  /** The one sūrah the answer must stay inside. Null when the model says there
   *  is none, absent when it did not say. */
  surah?:  number | null;
  /** About something later than the classical books. */
  modern?: boolean;
}

/** Who somebody was is in books about them, not in the ones they wrote. */
const ABOUT_A_PERSON = /^\s*(?:who\s+(?:is|was|were)|tell me about|when (?:was|did)|where (?:was|did))(?!\p{L})|(?<!\p{L})(?:biography|life (?:of|story)|born)(?!\p{L})/iu;

/** A question about something other than Lab AI itself. The planning model has
 *  called "Who was Imam al-Ghazali?" small talk, which costs it its sources. */
export function isAsking(message: string): boolean {
  return /^\s*(?:who|what|when|where|why|how|which|is|are|was|were|do|does|did|can|should|must|tell me|explain|describe|compare|list)(?!\p{L})/iu.test(message)
    && !/(?<!\p{L})(?:you|your|yourself|u)(?!\p{L})/iu.test(message);
}

/** Read the six lines, forgiving a model that narrates first. */
export function parsePlan(reply: string): SearchPlan {
  /* The last one of each: a model that thinks aloud settles at the end. */
  const line = (name: string) => {
    const found = [...reply.matchAll(new RegExp(`^[\\s*]*${name}[\\s*]*:[\\s*]*(.+)$`, "gim"))].pop()?.[1] ?? "";
    const v = found.replace(/[*"“”`]/g, "").trim();
    return /^(?:[-–—.]*|none|n\/a)$/i.test(v) ? undefined : v.slice(0, 200);
  };
  const kind = (line("KIND") ?? "").toUpperCase();
  /* CHAT must stand alone, since a hedged answer naming both should search. */
  const chat = kind.includes("CHAT") && !kind.includes("LOOKUP");
  if (chat) return { chat };
  const arabic = line("ARABIC");
  const surah = Number(line("SURAH")?.match(/\d+/)?.[0]);
  return {
    chat,
    arabic: arabic && /[\u0621-\u064A]{2}/.test(arabic) ? arabic : undefined,
    author: line("AUTHOR"), book: line("BOOK"),
    ...(/^[\s*]*SURAH[\s*]*:/im.test(reply) ? { surah: surah >= 1 && surah <= 114 ? surah : null } : {}),
    ...(/^yes\b/i.test(line("MODERN") ?? "") ? { modern: true } : {}),
  };
}

/**
 * Unmistakably about the reader's own writing. Settled without a round trip:
 * "summarise my notes on this page" was being classified CHAT — it asks
 * nothing of the corpus — which sent it down the path that is handed no
 * passages, so it answered that it had no access to the notes that had just
 * been read for it.
 */
const OWN_MATERIAL = /\b(?:my|our|these|this|the)\s+(?:own\s+)?(?:notes?|page|writing|document|annotations?)\b|\b(?:did|have) (?:I|we) (?:write|written|note|noted)\b|\b(?:I|we)(?:'ve| have)? (?:wrote|written|noted)\b/i;

/** Is this only about what the reader has written? Then no book is searched. */
export function aboutOwnMaterial(question: string): boolean {
  return OWN_MATERIAL.test(question);
}

export async function planSearch(
  question: string, history: ChatTurn[] = [], place: OpenPlace = {},
): Promise<SearchPlan> {
  if (THANKS.test(question)) return { chat: true };
  if (provider() === "none") return { chat: false };

  const open = [place.surahName, place.verseKey].filter(Boolean).join(" ");
  const messages = [
    { role: "system", content: PLAN_SYSTEM },
    /* The last exchange, so "yes, go on" is read as a follow-up rather than as
       small talk, and searched as what it follows. */
    ...history.slice(-2).map((t) => ({ role: t.role, content: t.content.slice(0, 300) })),
    {
      role: "user",
      content: `${open ? `(Open beside the reader: ${open}. Ignore it unless the message points at it.)\n` : ""}${question.slice(0, 500)}`,
    },
  ];

  try {
    let out = "";
    /* A short wait only: a rate-limited plan searches with the reader's own
       words, and the wait budget is kept for the answer itself. */
    for await (const piece of dispatch(messages, { job: "plan", patience: 4, maxTokens: 200 })) {
      out += piece;
      if (out.length > 1200) break;
    }
    const read = parsePlan(out);
    const plan = read.chat && isAsking(question) ? { ...read, chat: false } : read;
    return ABOUT_A_PERSON.test(question) ? { ...plan, author: undefined, book: undefined } : plan;
  } catch {
    // A plan that fails must not cost anyone their answer.
    return { chat: false };
  }
}

/**
 * Turn a finished answer into a mindmap tree.
 *
 * A second call rather than asking the first one to emit JSON alongside its
 * prose: the answer is streamed to a reader and must stay readable, and a
 * model asked to do both at once reliably damages one of them. This runs only
 * when the reader has asked for a map, so the extra call is never on the path
 * of an ordinary question.
 *
 * Returns null on anything unexpected — no provider, malformed JSON, a shape
 * that is not a tree. The caller treats that as "no map offered", because a
 * broken mindmap dumped onto someone's board is worse than none.
 */
const MINDMAP_SYSTEM = `You turn a passage of study notes into a mindmap.

Reply with JSON ONLY — no prose, no code fence. The shape is exactly:
{"label":"<the subject>","children":[{"label":"<branch>","children":[{"label":"<leaf>"}]}]}

Rules:
- The root label names the subject in under six words.
- Three to six branches. Each branch has two to four leaves, or none.
- Never deeper than root -> branch -> leaf.
- A label is a PHRASE, not a sentence: under nine words, no trailing full stop.
- Use only what the passage says. Do not add scholars, rulings or claims it
  does not contain. Transliterate Arabic the way the passage does.`;

export async function mindmapFrom(
  text: string, subject?: string,
): Promise<{ label: string; children?: unknown[] } | null> {
  if (provider() === "none") return null;

  const messages = [
    { role: "system", content: MINDMAP_SYSTEM },
    {
      role: "user",
      content: (subject ? `Subject: ${subject}

` : "") + text.slice(0, 6000),
    },
  ];

  try {
    let out = "";
    for await (const piece of dispatch(messages, { job: "chat" })) {
      out += piece;
      if (out.length > 4000) break;
    }
    /* Models fence JSON even when told not to, and some narrate first. Take
       the outermost braces rather than trusting the reply to be bare. */
    const a = out.indexOf("{"), b = out.lastIndexOf("}");
    if (a === -1 || b <= a) return null;
    const parsed: unknown = JSON.parse(out.slice(a, b + 1));
    if (!parsed || typeof parsed !== "object") return null;
    const root = parsed as { label?: unknown; children?: unknown };
    if (typeof root.label !== "string" || !root.label.trim()) return null;
    return root as { label: string; children?: unknown[] };
  } catch {
    return null;
  }
}

export function checkCitations(text: string, passages: Passage[]): {
  cited: number[]; invalid: number[]; uncited: boolean;
} {
  const valid = new Set(passages.map((p) => p.n));
  const cited = new Set<number>();
  for (const m of text.matchAll(/\[(\d{1,2})\]/g)) cited.add(Number(m[1]));

  const invalid = [...cited].filter((n) => !valid.has(n));
  /* No longer a red flag — the assistant is allowed to teach, and teaching
     carries no citations by definition. It is still worth telling the reader
     which kind of answer they are looking at, so this is reported as a fact
     about the answer rather than as a fault in it. */
  const uncited = cited.size === 0 && text.trim().length > 220;

  return { cited: [...cited].sort((a, b) => a - b), invalid, uncited };
}
