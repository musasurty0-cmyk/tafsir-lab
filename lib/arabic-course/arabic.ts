/**
 * Arabic text for the course: tokenising without loss, the keys used to match
 * and grade, and transliteration of vowelled text.
 *
 * Display text is never changed by anything here. Every function returns a new
 * key or a list of pieces that join back to the exact input (see tokenize).
 * Qur'an text is only ever passed through `searchKey` for lookup, never shown
 * altered.
 */

const SHORT = "ًٌٍَُِْ"; // tanwin ×3, fatha, damma, kasra, sukun
const SHADDA = "ّ";
const DAGGER = "ٰ"; // superscript alif
const MARKS_RE = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL_RE = /ـ/g;

export const isMark = (c: string) => /[ؐ-ًؚ-ٰٟۖ-ۭ]/.test(c);
export const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

/** Letters only: NFC, no tatweel, no vowel marks, ٱ written as ا. Distinct letters stay distinct. */
export function skeleton(s: string): string {
  return s.normalize("NFC").replace(TATWEEL_RE, "").replace(MARKS_RE, "").replace(/ٱ/g, "ا");
}

/**
 * The key a typed answer is graded on.
 *   marks=false (early levels): short vowels, tanwīn, sukūn and shadda ignored.
 *   marks=true  (exercises that test them): every mark must match.
 * Never folds ة/ه, ى/ي, ح/ه or hamza seats: those are different spellings.
 * Punctuation is optional and whitespace runs collapse.
 */
