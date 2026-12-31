/**
 * Whether a question is to be kept inside one sūrah.
 *
 * Almost none are. Lab AI answers on any subject, and the page open beside it
 * is only there so that "this sūrah" means something. It used to hold a question
 * to a sūrah whenever one shared its name ("how do I make tawbah") or the
 * question had the word "verse" in it, and then threw away every passage about
 * anything else. So the default is now no sūrah at all, and being kept to one
 * takes two agreeing: the model that reads the question says it is about what a
 * sūrah contains, and the question or the conversation really has that sūrah in it.
 */
import type { ChatTurn } from "@/lib/tafsir/llm";
import { joinNames, surahNumberOf, surahsNamed } from "@/lib/tafsir/surah-names";

/** "this sūrah", "these verses", "what is meant here". Not "which sūrah" or "the
 *  verse about fasting": those are looking for one, not pointing at one. */
const POINTS = /(?<!\p{L})(?:(?:this|these)\s+(?:\p{L}+\s+)?(?:s[uū]rah?|chapter|passage|verses?|[aā]yah?|[aā]y[aā]t|page)|the\s+(?:s[uū]rah|chapter)(?=\s*(?:[?.!,]|$|about\s*[?.!]?$))|here(?=\s*[?.!]*$))(?!\p{L})/iu;
const POINTS_SURAH = /(?<!\p{L})this\s+(?:s[uū]rah?|chapter)(?!\p{L})/iu;

/** "What are its themes?", "What is the main message?": nothing named, and only
 *  what was being read or talked about can be meant. */
const LEFT_OUT = /(?<!\p{L})(?:its|it)(?!\p{L})|(?<!\p{L})(?:themes?|topics?|messages?|summary|structure|purpose)\s*[?.!]*$/iu;

/** What somebody asks of a sūrah as a whole. Used only when no model could say. */
const CONTENTS = /(?<!\p{L})(?:themes?|topics?|about|messages?|summar\p{L}*|overview|structure|maq[sṣ]ads?|purpose|meaning)(?!\p{L})/iu;

/** The sūrah last named in the conversation, else the one open. */
async function pointedAt(history: ChatTurn[], open?: string): Promise<number | null> {
  for (const t of [...history].reverse()) {
    if (t.role !== "user") continue;
    const sure = (await surahsNamed(t.content)).find((s) => s.sure);
    if (sure) return sure.number;
  }
  return open ? surahNumberOf(open) : null;
}

/**
 * The sūrah an answer must stay inside, or null for the usual, wide, answer.
 * `planned` is what the model reading the question said: a number, null for
 * none, undefined when it could not be asked.
 */
export async function keptToSurah(
  q: string, history: ChatTurn[], open: string | undefined, planned: number | null | undefined,
): Promise<number | null> {
  if (planned === null) return null;
  const named = await surahsNamed(q);
  // Two sūrahs are being compared, and neither may push the other out.
  if (named.filter((s) => s.sure).length > 1) return null;
  const pointed = await pointedAt(history, open);
  if (planned !== undefined) {
    /* The model holds "how should I be patient" to the page open beside it now
       and then, so a sūrah that is not named has to be pointed at. */
    const meant = !named.some((s) => s.sure) && pointed === planned && (POINTS.test(q) || LEFT_OUT.test(q));
    return named.some((s) => s.number === planned) || meant ? planned : null;
  }
  if (!CONTENTS.test(q)) return null;
  return named.find((s) => s.sure)?.number ?? (POINTS.test(q) ? pointed : null);
}

/** Words that only ask for a list of hadith. Anything else is a subject. */
const ASKING = new Set(("a about ahadith ahadiths ahadeeth ahaadith all and any are authentic been books by can collections could did do does "
  + "every fadail find for from get give hadith hadiths hadeeth hadeeths have i in is it its list me mention mentioned mentioning mentions "
  + "merit merits my name named names naming narrated narration narrations of on or please prophet quran recite recited reciting reading "
  + "sahih say said says show some sound speak surah surahs sura surat chapter talk talking talks tell that the there these this to "
  + "us virtue virtues was we were what whats where which with you").split(" "));

/**
 * The sūrah whose hadith are asked for ("which hadith mention An-Naba"), or
 * null. "Hadith about tawbah" is about repentance, "hadith on the verse of the
 * throne" is about that verse, and both are ordinary searches.
 */
export async function listedSurah(q: string, history: ChatTurn[], open?: string): Promise<number | null> {
  const sure = (await surahsNamed(q)).filter((s) => s.sure);
  if (sure.length > 1) return null;
  const number = sure[0]?.number ?? (POINTS_SURAH.test(q) ? await pointedAt(history, open) : null);
  if (!number) return null;
  for (const word of joinNames(q).match(/[\p{L}\p{M}][\p{L}\p{M}'’ʿʾ-]*/gu) ?? []) {
    const plain = word.normalize("NFD").replace(/[\u0300-\u036f'’ʿʾ]/g, "").toLowerCase();
    if (ASKING.has(plain) || await surahNumberOf(word) === number) continue;
    return null;
  }
  return number;
}
