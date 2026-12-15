/**
 * The derived-form number (I to X) of a past-tense verb, from its shape against its
 * three root letters, as the reference's dictionary labels verbs ("I كَتَبَ", "III كَاتَبَ",
 * "VIII اِكْتَتَبَ", "X اِسْتَكْتَبَ"). Works on vowelled or bare spelling; the shadda decides
 * I/II, V/VI and IV/IX where the letters alone are the same. Returns null for anything that is
 * not a three-letter root or does not fit a form.
 */
const MARKS = /[ً-ْٰـ]/g;
const SHADDA = "ّ";
const ALIFS = /[أإآٱ]/g;

export function verbForm(lemma: string, root: string): string | null {
  const r = [...root.replace(MARKS, "").replace(/\s+/g, "")];
  if (r.length !== 3) return null;
  const vowelled = lemma.normalize("NFC");
  const bare = vowelled.replace(MARKS, "").replace(ALIFS, "ا");
  const [a, b, c] = r.map((x) => x.replace(ALIFS, "ا"));
  const shaddaAfter = (letter: string, nth = 0) => {
    let seen = -1;
    const chars = [...vowelled.replace(ALIFS, "ا")];
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] === letter && ++seen === nth) return chars.slice(i + 1, i + 4).includes(SHADDA);
    }
    return false;
  };
  // VIII assimilates its t after some first letters (اضطر, اصطبر, ازدجر, ادّكر); accept t, ط or د
  const eighth = new RegExp(`^ا${a}[تطد]${b}${c}$`);
  if (bare === `است${a}${b}${c}`) return "X";
  if (bare === `ان${a}${b}${c}`) return "VII";
  if (eighth.test(bare) || bare === `ات${b}${c}` || bare === `اتّ${b}${c}`) return "VIII";
  if (bare === `ت${a}ا${b}${c}`) return "VI";
  if (bare === `ت${a}${b}${c}`) return "V";
  if (bare === `${a}ا${b}${c}`) return "III";
  if (bare === `ا${a}${b}${c}`) return shaddaAfter(c) ? "IX" : "IV";
  if (bare === `${a}${b}${c}`) return shaddaAfter(b) ? "II" : "I";
  // doubled roots (مَدَّ = م د د) and weak roots written short (قَالَ = ق و ل) are form I
  if (b === c && bare === `${a}${b}`) return "I";
  if ((b === "و" || b === "ي") && bare === `${a}ا${c}`) return "I";
  if ((c === "و" || c === "ي") && (bare === `${a}${b}ا` || bare === `${a}${b}ى`)) return "I";
  return null;
}

/**
 * The vowelled past and present of a derived form (II to X) of a sound three-letter root,
 * from the fixed patterns (III فَاعَلَ / يُفَاعِلُ, VIII اِفْتَعَلَ / يَفْتَعِلُ, X اِسْتَفْعَلَ /
 * يَسْتَفْعِلُ …). The Qur'an data spells many lemmas without full vowels; these give the
 * dictionary its "كَاتَبَ ، يُكَاتِبُ". Weak, hamzated and doubled roots, and VIII with an
 * assimilated t, are irregular and get null, so nothing is ever guessed.
 */
const PATTERNS: Record<string, [string, string]> = {
  II: ["1َ2َّ3َ", "يُ1َ2ِّ3ُ"], III: ["1َا2َ3َ", "يُ1َا2ِ3ُ"], IV: ["أَ1ْ2َ3َ", "يُ1ْ2ِ3ُ"],
  V: ["تَ1َ2َّ3َ", "يَتَ1َ2َّ3ُ"], VI: ["تَ1َا2َ3َ", "يَتَ1َا2َ3ُ"], VII: ["اِنْ1َ2َ3َ", "يَنْ1َ2ِ3ُ"],
  VIII: ["اِ1ْتَ2َ3َ", "يَ1ْتَ2ِ3ُ"], IX: ["اِ1ْ2َ3َّ", "يَ1ْ2َ3ُّ"], X: ["اِسْتَ1ْ2َ3َ", "يَسْتَ1ْ2ِ3ُ"],
};
export function derivedForms(root: string, form: string): { past: string; present: string } | null {
  const r = [...root.replace(MARKS, "").replace(/\s+/g, "")];
  const p = PATTERNS[form];
  if (!p || r.length !== 3) return null;
  if (r.some((x) => "اويءأإآؤئى".includes(x)) || r[1] === r[2]) return null;
  if (form === "VIII" && "صضطظدذزت".includes(r[0])) return null;
  const fill = (t: string) => t.replace("1", r[0]).replace("2", r[1]).replace("3", r[2]);
  return { past: fill(p[0]).normalize("NFC"), present: fill(p[1]).normalize("NFC") };
}