export function answerKey(s: string, marks = false): string {
  let t = s.normalize("NFC").replace(TATWEEL_RE, "").replace(/ٱ/g, "ا");
  t = t.replace(/[.,،؛؟?!:"'«»()۔…\-]/g, " ");
  t = marks ? t.replace(/[ۖ-ۭ]/g, "") : t.replace(MARKS_RE, "");
  return t.replace(/\s+/g, " ").trim();
}

/**
 * A lenient key for search only: also folds hamza seats and ٱ/آ to ا, ى to ي
 * and ة to ه, so a learner typing without them still finds the word. Results
 * are ranked by the exact skeleton first, so folding never hides the precise
 * match.
 */
export function searchKey(s: string): string {
  return skeleton(s)
    .replace(/[آأإ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ء/g, "")
    .replace(/\s+/g, "");
}

/** Root letters as a compact key: "ك ت ب", "ك-ت-ب" and "كتب" all give "كتب". */
export function rootKey(s: string): string {
  return skeleton(s).replace(/[\s\-_.]/g, "");
}

// ── Tokenising ─────────────────────────────────────────────────────────────

export interface Piece {
  /** exact text of the piece */
  t: string;
  /** whitespace that followed it in the source */
  sp: string;
  /** punctuation, not a word: no inspector */
  p?: true;
}

const PUNCT = ".,،؛؟?!:\"'«»()[]…—–-۔";

/**
 * Split text into words and punctuation such that
 * `pieces.map(p => p.t + p.sp).join("") === text` (minus leading whitespace).
 */
export function tokenize(text: string): Piece[] {
  const out: Piece[] = [];
  const re = /(\S+)(\s*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const word = m[1], sp = m[2];
    let a = 0, b = word.length;
    const lead: Piece[] = [], trail: Piece[] = [];
    while (a < b && PUNCT.includes(word[a])) lead.push({ t: word[a++], sp: "", p: true });
    while (b > a && PUNCT.includes(word[b - 1])) trail.unshift({ t: word[--b], sp: "", p: true });
    out.push(...lead);
    if (b > a) out.push({ t: word.slice(a, b), sp: "" });
    out.push(...trail);
    out[out.length - 1].sp = sp;
  }
  return out;
}

export const reassemble = (pieces: Piece[]) => pieces.map((p) => p.t + p.sp).join("");

// ── Transliteration ────────────────────────────────────────────────────────

const CONS: Record<string, string> = {
  "ب": "b", "ت": "t", "ث": "th", "ج": "j", "ح": "ḥ", "خ": "kh", "د": "d", "ذ": "dh",
  "ر": "r", "ز": "z", "س": "s", "ش": "sh", "ص": "ṣ", "ض": "ḍ", "ط": "ṭ", "ظ": "ẓ",
  "ع": "ʿ", "غ": "gh", "ف": "f", "ق": "q", "ك": "k", "ل": "l", "م": "m", "ن": "n",
  "ه": "h", "و": "w", "ي": "y", "ء": "ʾ", "أ": "ʾ", "إ": "ʾ", "ؤ": "ʾ", "ئ": "ʾ", "ة": "t",
};
const SUN = new Set("تثدذرزسشصضطظلن");

/**
 * Transliterate fully vowelled Arabic (the course's own spelling) into the
 * scholarly-lite style the reference uses: hādhā, kitāb, ism al-ishāra.
 * `pausal` drops final short vowels and tanwīn, as a word is said alone.
 * Unvowelled input gives a best effort; the content builder only calls this
 * on vowelled text and the result is reviewable in the content report.
 */
export function transliterate(ar: string, pausal = true): string {
  return ar.normalize("NFC").split(/\s+/).filter(Boolean).map((w) => word(w, pausal)).join(" ");
}

function word(w: string, pausal: boolean): string {
  const s = [...w.replace(TATWEEL_RE, "")];
  let out = "";
  let i = 0;
  // the article: ال / ٱل at the start of a word
  if ((s[0] === "ا" || s[0] === "ٱ") && s[1] === "ل" && s.length > 2) {
    if (s[2] === "ْ") s.splice(2, 1); // a sukūn on the lām of al-
    const next = s[2];
    const marks3 = s.slice(3, 6).filter((x) => isMark(x));
    if (SUN.has(next) && marks3.includes(SHADDA)) {
      // the sun letter is written once after the hyphen; its shadda is the assimilated lām
      out += "a" + (CONS[next] ?? "") + "-" + (CONS[next] ?? "");
      s.splice(s.indexOf(SHADDA, 3), 1);
      i = 3;
    } else { out += "al-"; i = 2; }
  }
  const vowelAt = (k: number) => s[k] && SHORT.includes(s[k]) ? s[k] : "";
  for (; i < s.length; i++) {
    const c = s[i];
    const last = i === s.length - 1 || s.slice(i + 1).every((x) => isMark(x));
    if (c === "ا" || c === "ٱ") {
      if (i === 0 && c === "ٱ") continue;               // waṣla at the very start
      if (i === 0) { out += ""; continue; }             // bare alif carrying a vowel
      if (out.endsWith("a")) out = out.slice(0, -1) + "ā"; else if (!pausal || !last) out += "ā"; else out += "ā";
      continue;
    }
    if (c === "آ") { out += i === 0 ? "ā" : "ʾā"; continue; }
    if (c === "ى") { out = out.endsWith("a") ? out.slice(0, -1) + "ā" : out + "ā"; continue; }
    if (c === DAGGER) { out = out.endsWith("a") ? out.slice(0, -1) + "ā" : out + "ā"; continue; }
    if (c === "ة") {
      // pausal: -a, otherwise -at + vowel
      const v = vowelAt(i + 1);
      if (pausal || !v) { /* "a" already written by the preceding fatha */ if (!out.endsWith("a")) out += "a"; }
      else out += "t";
      continue;
    }
    if (c === SHADDA) {
      // NFC puts a short vowel before the shadda, so double the consonant before any vowel just written
      const m = /(th|kh|dh|sh|gh|ḥ|ṣ|ḍ|ṭ|ẓ|ʿ|ʾ|[b-df-hj-np-tv-z])(a|i|u|an|in|un)?$/.exec(out);
      if (m) out = out.slice(0, out.length - (m[2]?.length ?? 0)) + m[1] + (m[2] ?? "");
      continue;
    }
    if (SHORT.includes(c)) {
      const finalMark = s.slice(i + 1).every((x) => isMark(x));
      if (c === "ْ") continue;
      if (pausal && finalMark && c !== "َ") continue; // pausal drops tanwīn, ḍamma, kasra; keeps fatḥa (huwa, dhahaba)
      const v = c === "َ" ? "a" : c === "ُ" ? "u" : c === "ِ" ? "i" : c === "ً" ? "an" : c === "ٌ" ? "un" : "in";
      out += v;
      continue;
    }
    if ((c === "و" || c === "ي") && !vowelAt(i + 1) && s[i + 1] !== SHADDA) {
      // a long vowel after its matching short vowel
      if (c === "و" && out.endsWith("u")) { out = out.slice(0, -1) + "ū"; continue; }
      if (c === "ي" && out.endsWith("i")) { out = out.slice(0, -1) + "ī"; continue; }
      if (c === "و" && last && out.endsWith("a") === false && i > 0 && s[i - 1] !== SHADDA) { out += "ū"; continue; }
    }
    if ((c === "أ" || c === "إ") && i === 0) {
      const v = vowelAt(i + 1) || (c === "إ" ? "ِ" : "َ");
      out += v === "ِ" ? "i" : v === "ُ" ? "u" : "a";
      if (vowelAt(i + 1)) i++;
      continue;
    }
    out += CONS[c] ?? (isMark(c) ? "" : c);
  }
  return out.replace(/-$/, "");
}
