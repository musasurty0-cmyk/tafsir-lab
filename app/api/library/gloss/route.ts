/**
 * GET /api/library/gloss?w=<word>&s=<sentence>&b=<book>
 *
 * The meaning of one word of a tafsīr, as it is used in the sentence being
 * read. Tapping a word in the Library reader asks for this.
 *
 * - Machine translation, and labelled so in the reader. The commentary has no
 *   word-by-word English anywhere, so a model reads the word in its sentence.
 *   Āyāt never come here: their words use quran.com's published word by word.
 * - Groq's qwen3 first (fast, the best Arabic of the models there), gpt-oss-20b
 *   when it is busy; each model has its own allowance. The subtitle pipeline
 *   that still runs uses gpt-oss-120b, so a reader's taps never compete with it.
 * - Signed-in readers only (it spends the Groq allowance). The answer is the
 *   same for everyone, so the CDN keeps it: a word in a sentence is asked once.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSessionOrNull } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 20;

const MODELS = [process.env.GROQ_GLOSS_MODEL ?? process.env.GROQ_MODEL ?? "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];
const ARABIC = /[؀-ۿ]/;
const memo = new Map<string, Gloss>();

interface Gloss { gloss: string; base: string; root: string; pos: string; note: string }

const SYSTEM = `You explain single Arabic words from classical Qur'anic commentary (tafsir) to an English-speaking student.
Given one word and the sentence it appears in, reply with JSON only:
{"gloss": "its meaning IN THIS SENTENCE, 1 to 6 English words, include an attached pronoun or particle if the word has one, e.g. 'and their Lord'",
 "base": "the dictionary form in fully vowelled Arabic (singular noun, or past-tense he-form of a verb)",
 "root": "the root letters separated by spaces, e.g. ك ت ب, or empty for particles and foreign names",
 "pos": "noun | verb | particle | name",
 "note": "one short plain sentence on grammar or usage only if it helps a learner, otherwise empty"}
Translate this word only: do not carry in a negation or any meaning from the words around it (in "لا تدركه" the word تدركه is "perceives it").
Particles and pronouns have no root. No opinions about the religious content. No extra keys.`;

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export async function GET(req: NextRequest) {
  if (!(await getSessionOrNull())) return NextResponse.json({ error: "Sign in to look words up." }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const w = (sp.get("w") ?? "").replace(/[^؀-ۿݐ-ݿ]/g, "").slice(0, 40);
  const s = (sp.get("s") ?? "").slice(0, 400);
  const book = (sp.get("b") ?? "").replace(/[^a-z-]/g, "").slice(0, 20);
  if (!w || !ARABIC.test(w)) return NextResponse.json({ error: "Not an Arabic word." }, { status: 400 });

  const key = `${w}\u0000${s}`;
  const hit = memo.get(key);
  if (hit) return done(hit);

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Word meanings are not set up here." }, { status: 503 });

  try {
    let res: Response | null = null;
    for (const model of MODELS) {
      res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model, temperature: 0, max_tokens: 600, reasoning_effort: model.includes("gpt-oss") ? "low" : "none",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: `Book: ${book || "a tafsir"}\nSentence: ${s || w}\nWord: ${w}` },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (res.status !== 429 && res.status < 500) break;     // busy or down: the next model
    }
    if (!res || res.status === 429) return NextResponse.json({ error: "Busy for a moment. Try again shortly." }, { status: 503, headers: { "Retry-After": "5" } });
    if (!res.ok) return NextResponse.json({ error: "The meaning could not be fetched." }, { status: 502 });
    const j = await res.json();
    const raw = JSON.parse(j.choices?.[0]?.message?.content ?? "{}");
    const pos = ["noun", "verb", "particle", "name"].includes(raw.pos) ? raw.pos : raw.pos === "pronoun" ? "particle" : "";
    const out: Gloss = {
      gloss: clean(raw.gloss, 80), base: clean(raw.base, 40), root: pos === "particle" ? "" : clean(raw.root, 20),
      pos, note: clean(raw.note, 200),
    };
    if (!out.gloss) return NextResponse.json({ error: "No meaning came back." }, { status: 502 });
    if (memo.size > 2000) memo.clear();
    memo.set(key, out);
    return done(out);
  } catch {
    return NextResponse.json({ error: "The meaning could not be fetched." }, { status: 502 });
  }
}

function done(g: Gloss) {
  return NextResponse.json(g, { headers: { "Cache-Control": "public, s-maxage=2592000, stale-while-revalidate=86400" } });
}
