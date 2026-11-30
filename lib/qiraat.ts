/**
 * An āyah as each of the ten readers reads it, with what differs from Ḥafṣ.
 *
 * Sources, both fetched by the server (app/api/qiraat) and never stored here:
 *   · the āyah in Ḥafṣ, word by word, as text_qpc_hafs (api.quran.com), the
 *     same text and encoding the app sets in the King Fahd face everywhere;
 *   · the differences between the ten readers and their twenty narrators, from
 *     Quranpedia («الموسوعة القرآنية», quranpedia.net), its per-āyah qirāʾāt
 *     service. Use inside an app needs no attribution under its licence, but
 *     republishing it as a downloadable database would, and this repository is
 *     public, so it stays upstream.
 *
 * Upstream gives each differing word (or run of words) and its readings. A
 * reading is either the word as read ("وما يُخَادِعُونَ") or a description of
 * how it is read ("بالإمالة", "(العُسُرَ) بضم السين"). A word read differently
 * is put into the āyah in place of Ḥafṣ's; a description is shown under the
 * word it describes. One card per reader, or one per narrator where a reader's
 * two narrators read this āyah differently.
 */

/**
 * Bump whenever buildCards changes what it returns. The picker puts it in the
 * request (?v=), because /api/qiraat answers are cached in the browser for an
 * hour: without it a fix (78:19's shadda) stayed invisible to anyone who had
 * looked at the āyah before it shipped.
 */
export const QIRAAT_VERSION = 3;

export interface QiraatSeg {
  text: string;
  /** Read differently from Ḥafṣ here. */
  diff?: boolean;
  /** Ḥafṣ reads this word too, but the readers differ on it. */
  varies?: boolean;
  /** How it is read, when that is described rather than written. */
  note?: string;
}
export interface QiraatCard {
  reader: { n: number; ar: string; en: string };
  /** Both narrators, or the one this card is for. */
  narrators: { ar: string; en: string }[];
  segs: QiraatSeg[];
  /** True when this reading of the āyah differs from Ḥafṣ anywhere. */
  differs: boolean;
  audio: string | null;
}
export interface QiraatAyah { verseKey: string; ayah: number; cards: QiraatCard[]; recorded: boolean }

/** The ten readers, in their traditional order, with their two narrators. */
export const READERS: { ar: string; en: string; narrators: [string, string][] }[] = [
  { ar: "نافع",     en: "Nāfiʿ",            narrators: [["قالون", "Qālūn"], ["ورش", "Warsh"]] },
  { ar: "ابن كثير", en: "Ibn Kathīr",       narrators: [["البزي", "al-Bazzī"], ["قنبل", "Qunbul"]] },
  { ar: "أبو عمرو", en: "Abū ʿAmr",         narrators: [["الدوري", "al-Dūrī"], ["السوسي", "al-Sūsī"]] },
  { ar: "ابن عامر", en: "Ibn ʿĀmir",        narrators: [["هشام", "Hishām"], ["ابن ذكوان", "Ibn Dhakwān"]] },
  { ar: "عاصم",     en: "ʿĀṣim",            narrators: [["شعبة", "Shuʿbah"], ["حفص", "Ḥafṣ"]] },
  { ar: "حمزة",     en: "Ḥamzah",           narrators: [["خلف", "Khalaf"], ["خلاد", "Khallād"]] },
  { ar: "الكسائي",  en: "al-Kisāʾī",        narrators: [["أبو الحارث", "Abū al-Ḥārith"], ["الدوري", "al-Dūrī"]] },
  { ar: "أبو جعفر", en: "Abū Jaʿfar",       narrators: [["ابن وردان", "Ibn Wardān"], ["ابن جمّاز", "Ibn Jammāz"]] },
  { ar: "يعقوب",    en: "Yaʿqūb",           narrators: [["رويس", "Ruways"], ["روح", "Rawḥ"]] },
  { ar: "خلف",      en: "Khalaf al-ʿĀshir", narrators: [["إسحاق", "Isḥāq"], ["إدريس", "Idrīs"]] },
];

