/**
 * GET /api/library/english?b=<book>&s=<surah>&g=<first āyah of the passage>&p=<a>-<b>
 *
 * English for paragraphs a..b of one passage of a stored Library book (those
 * with no recording, so no subtitles): read under the Arabic in the reader.
 *
 * - Machine translation, labelled so in the reader. A paragraph is translated the
 *   first time anyone opens it; the answer is the same for everyone, so the CDN
 *   keeps it and nobody pays for it twice. The reader asks for paragraphs in
 *   fixed groups (lib/library/wrap.ts chunkParas), so the cache keys match.
 * - Āyāt are never machine-translated: each quoted āyah goes to the model as a
 *   marker (⟦1⟧) and comes back as a marker, and the reader puts the Arabic
 *   (King Fahd text) in its place.
 * - Groq, as the word meanings: qwen3 first, gpt-oss-20b when it is busy. Signed-in
 *   readers only, since it spends the allowance.
 */
import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionOrNull } from "@/lib/session";
import { bookById } from "@/lib/library/books";
import { storedGroups } from "@/lib/library/text";
import { forTranslation, needsEnglish, splitBlocks, unvowelled } from "@/lib/library/wrap";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 30;

const MODELS = [process.env.GROQ_GLOSS_MODEL ?? process.env.GROQ_MODEL ?? "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];

const SYSTEM = `You translate classical Arabic Qur'anic commentary into clear, faithful, readable English for a student.
You get numbered paragraphs. Translate each one in full, in order, adding nothing and leaving nothing out.
Markers like ⟦1⟧ stand for quotations from the Qur'an. Keep every marker exactly once, where that quotation belongs in the English sentence, and never translate, paraphrase or add the words a marker stands for.
Write "Allah", "the Prophet ﷺ" for صلى الله عليه وسلم, and transliterate names (Ibn Kathīr, al-Ṭabarī). Keep numbers such as 1- and references such as [al-Baqarah: 2] as they are. A bare source citation such as ((تفسير ابن جرير)) (24/737) becomes (Tafsīr Ibn Jarīr, 24/737).
Never use em dashes or en dashes: use commas or brackets.
No notes or opinions of your own.
Reply with JSON only: {"en": ["paragraph 1 in English", "paragraph 2 in English", ...]} with exactly one string per paragraph.`;

const memo = new Map<string, string[]>();

export async function GET(req: NextRequest) {
  if (!(await getSessionOrNull())) return NextResponse.json({ error: "Sign in to read the English." }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const book = bookById(sp.get("b") ?? "");
  const surah = Number(sp.get("s"));
  const from = Number(sp.get("g"));
  const range = /^(\d{1,3})-(\d{1,3})$/.exec(sp.get("p") ?? "");
  if (!book?.stored || !(surah >= 1 && surah <= 114) || !(from >= 1) || !range) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const a = Number(range[1]), b = Number(range[2]);
  if (b < a || b - a > 7) return NextResponse.json({ error: "Too many paragraphs at once." }, { status: 400 });

  const key = `${book.id}/${surah}/${from}/${a}-${b}`;
  const hit = memo.get(key);
  if (hit) return done(hit);

  let paras: { text: string; quotes: string[] }[];
  try {
    const g = (await storedGroups(book.id, surah)).find((x) => x.from === from);
    if (!g) return NextResponse.json({ error: "Not found" }, { status: 404 });
    paras = splitBlocks(g.html).filter(needsEnglish).slice(a, b + 1).map((x) => forTranslation(x.html));
  } catch {
    return NextResponse.json({ error: "The text could not be loaded." }, { status: 502 });
  }
  if (!paras.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (paras.reduce((n, p) => n + unvowelled(p.text).length, 0) > 3200) return NextResponse.json({ error: "Too long at once." }, { status: 400 });

  // Put into English once, then kept. A database fault only means asking the model again.
  const src = createHash("sha1").update(paras.map((p) => p.text).join("\n")).digest("hex");
  try {
    const kept = await db.$queryRaw<{ en: string[] }[]>`select "en" from "LibraryEnglish" where "key" = ${key} and "src" = ${src}`;
    if (kept[0]) { memo.set(key, kept[0].en); return done(kept[0].en); }
  } catch (e) { console.error("[library english] read", e); }

  // A book with its own English never gets the small model's: it misread the terms of rhetoric.
  if (book.ownEnglish) return NextResponse.json({ error: "The English of this passage is not written yet." }, { status: 404 });

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Translation is not set up here." }, { status: 503 });

  try {
    let res: Response | null = null;
    for (const model of MODELS) {
      res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model, temperature: 0, max_tokens: 3000, reasoning_effort: model.includes("gpt-oss") ? "low" : "none",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: paras.map((p, i) => `${i + 1}. ${unvowelled(p.text)}`).join("\n\n") },
          ],
        }),
        signal: AbortSignal.timeout(25000),
      });
      if (res.status !== 429 && res.status < 500) break;     // busy or down: the next model
    }
    if (!res || res.status === 429) return NextResponse.json({ error: "Busy for a moment." }, { status: 503, headers: { "Retry-After": "8" } });
    if (!res.ok) return NextResponse.json({ error: "The English could not be fetched." }, { status: 502 });
    const j = await res.json();
    const raw = JSON.parse(j.choices?.[0]?.message?.content ?? "{}") as { en?: unknown };
    const list = Array.isArray(raw.en) ? raw.en : [];
    if (list.length !== paras.length) return NextResponse.json({ error: "The English came back incomplete." }, { status: 502 });
    // Markers the paragraph doesn't have are dropped; the Arabic text of an āyah is never taken from the model.
    const en = list.map((t, i) => {
      const n = paras[i].quotes.length;
      return String(t ?? "").replace(/\s*[—–]\s*/g, ", ").replace(/,\s*,/g, ",").replace(/\s+/g, " ").trim()
        .replace(/⟦(\d+)⟧/g, (m, d: string) => (Number(d) >= 1 && Number(d) <= n ? m : ""))
        .slice(0, 8000);
    });
    if (memo.size > 3000) memo.clear();
    memo.set(key, en);
    if (en.every(Boolean)) {
      await db.$executeRaw`insert into "LibraryEnglish" ("key", "src", "en") values (${key}, ${src}, ${JSON.stringify(en)}::jsonb)
        on conflict ("key") do update set "src" = excluded."src", "en" = excluded."en", "createdAt" = now()`
        .catch((e) => console.error("[library english] write", e));
    }
    return done(en);
  } catch {
    return NextResponse.json({ error: "The English could not be fetched." }, { status: 502 });
  }
}

function done(en: string[]) {
  return NextResponse.json({ en }, { headers: { "Cache-Control": "public, s-maxage=31536000, stale-while-revalidate=86400" } });
}
