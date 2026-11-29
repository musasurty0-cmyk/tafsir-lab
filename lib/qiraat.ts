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

/** Only Quranpedia's own file host is passed on as a recitation. */
const safeAudio = (u: unknown): string | null =>
  typeof u === "string" && /^https:\/\/files\.quranpedia\.net\/[\w./-]+\.mp3$/.test(u) ? u : null;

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

interface Entry { at: number; len: number; skip: number; readings: { words: string[] | null; note: string | null; who: Set<string>; audio: Map<string, string | null> }[] }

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
    let skip = 0;
    if (crossing) {
      skip = all.findIndex((t) => alike(t, bare[0] ?? "") >= 0.75);
      if (skip <= 0) return;
    }
    const run = all.slice(skip);
    const at = crossing ? 0 : findRun(bare, run);
    if (at < 0) return;
    const readings: Entry["readings"] = [];
    for (const r of up.qiraat) {
      const text = String(r.qiraa_text ?? "").slice(0, 300);
      if (!text || !Array.isArray(r.rewayat)) continue;
      const p = parseReading(text, all);
      const who = new Set<string>(), audio = new Map<string, string | null>();
      for (const w of r.rewayat) {
        const k = narratorKey(String(w.rawi?.qiraa?.short_name ?? ""), String(w.rawi?.name ?? ""));
        who.add(k);
        audio.set(k, safeAudio(w.audio));
      }
      readings.push({ words: p.words ? p.words.slice(skip) : null, note: p.note, who, audio });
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
        for (let k = 0; k < e.len && segs[e.at + k]; k++) segs[e.at + k].diff = true;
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
    const audioOf = (k: string) => { for (const e of entries) for (const r of e.readings) { const a = r.audio.get(k); if (a) return a; } return null; };
    const make = (which: number[]) => {
      const { segs, differs } = segsFor(picks[which[0]]);
      cards.push({
        reader: { n: i + 1, ar: rd.ar, en: rd.en },
        narrators: which.map((w) => ({ ar: rd.narrators[w][0], en: rd.narrators[w][1] })),
        segs, differs, audio: audioOf(keys[which[0]]),
      });
    };
    if (same) make([0, 1]); else { make([0]); make([1]); }
  });
  return { verseKey, ayah, cards, recorded: entries.length > 0 };
}