/** Arabic without its marks, and with its alef forms made one, to compare words. */
export function bareArabic(s: string): string {
  return s
    .replace(/[ً-ٰٟۖ-ۭـ]/g, "")
    .replace(/[آأإٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^ء-ي\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
const tokens = (s: string) => bareArabic(s).split(" ").filter(Boolean);

/* ── Upstream, only what is read ── */
interface UpRewaya { rawi?: { name?: string; qiraa?: { short_name?: string } }; audio?: string | null }
interface UpReading { qiraa_text?: string; rewayat?: UpRewaya[] }
export interface UpWord { ayah_word?: string; qiraat?: UpReading[] }
export interface BaseWord { text: string }  // one word of the āyah in Ḥafṣ (text_qpc_hafs)

/**
 * Listen plays Shaykh ʿAbd al-Rashīd Ṣūfī only (the owner's choice), from his
 * āyah-by-āyah recordings on Quranpedia's file host, keyed by reader|narrator.
 * Upstream names a different reciter per narrator (al-Ḥuṣarī for Warsh, Mufṭāḥ
 * al-Sulṭanī for Hishām...), so its links are not used. A narrator he did not
 * record has no Listen.
 */
const SUFI: Record<string, number> = {
  "أبو عمرو|الدوري": 271, "أبو عمرو|السوسي": 272, "عاصم|شعبة": 275,
  "حمزة|خلف": 277, "الكسائي|أبو الحارث": 279, "الكسائي|الدوري": 280,
};
const sufiAudio = (key: string, verseKey: string): string | null => {
  const id = SUFI[key];
  if (!id) return null;
  const [s, a] = verseKey.split(":").map(Number);
  return `https://files.quranpedia.net/recitations/${id}/${String(s).padStart(3, "0")}${String(a).padStart(3, "0")}.mp3`;
};

/** How alike two bare words are, 0 to 1 (longest common subsequence over the longer). */
function alike(a: string, b: string): number {
  if (!a || !b) return 0;
  const m = a.length, n = b.length, dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[m][n] / Math.max(m, n);
}

/** A reading: the words as read, if it gives them, and what it says about them. */
function parseReading(text: string, entry: string[]): { words: string[] | null; note: string | null } {
  const t = text.trim();
  const paren = t.match(/^\(([^)]+)\)\s*(.*)$/);
  if (paren) return { words: paren[1].trim().split(/\s+/), note: paren[2].trim() || null };
  /* No brackets: either the words themselves or only a description. It is the
     words when it has as many as the entry and each is like the entry's. */
  const ws = t.split(/\s+/), bs = ws.map(bareArabic);
  if (bs.length === entry.length && bs.every((b, i) => alike(b, entry[i]) >= 0.6)) return { words: ws, note: null };
  return { words: null, note: t };
}

/** The short vowels and shadda of a word, in order (the same code points in both encodings). */
const vowels = (s: string) => s.replace(/[^َُِّ]/g, "");
/** A reading's word is Ḥafṣ's own word: the same letters, and the same vowels where it gives any. */
function sameWord(read: string, hafs: string): boolean {
  if (bareArabic(read) !== bareArabic(hafs)) return false;
  const v = vowels(read);
  return !v || v === vowels(hafs);
}

/** Where a run of bare words sits in the āyah's words (first match), or -1. */
function findRun(base: string[], run: string[]): number {
  for (let i = 0; i + run.length <= base.length; i++)
    if (run.every((w, k) => alike(base[i + k], w) >= 0.75)) return i;
  return -1;
}

/* Letter names as the descriptions write them («التاء»), to the letter. */
const LETTERS: Record<string, string> = {
  "الباء": "ب", "التاء": "ت", "الثاء": "ث", "الجيم": "ج", "الحاء": "ح", "الخاء": "خ", "الدال": "د",
  "الذال": "ذ", "الراء": "ر", "الزاي": "ز", "السين": "س", "الشين": "ش", "الصاد": "ص", "الضاد": "ض",
  "الطاء": "ط", "الظاء": "ظ", "العين": "ع", "الغين": "غ", "الفاء": "ف", "القاف": "ق", "الكاف": "ك",
  "اللام": "ل", "الميم": "م", "النون": "ن", "الهاء": "ه", "الواو": "و", "الياء": "ي",
};
const ORDINALS: Record<string, number> = { "الأولى": 1, "الثانية": 2, "الثالثة": 3 };
const SHADDA = "ّ";

/** «تشديد التاء الأولى» / «تخفيف الياء»: [shadda wanted, letter, which occurrence]. */
function shaddaSpecs(note: string | null): { on: boolean; letter: string; nth: number }[] {
  if (!note) return [];
  const out: { on: boolean; letter: string; nth: number }[] = [];
  const re = /(تشديد|تخفيف)\s+(ال[ء-ي]+)(?:\s+(الأولى|الثانية|الثالثة))?/g;
  for (let m; (m = re.exec(note)); ) {
    const letter = LETTERS[m[2]];
    if (letter) out.push({ on: m[1] === "تشديد", letter, nth: m[3] ? ORDINALS[m[3]] : 1 });
  }
  return out;
}

/**
 * The run's words with the shadda this reading's description asks for, where
 * it differs from Ḥafṣ's on the same letter; null when the description names
 * no such difference (a ghunnah, an idghām, a vowel: those stay a note).
 */
function shaddaWords(words: string[], note: string | null, hafsNote: string | null): string[] | null {
  const hafs = shaddaSpecs(hafsNote);
  const wanted = shaddaSpecs(note).filter((s) =>
    hafs.some((h) => h.letter === s.letter && h.nth === s.nth && h.on !== s.on));
  if (!wanted.length) return null;
  const out = [...words];
  let changed = false;
  for (const s of wanted) {
    let seen = 0;
    outer: for (let w = 0; w < out.length; w++) {
      const chars = [...out[w]];
      for (let i = 0; i < chars.length; i++) {
        if (chars[i] !== s.letter || ++seen !== s.nth) continue;
        const has = chars[i + 1] === SHADDA;
        if (s.on && !has) chars.splice(i + 1, 0, SHADDA);
        else if (!s.on && has) chars.splice(i + 1, 1);
        else break outer;
        out[w] = chars.join(""); changed = true;
        break outer;
      }
    }
  }
  return changed ? out : null;
}

interface Entry { at: number; len: number; skip: number; readings: { words: string[] | null; note: string | null; who: Set<string> }[] }

/**
 * The āyah's cards. `words` are this āyah's entries; `prev` the āyah before's,
 * of which only those that run into this one are used (upstream files a
 * difference spanning the break under the earlier āyah: Mālik / Malik of 1:4
 * is under 1:3 as «الرَّحِيمِ مَالِكِ»).
 */
export function buildCards(verseKey: string, base: BaseWord[], words: UpWord[], prev: UpWord[]): QiraatAyah {
  const ayah = Number(verseKey.split(":")[1]);
  const bare = base.map((w) => bareArabic(w.text));
  const narratorKey = (reader: string, rawi: string) => reader + "|" + rawi;
  const entries: Entry[] = [];

  const add = (up: UpWord, crossing: boolean) => {
    const all = tokens(String(up.ayah_word ?? ""));
    if (!all.length || !Array.isArray(up.qiraat)) return;
    // From the āyah before, only the words that are in this one.
    let skip = 0, keep = all.length, at = 0;
    if (crossing) {
      skip = all.findIndex((t) => alike(t, bare[0] ?? "") >= 0.75);
      if (skip <= 0) return;
    } else {
      at = findRun(bare, all);
      /* Upstream also files a difference that spans the break under the LATER
         āyah: 78:19's «وَفُتِحَتِ» is entered as «أَفْوَاجاً وَفُتِحَتِ», with
         78:18's last word in front. Such a run starts this āyah; one that runs
         on into the next āyah ends it. */
      for (let s = 1; at < 0 && s < all.length; s++) if (findRun(bare, all.slice(s)) === 0) { skip = s; at = 0; }
      for (let e = all.length - 1; at < 0 && e > 0; e--) {
        if (findRun(bare, all.slice(0, e)) === bare.length - e) { keep = e; at = bare.length - e; }
      }
      if (at < 0) return;
    }
    const run = all.slice(skip, keep);
    const readings: Entry["readings"] = [];
    for (const r of up.qiraat) {
      const text = String(r.qiraa_text ?? "").slice(0, 300);
      if (!text || !Array.isArray(r.rewayat)) continue;
      const p = parseReading(text, all);
      const who = new Set<string>();
      for (const w of r.rewayat) {
        const k = narratorKey(String(w.rawi?.qiraa?.short_name ?? ""), String(w.rawi?.name ?? ""));
        who.add(k);
      }
      readings.push({ words: p.words ? p.words.slice(skip, keep) : null, note: p.note, who });
    }
    if (readings.length > 1) entries.push({ at, len: run.length, skip, readings });
  };
  for (const up of prev) add(up, true);
  for (const up of words) add(up, false);

  /* Which reading each narrator follows in each entry (-1: not named, so as Ḥafṣ). */
  const HAFS = narratorKey("عاصم", "حفص");
  const pick = (k: string) => entries.map((e) => e.readings.findIndex((r) => r.who.has(k)));
  const hafsPick = pick(HAFS);

  const segsFor = (picks: number[]): { segs: QiraatSeg[]; differs: boolean } => {
    const segs: QiraatSeg[] = base.map((w) => ({ text: w.text }));
    let differs = false;
    entries.forEach((e, i) => {
      for (let k = 0; k < e.len && e.at + k < segs.length; k++) segs[e.at + k].varies = true;
      const mine = picks[i], hafs = hafsPick[i];
      if (mine < 0 || mine === hafs) return;
      differs = true;
      const r = e.readings[mine];
      if (r.words && r.words.length === e.len) {
        /* Only the words that really differ: upstream writes the whole run
           («وما يُخَادِعُونَ»), and «وما» there is the same word as Ḥafṣ's.
           Compared with Ḥafṣ's reading in the SAME source and spelling where
           upstream gives it: against the Muṣḥaf's own spelling, مَلِكِ and
           مَٰلِكِ differ only by the small alif, which reads as a mark. */
        const hw = hafs >= 0 ? e.readings[hafs].words : null;
        const same = (w: string, k: number) =>
          hw && hw.length === e.len ? w.trim() === hw[k].trim() : sameWord(w, base[e.at + k].text);
        let changed = 0;
        r.words.forEach((w, k) => {
          const s = segs[e.at + k];
          if (!s || same(w, k)) return;
          s.text = w; s.diff = true; changed++;
        });
        if (!changed) segs[e.at + e.len - 1].diff = true;
        if (r.note) segs[e.at + e.len - 1].note = r.note;
      } else {
        /* A description, not the words. Where it names a shadda added or
           taken away on a letter («تشديد التاء الأولى» against Ḥafṣ's «تخفيف
           التاء الأولى»), the word is written that way and only it is marked;
           otherwise every word of the run is marked and the note says how. */
        const written = shaddaWords(base.slice(e.at, e.at + e.len).map((w) => w.text), r.note, hafs >= 0 ? e.readings[hafs].note : null);
        if (written) {
          written.forEach((w, k) => { if (w !== base[e.at + k].text) { segs[e.at + k].text = w; segs[e.at + k].diff = true; } });
        } else {
          for (let k = 0; k < e.len && segs[e.at + k]; k++) segs[e.at + k].diff = true;
        }
        segs[e.at + e.len - 1].note = r.note ?? (r.words ? r.words.join(" ") : "");
      }
    });
    return { segs, differs };
  };

  const cards: QiraatCard[] = [];
  READERS.forEach((rd, i) => {
    const keys = rd.narrators.map(([ar]) => narratorKey(rd.ar, ar));
    const picks = keys.map(pick);
    const same = picks[0].every((p, j) => p === picks[1][j]);
    const make = (which: number[]) => {
      const { segs, differs } = segsFor(picks[which[0]]);
      cards.push({
        reader: { n: i + 1, ar: rd.ar, en: rd.en },
        narrators: which.map((w) => ({ ar: rd.narrators[w][0], en: rd.narrators[w][1] })),
        segs, differs, audio: which.map((w) => sufiAudio(keys[w], verseKey)).find(Boolean) ?? null,
      });
    };
    if (same) make([0, 1]); else { make([0]); make([1]); }
  });
  return { verseKey, ayah, cards, recorded: entries.length > 0 };
}
