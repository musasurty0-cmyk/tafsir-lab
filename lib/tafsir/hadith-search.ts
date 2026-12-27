/**
 * Finding hadith by their wording rather than their subject: the ones that
 * mention a sūrah, and one the reader has pasted.
 *
 * "Which hadith mention an-Nabaʾ?" was answered with none, when the books have
 * the grey hair, the paired sūrahs and others. And a pasted hadith was turned
 * into a search for its subject, which came back with how many white hairs were
 * counted. Here the words themselves are searched for, and a passage counts
 * only if they are in it.
 *
 * Pure. The searches are lib/qaf's.
 */
import type { QafPassage } from "@/lib/qaf";
import { foldArabic } from "@/lib/arabic/parse";
import { calledBy } from "@/lib/tafsir/surah-called";

/* ── Reading the question ─────────────────────────────────────────────── */

/** Is it hadith they want? Asked of a question that already names a sūrah. */
export function asksForHadith(q: string): boolean {
  const plain = q.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /\b(?:a?hadiths?|ahadeeth|ahaadith|hadeeths?|narrations?|narrated|virtues?|fada'?il)\b/.test(plain)
    || /حديث|أحاديث|احاديث|فضل|فضائل/.test(q);
}

/** Arabic the reader has pasted to ask about, or nothing. A question simply
 *  written in Arabic is not a quotation, unless it is marked or vowelled. */
export function pastedArabic(q: string): string | null {
  const runs = q.match(/[\u0600-\u06FF][\u0600-\u06FF\s«»﴿﴾"،.:]*/g) ?? [];
  const longest = runs.sort((a, b) => b.length - a.length)[0] ?? "";
  if (letters(longest).split(" ").filter(Boolean).length < 4) return null;
  const marked = /[A-Za-z]{2}/.test(q) || /[«﴿"“]/.test(q) || (longest.match(/[\u064B-\u0652]/g)?.length ?? 0) >= 6;
  return marked ? longest.replace(/[«»﴿﴾"]/g, " ").replace(/\s+/g, " ").trim() : null;
}

/** What to search for. The openings first: that is what the reports say. */
export function surahHadithQueries(surah: number): { query: string; scope: "hadith" | "reports" }[] {
  const { titles, openings } = calledBy(surah);
  const title = `سورة ${titles[0]}`, called = openings[0] ?? title;
  const named = called.startsWith("سورة") ? called : `سورة ${called}`;
  return [
    { query: called, scope: "hadith" },
    { query: `${named} قرأ رسول الله صلى الله عليه وسلم`, scope: "reports" },
    { query: `فضل من قرأ ${named}`, scope: "hadith" },
    { query: `${title} قال رسول الله صلى الله عليه وسلم`, scope: "reports" },
  ];
}

/* ── Finding the words in a passage ───────────────────────────────────── */

const LETTER = "\\u0621-\\u064A";
const letters = (s: string) => foldArabic(s).replace(new RegExp(`[^${LETTER}]+`, "g"), " ").trim();

/** "[هود: ٤٦]" is the editor saying where a verse is, not the report. */
const MARK_CLASS = "[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]";
const EDITOR_REF = /[[(][^\])\n]{2,24}[:،]\s*[٠-٩0-9][٠-٩0-9،,\s-]*[\])]/g;

/** The passage's letters, and where each one stands in the original. */
function folded(raw: string): { text: string; at: number[] } {
  const text = raw.replace(EDITOR_REF, (m) => " ".repeat(m.length));
  let out = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/.test(c)) continue;
    const l = letters(c);
    /* "و«المرسلات»" is one word with a quotation mark in it. */
    if (!l && (!out || out.endsWith(" ") || out === "و" || out.endsWith(" و"))) continue;
    out += l || " ";
    at.push(i);
  }
  return { text: out, at };
}

/** Words that show a sūrah is meant, and not the thing it is named after. */
const OF_SURAHS = /سوره|سورت|السور|(?<![\u0621-\u064A])[وف]?(?:قرا|يقرا|اقرا|تقرا|اقراوا|قراءه)|شيبت|اخوات|ركعه|المفصل/;

function mentions(text: string, surah: number): number[] {
  const { titles, openings } = calledBy(surah);
  const find = (name: string) => [...text.matchAll(
    new RegExp(`(?<![${LETTER}])(?:[وف]?[بل]?)${letters(name).split(" ").join(" ")}(?![${LETTER}])`, "g"),
  )].map((m) => m.index);
  const sure = openings.flatMap(find);
  const likely = titles.flatMap(find).filter((i) => OF_SURAHS.test(text.slice(Math.max(0, i - 45), i + 45)));
  return [...new Set([...sure, ...likely])].sort((a, b) => a - b);
}

/** Runs of `n` words. */
const runs = (s: string, n: number) => {
  const w = s.split(" ").filter(Boolean);
  return new Set(w.slice(n - 1).map((_, i) => w.slice(i, i + n).join(" ")));
};
function shared(a: Set<string>, b: Set<string>): number {
  const small = a.size <= b.size ? a : b, big = small === a ? b : a;
  let n = 0;
  for (const t of small) if (big.has(t)) n++;
  return small.size ? n / small.size : 0;
}

/** The words themselves, whatever is joined to them and whatever their order. */
const wordsOf = (s: string) => new Set(s.split(" ").filter((w) => w.length > 2)
  .map((w) => w.replace(/^و(?=و)/, "").replace(/^(?:[وف]?ال|[وفبل](?=.{3}))/, "")));

/** How much of a page to take each side: for the model to read, and to find a
 *  whole report in. */
const READ = [320, 240] as const, WHOLE = [700, 760] as const;
/** The part of a passage around a place in it, cut between words. */
function around(text: string, from: number, to: number, size: readonly [number, number] = READ): string {
  const [BEFORE, AFTER] = size;
  let a = Math.max(0, from - BEFORE), b = Math.min(text.length, to + AFTER);
  /* A page holds several hadith, each under its number: keep to this one. */
  const heads = [...text.matchAll(/(?<![٠-٩])[٠-٩]{2,6}(?:\s*\/\s*[٠-٩]+)?\s*[-–]\s/g)].map((m) => m.index);
  const next = heads.find((h) => h > from);
  if (next && next < b) return around(text.slice(0, next).trimEnd(), from, Math.min(to, next), size);
  const own = heads.filter((h) => h <= from).pop();
  if (own !== undefined && own >= a) return `${text.slice(own, b).trim()}${b < text.length ? "…" : ""}`;
  /* From the start of the report if that is in reach, not mid-chain. */
  const line = text.lastIndexOf("\n", from);
  if (line >= a) a = line + 1;
  /* Its beginning is out of reach, so only the part with the sūrah in it. */
  else if (a > 0) a = text.indexOf(" ", size === READ ? Math.max(a, from - 200) : a) + 1;
  if (b < text.length) b = Math.max(text.lastIndexOf(" ", b), to);
  return `${a > 0 && a !== line + 1 ? "…" : ""}${text.slice(a, b).trim()}${b < text.length ? "…" : ""}`;
}

/* ── Which book to quote it from ──────────────────────────────────────── */

const TIERS: RegExp[] = [
  /^(?:Sahih al-Bukhari|Sahih Muslim)(?! *-)/i,
  /^(?:Sunan (?:Abi Dawud|al-Tirmidhi|al-Nasa'?i|Ibn Majah)|Jami'? al-Tirmidhi|al-Jami'? al-Kabir|al-Sunan al-Sughra|Muwatta|al-Muwatta|Musnad Ahmad)/i,
  /^(?:Sahih Ibn|al-Mustadrak|al-Sunan al-Kubra|al-Mu'jam|Musnad|Musannaf|al-Musannaf|Shu'ab|Sunan)/i,
  /(?:Mishkat|Majma' al-Zawa'id|Jami' al-Usul|Jam' al-Fawa'id|Kanz al-Ummal|Jami' al-Ahadith|al-Matalib|Riyad al-Salihin|Bulugh)/i,
];
const tier = (book: string) => {
  const i = TIERS.findIndex((t) => t.test(book));
  return i < 0 ? TIERS.length : i;
};

/** Somebody is named as reporting it. */
const NARRATED = /(?:^|[ \n])(?:و?عن|حدثنا|اخبرنا|سالت|قلت) /;

const GRADED = /حسن غريب|حسن صحيح|حديث حسن|حديث صحيح|حديث غريب|(?<!ب)اسناده|بسند (?:صحيح|حسن|ضعيف|جيد|واه)|متفق عليه|رواه الشيخان|رجاله|(?<!ال)(?:ضعيف|موضوع|كذاب|منكر)|على شرط|علي شرط/;
/** The same, as printed: with its hamzas. */
const GRADED_RAW = /حسن غريب|حسن صحيح|حديث حسن|حديث صحيح|حديث غريب|(?<!ب)[إا]سناده|بسند (?:صحيح|حسن|ضعيف|جيد|واه)|متفق عليه|رواه الشيخان|رجاله|(?<!ال)(?:ضعيف|موضوع|كذاب|منكر)|على شرط|علي شرط/;

export interface HadithFound {
  passage: QafPassage;
  /** What the model reads: the report, not the whole page. */
  excerpt: string;
  /** Other books it was also found in. */
  also: string[];
  /** Which report this is, from 1. Two passages may give the same one, and the
   *  second is then there for what it says of the first. */
  report?: number;
  /** What the page says after it, up to the next report. */
  after?: string;
  /** The report without the chain before it, as the book prints it. */
  matn?: string;
}

/** Two reports told so many ways that their wording alone does not join them:
 *  the sūrahs the Prophet ﷺ paired in a rakʿah, and what turned his hair grey. */
const WELL_KNOWN = [/النظاير|نظيرت|تاليف ابن مسعود|اقرا المفصل/, /شيبت|شيبك|الشيب/];
const known = (excerpt: string) => {
  const t = foldArabic(excerpt);
  return WELL_KNOWN.findIndex((r) => r.test(t));
};

/** Some books print their quotation marks the wrong way round. */
const upright = (t: string) => /(?:[:و]|قال|قَالَ)\s*»/.test(t)
  ? t.replace(/[«»]/g, (q) => (q === "«" ? "»" : "«")) : t;

/** One letter after another, with any vowels between. */
const spelt = (w: string) => [...w].map((c) => `${c}${MARK_CLASS}*`).join("");
/** "عن" and a name, at the head of a report. Not "عن مقدار صلاة النبي". */
const FROM = new RegExp(`(?<![${LETTER}]${MARK_CLASS}*)(?:و${MARK_CLASS}*)?${spelt("عن")} (?=[^،:.ﷺ«]{3,60}?(?:[،:(]|${spelt("قال")}|[أا]${MARK_CLASS}*ن|- ?\\())`, "g");

/**
 * The report itself: from the Companion, not the four or five names before,
 * and up to where the book goes on to something else.
 */
/**
 * A page goes on to other reports, and what it says of those is not about this
 * one: al-Tirmidhī's "ḥasan gharīb" on the hadith after it was once set under a
 * report the scholars call weak. When in doubt this stops early and none is given.
 */
function following(text: string): string {
  const t = withoutMarks(text);
  const next = t.search(/[٠-٩]{1,5}\s*[-–]\s|(?:^|[\s.،(])و?عن [^،:.]{3,60}?(?:[،:(]| قال| أن)|قال رسول|قال النبي|حدثنا|أخبرنا|ثنا |[«»﴿]|(?:^|[\s.])(?:وروى|وفي رواية|ولل|باب) ?/);
  return (next < 0 ? t : t.slice(0, next)).slice(0, 330);
}

export const matnOf = (whole: string, surah: number): string => reportIn(whole, surah).matn;

/** The report, and what the page says after it before going on to another. */
function reportIn(whole: string, surah: number): { matn: string; after: string } {
  const excerpt = upright(whole.replace(EDITOR_REF, "").replace(/\s*[(⦗][٠-٩]{1,4}[)⦘]/g, "").replace(/\s+/g, " "));
  const f = folded(excerpt);
  const first = mentions(f.text, surah)[0];
  if (first === undefined) return { matn: excerpt, after: "" };
  const at = f.at[first];

  /* The last name before the saying, not one mentioned inside it. */
  const open = excerpt.lastIndexOf("«", at);
  const inside = open >= 0 && !excerpt.slice(open, at).includes("»");
  const from = [...excerpt.matchAll(FROM)].map((m) => m.index).filter((n) => n < (inside ? open : at)).pop();
  /* No "from", but somebody speaks: "he said: I asked Anas". */
  const speaks = [...f.text.slice(0, first).matchAll(/(?<= (?:قال|قالت|يقول) )(?:سالت|اتيت|سمعت|كنت|دخلت|صليت|قلت) /g)].pop();
  const a = from ?? (speaks ? f.at[speaks.index] : undefined) ?? (excerpt.startsWith("…") && at > 150 ? excerpt.indexOf(" ", at - 110) + 1 : 0);

  const rest = excerpt.slice(at);
  /* To the end of what was said, or of the sentence if the story does not go on. */
  let b = inside ? rest.indexOf("»") + 1
    : rest.search(/(?<=[^.\s])\s?\.(?!\.)(?!\s*(?:ف|ثم|قال|وقال|وكان))|رواه|رَوَاهُ|تابعه|تَابَعَهُ|قلت:|\[(?![^\]]{1,12}\])/);
  let short = false;
  /* Speech that opened after the name closes before the report does. */
  const speech = rest.lastIndexOf("«", b);
  if (b > 0 && speech >= 0 && !rest.slice(speech, b).includes("»")) b = rest.indexOf("»", b) + 1 || b;
  if (b <= 0 || b > 420) { b = rest.length > 420 ? rest.lastIndexOf(" ", 260) : rest.length; short = !/[.»…]$/.test(rest.slice(0, b).trim()); }

  let head = excerpt.slice(a, at);
  // A long list of sūrahs before this one: how it begins, and the end of it.
  if (head.length > 420) head = `${head.slice(0, head.indexOf(" ", 190))} … ${head.slice(head.indexOf(" ", head.length - 90) + 1)}`;
  const text = `${head}${rest.slice(0, b)}`.replace(/^…?\s*[٠-٩]+\s*[-–]\s*/, "").trim();
  return {
    matn: `${from === undefined && !speaks && a > 0 && !text.startsWith("…") ? "…" : ""}${text}${short ? "…" : ""}`,
    after: short ? "" : following(rest.slice(b)),
  };
}

/** Somebody reports it, so it is a hadith and not a note about a word. */
const isReport = (matn: string, surah: number) => {
  const t = folded(matn).text;
  const before = t.slice(0, mentions(t, surah)[0] ?? 0);
  return t.split(" ").length >= 7 && (/ﷺ/.test(matn) || /^و?عن |(?:^| )(?:رسول|النبي) /.test(t))
    // Not the tail of a story whose beginning is on the page before.
    && /(?:^| )[وف]?(?:عن|قال|قالت|سمعت|سالت|اتيت|رسول|النبي|كان|قرا|من|تعلموا|اقرءوا|اقرووا) /.test(before)
    && !/^(?:قوله|ذكر|ما جاء|سوره|فصل|وقال) |(?:^| )باب | ب?نحوه (?:و?لم|$)| بنحوه | بمثله| (?:يحتمل|ويحتمل|القصه|طريق) /.test(t);
};

const COMMON = new Set(["قرا", "يقرا", "سوره", "قال", "كان", "رسول", "نبي", "الله", "له", "من", "ابي", "ابن", "عن", "انه", "رضي"]);
/** What a report is about, apart from the sūrah and who tells it. */
function gist(matn: string, surah: number): Set<string> {
  const { titles, openings } = calledBy(surah);
  const own = new Set([...titles, ...openings].map(letters).join(" ").split(" ").flatMap((w) => [w, ...wordsOf(w)]));
  const told = matn.includes("ﷺ") ? matn.slice(matn.indexOf("ﷺ") + 1) : matn;
  return new Set([...wordsOf(folded(told).text)].filter((w) => !own.has(w) && !own.has(w.slice(1)) && !COMMON.has(w)));
}
/** How much two have in common, of everything in either. */
function alike(a: Set<string>, b: Set<string>): number {
  const both = [...a].filter((w) => b.has(w)).length;
  return both / (a.size + b.size - both || 1);
}

interface Hit { passage: QafPassage; excerpt: string; after: string; matn: string; gist: Set<string>; near: Set<string>; order: number; known: number }

const passagesJudging = (lead: Hit, all: Hit[]) => all
  .filter((h) => h !== lead && h.known === lead.known && verdictIn(h.after) && (lead.known >= 0 || alike(h.gist, lead.gist) >= 0.7))
  .sort((a, b) => alike(b.gist, lead.gist) - alike(a.gist, lead.gist));

function sameReport(a: Hit, b: Hit): boolean {
  if (a.known !== b.known) return false;
  return a.known >= 0 || shared(a.near, b.near) >= 0.35
    || (Math.min(a.gist.size, b.gist.size) >= 3 && shared(a.gist, b.gist) >= 0.6);
}

/** One entry for each report that mentions the sūrah, from its best book. */
export function hadithMentioning(surah: number, passages: QafPassage[], max = 8): HadithFound[] {
  const groups: Hit[][] = [];
  const seen = new Set<string>();
  passages.forEach((passage, order) => {
    if (seen.has(passage.id)) return;
    seen.add(passage.id);
    const f = folded(passage.text);
    let last = -Infinity;
    for (const i of mentions(f.text, surah)) {
      if (i - last < 250) continue;     // The same report, saying it again.
      last = i;
      /* A chapter heading and its glosses: about the sūrah, but not a hadith. */
      if (/^\S+(?: \S+){0,3} (?:و?قال مجاهد|بسم الله)/.test(f.text.slice(i, i + 80))
        || /(?:(?:باب|تفسير)(?: و?من)?(?: سوره)?|(?:^| )ومن سوره) $/.test(f.text.slice(Math.max(0, i - 24), i))) continue;
      const hit: Hit = {
        passage, order, matn: "", after: "", gist: new Set(), near: runs(f.text.slice(Math.max(0, i - 55), i + 60), 2),
        excerpt: around(passage.text, f.at[i], f.at[Math.min(i + 20, f.at.length - 1)], WHOLE), known: -1,
      };
      Object.assign(hit, reportIn(hit.excerpt, surah));
      hit.gist = gist(hit.matn, surah);
      hit.known = known(hit.matn);
      /* "Mention of Sūrat Hūd", and nothing under it. */
      if (!isReport(hit.matn, surah)) continue;
      const home = groups.find((g) => g.some((h) => sameReport(h, hit)));
      if (home) home.push(hit); else groups.push([hit]);
    }
  });
  const ranked = groups.map((g) => {
    /* A book that only quotes the words is second to one that says who said it. */
    const place = (h: Hit) => tier(h.passage.book) + (NARRATED.test(foldArabic(h.matn)) ? 0 : 2) + (h.matn.startsWith("…") || /وروينا/.test(foldArabic(h.matn)) ? 1.5 : 0);
    const best = [...g].sort((a, b) => place(a) - place(b) || a.order - b.order);
    const books = new Set(g.map((h) => h.passage.book));
    /* Reported in many books counts for something, a sound book for more. */
    return { best, books, score: tier(best[0].passage.book) - Math.min(books.size, 6) * 0.4 };
  }).sort((a, b) => a.score - b.score || a.best[0].order - b.best[0].order);

  const out: HadithFound[] = [], used = new Set<string>();
  let report = 0;
  const kept: Hit[] = [];
  const add = (h: Hit, books: Set<string>) => {
    used.add(h.passage.id);
    out.push({ passage: h.passage, excerpt: h.excerpt, report, matn: h.matn, after: h.after,
               also: [...books].filter((b) => b !== h.passage.book).slice(0, 4) });
  };
  for (const { best, books } of ranked) {
    if (report === max) break;
    const lead = best.find((h) => !used.has(h.passage.id));
    if (!lead || kept.some((k) => sameReport(k, lead))) continue;
    kept.push(lead);
    report++;
    add(lead, books);
    /* What was said of its soundness, when the book it is quoted from does not
       say: only from a passage giving the same words, since a weak chain of one
       report says nothing of another. Never over al-Bukhārī or Muslim. */
    if (tier(lead.passage.book) === 0 || verdictIn(lead.after)) continue;
    const judged = passagesJudging(lead, groups.flat()).find((h) => !used.has(h.passage.id));
    if (judged) add(judged, new Set());
  }
  return out.sort((a, b) => a.report! - b.report!);
}

/** Where a passage says how sound the report is, if it does: after the report,
 *  and only the words around it. */
export function verdictIn(excerpt: string): string | undefined {
  const parts = withoutMarks(excerpt).split(/\.(?=\s|$)|[\n»«]|\[[^\]]*\]/).map((t) => t.trim());
  const part = parts.find((t) => GRADED.test(foldArabic(t)));
  if (!part) return undefined;
  const said = part.replace(/\([^()]*[٠-٩][^()]*\)?|^[^()]*[٠-٩][^()]*\)/g, " ").replace(/\s+([:،])/g, "$1").replace(/\s+/g, " ").replace(/^[\s،:)]+/, "").replace(/^(?:قلت|قال)\s*:\s*/, "").trim();
  const m = said.match(GRADED_RAW);
  if (!m || said.length <= 190) return said;
  const a = m.index! > 90 ? said.indexOf(" ", m.index! - 90) + 1 : 0;
  // To the end of a clause, so that "but its chain is broken" is not lost.
  const stop = said.indexOf("،", Math.max(m.index! + m[0].length, a + 60));
  const b = stop > 0 && stop - a < 230 ? stop : a + 230;
  const text = said.slice(a, b);
  return `${a > 0 ? "…" : ""}${b < said.length && b !== stop ? text.replace(/\s\S*$/, "") + "…" : text}`.trim();
}

/* ── Writing the list ─────────────────────────────────────────────────── */

/**
 * The model wrote this whole at first, and got things wrong that the books have
 * right: whose son led the prayer, whose hair it was, "not graded" over a
 * grading. So the book, the Arabic and the judgement are set down from the
 * passages, and the model only puts each line into English.
 */
export interface Entry { n: number; book: string; matn: string; also: string[]; verdict?: { arabic: string; n: number; book: string } }

const title = (book: string) => book.split(" = ")[0].split(" - Ma'a")[0];

export function entriesOf(found: HadithFound[]): Entry[] {
  const out: Entry[] = [];
  found.forEach((h, i) => {
    const arabic = verdictIn(h.after ?? "");
    const verdict = arabic ? { arabic, n: i + 1, book: title(h.passage.book) } : undefined;
    const last = out[out.length - 1];
    if (last && found[i - 1].report === h.report) { last.verdict ??= verdict; return; }
    out.push({ n: i + 1, book: title(h.passage.book), matn: h.matn ?? h.excerpt, also: h.also.map(title).slice(0, 3), verdict });
  });
  return out;
}

export const translateList = (entries: Entry[], names: string): string => `Translate each line into plain, faithful English. ${names}
Where a sūrah is called by its opening words, put its name in place of all of them, such as An-Naba (78). Keep every name and who is speaking exactly as the Arabic has it. الشيخان is al-Bukhari and Muslim. Add nothing, explain nothing, leave nothing out.
Reply with one line for each, starting with the same label:

${entries.flatMap((e, i) => [`${i + 1}T| ${withoutMarks(e.matn).replace(/\s*۝[٠-٩]*/g, "")}`, ...(e.verdict ? [`${i + 1}J| ${e.verdict.arabic}`] : [])]).join("\n")}`;

/** The list as it is written, each entry once its English is there. */
export async function* writeList(
  name: string, surah: number, entries: Entry[], english: AsyncIterable<string>, onFail: (err: unknown) => void,
): AsyncGenerator<string> {
  const called = calledBy(surah).openings[0];
  yield `${entries.length === 1 ? "One report names" : `${entries.length} reports name`} Sūrah ${name}.${called && !called.startsWith("سورة") ? ` The books usually call it by its opening words, ${called}.` : ""}\n\n`;
  const said = new Map<string, string>();
  let next = 0;
  const write = (e: Entry, i: number) => {
    const t = said.get(`${i + 1}T`), j = said.get(`${i + 1}J`);
    const also = e.also.filter((b) => b !== e.verdict?.book);
    const reward = /(?:^| )من قرا/.test(folded(e.matn).text) && !e.verdict && tier(e.book) > 1;
    return [
      `### ${e.book} [${e.n}]`, e.matn, ...(t ? [t] : []), "",
      [e.verdict ? `Judgement: ${(j ?? e.verdict.arabic).replace(/[.\s]+$/, "")} (${e.verdict.book}) [${e.verdict.n}].`
        : tier(e.book) === 0 ? "" : "No judgement on it was found beside it.",
        reward ? "It promises a reward for reciting the sūrah, and many reports like that were made up, so check it before passing it on." : "",
        also.length ? `Also in ${also.join(", ")}.` : ""].filter(Boolean).join(" "),
      "", "",
    ].join("\n");
  };
  const keep = (line: string) => {
    const m = line.match(/^\W*(\d+)\s*([TJ])\s*[|:.]\s*(.+)$/);
    if (m) said.set(m[1] + m[2], m[3].replace(/[﴿﴾]/g, "").replace(/[«»]/g, "\"")
      .replace(/\s*[-–]\s*ﷺ\s*[-–]\s*/g, " ﷺ ").trim());
    return m ? Number(m[1]) : 0;
  };
  let buf = "";
  try {
    for await (const piece of english) {
      buf += piece;
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        const at = keep(line);
        // An entry is whole once the model has moved on to the one after it.
        while (next < at - 1 && next < entries.length) { yield write(entries[next], next); next++; }
      }
    }
    keep(buf);
  } catch (err) { onFail(err); }
  for (; next < entries.length; next++) yield write(entries[next], next);
  yield "These are the ones this search found, and there may be others.";
}

/* ── What the model is asked to do with a pasted text ─────────────────── */

/** The sūrahs a text calls by their opening words. Left to work it out, the
 *  model called "ʿamma yatasāʾalūn" al-Aʿlā. */
export function openingsIn(text: string): { words: string; surah: number }[] {
  const t = ` ${folded(text).text} `;
  const out: { words: string; surah: number }[] = [];
  for (let surah = 1; surah <= 114; surah++) {
    const { titles, openings } = calledBy(surah);
    const words = openings.find((o) => !o.startsWith("سورة") && !titles.includes(o)
      && new RegExp(`(?<![${LETTER}])[وف]?[بل]?${letters(o)}(?![${LETTER}])`).test(t));
    if (words) out.push({ words, surah });
  }
  return out;
}

/** The same, as a line for the model. */
export const openingsLine = (named: { words: string; name: string; surah: number }[]): string =>
  named.length ? `Sūrahs called by their opening words here: ${named.map((x) => `"${x.words}" is ${x.name} (${x.surah})`).join("; ")}. Use these names and numbers.` : "";

export const PASTED_BRIEF = `The reader has pasted an Arabic text, and every passage was chosen because it holds that wording. So it is in the library: say where. Quote it once in Arabic on its own line, copied word for word from one passage, then give the English. Then who reports it and which books have it, naming and citing each one. Then its soundness, only as the passages state it: if none does, say so, and never grade it yourself. Give a judgement in the passage's own terms, without adding a reason it does not give. Then what the passages say it means, in a few sentences, each with who said it. Do not correct the reader, or say what the text is not.`;

/** The passages that hold a pasted text, the fullest match first. */
export function holding(pasted: string, passages: QafPassage[], max: number): HadithFound[] {
  const want = runs(folded(pasted).text, 3);
  const books = new Set<string>();
  return passages.map((passage) => {
    const f = folded(passage.text);
    const hits = [...want].map((t) => [f.text.indexOf(t), t.length]).filter(([i]) => i >= 0);
    if (!hits.length) return null;
    const from = Math.min(...hits.map(([i]) => i));
    return {
      passage, share: hits.length / want.size, also: [] as string[],
      excerpt: around(passage.text, f.at[from], f.at[Math.min(from + 60, f.at.length - 1)]),
    };
  }).filter((h) => h !== null && h.share >= 0.3)
    .map((h) => h!)
    .sort((a, b) => Number(b.share > 0.6) - Number(a.share > 0.6) || tier(a.passage.book) - tier(b.passage.book) || b.share - a.share)
    .filter((h) => !books.has(h.passage.book) && books.add(h.passage.book))
    .slice(0, max);
}

/* ── Quoting it exactly ───────────────────────────────────────────────── */

const MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;

/** A passage without its vowels or footnote numbers. Each vowel is a token, and
 *  they more than doubled what one question took out of the minute. */
export const withoutMarks = (s: string): string =>
  s.replace(EDITOR_REF, "").replace(new RegExp(MARK, "g"), "").replace(/\s*(?:[(⦗][٠-٩]{1,4}[)⦘]|(?:\. ){3,})/g, "");

/**
 * Put the book's own spelling back into each Arabic quotation in an answer.
 * `loose` counts the longer ones that are in no passage: the model's, not a book's.
 */
export function restoreQuotes(answer: string, passages: string[]): { text: string; loose: number } {
  const books = passages.map((raw) => ({ raw, ...folded(raw) }));
  let loose = 0;
  const text = answer.replace(/[\u0621-\u064A][\u0610-\u065F\u0670\u0621-\u064A\u0671\s«»﴿﴾"“”،؛:()ﷺ-]*[\u0610-\u065F\u0670\u0621-\u064A]/g, (quote) => {
    const words = folded(quote).text.trim(), count = words.split(" ").length;
    if (count < 2) return quote;
    const found = books.flatMap((b) => {
      // The last word may be half of one, where a page or an excerpt stopped.
      const i = ` ${b.text}`.indexOf(` ${words}`);
      if (i < 0) return [];
      let end = b.at[i + words.length - 1] + 1;
      while (end < b.raw.length && MARK.test(b.raw[end])) end++;
      return b.raw.slice(b.at[i], end).replace(EDITOR_REF, "").replace(/\s*[(⦗][٠-٩]{1,4}[)⦘]/g, "").replace(/\s+/g, " ");
    });
    /* The best printed of them: vowelled, and not every name in brackets. */
    const print = (s: string) => (s.match(new RegExp(MARK, "g"))?.length ?? 0) - 4 * (s.match(/[«»()"﴿﴾]/g)?.length ?? 0);
    if (found.length) return found.sort((a, b) => print(b) - print(a))[0];
    if (count >= 5) loose++;
    return quote;
  });
  return { text, loose };
}
