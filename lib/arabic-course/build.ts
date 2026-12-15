/**
 * The content builder: authored course → validated, annotated rows for
 * ArContent (decision D2). Deterministic: the same source always builds the
 * same output. It never writes to the database; scripts/arabic-course.mts does.
 *
 * Reading lines use a small markup on top of plain Arabic:
 *   قَلَمٌ{khabar,marfu}   occurrence chips (case, role) for that word
 *   ذٰلِكَ=dhalika          the lexeme, when the spelling alone is ambiguous
 * Everything else about a word (meaning, type, gender, number, root) comes
 * from the lexicon, matched by its letters. A word that matches nothing, or
 * more than one lexeme without `=id`, is a build error: published text never
 * shows a guessed analysis.
 */
import { reassemble, skeleton, tokenize, transliterate } from "./arabic";
import { chipProblems } from "./gate";
import type {
  AuthoredBook, AuthoredChapter, AuthoredLexeme, AuthoredLine, AuthoredRule, BuiltBookChapter, BuiltLesson,
  BuiltLexeme, BuiltRule, Catalog, ConceptPart, Form, FormKind, Level, LevelId, Question, ReviewStatus, Segment, Sentence, Source, Token,
} from "./types";
import type { UnitTable } from "./stats";
// units may carry a gloss as a third element (quran-units.json)
type Units = Record<string, [number, string, string?]>;

export interface CourseSource {
  version: number;
  levels: Level[];
  chapters: AuthoredChapter[];
  rules: AuthoredRule[];
  lexicon: AuthoredLexeme[];
  books: AuthoredBook[];
  sources: Source[];
}

export interface Row { kind: string; id: string; data: unknown }
export interface BuildReport { errors: string[]; warnings: string[]; counts: Record<string, number>; quranMap: { manual: number; auto: number; none: number; checkedAbsent: number }; autoMapped: string[] }
export interface BuildOutput { rows: Row[]; catalog: Catalog; lexicon: BuiltLexeme[]; lessons: BuiltLesson[]; rules: BuiltRule[]; report: BuildReport }

// ── Clitics: a closed list, each matched only when the rest is a known word ─

const PREFIXES: { re: RegExp; ar: string; lex: string }[] = [
  { re: /^وَ?/, ar: "وَ", lex: "wa" },
  { re: /^فَ?/, ar: "فَ", lex: "fa" },
];
const PREP_PREFIX: { sk: string; lex: string }[] = [
  { sk: "ب", lex: "bi" }, { sk: "ل", lex: "li" }, { sk: "ك", lex: "ka" },
];
// attached pronouns have their own lexemes (my/me, your/you...): not the free pronouns
const SUFFIXES: { sk: string; lex: string; chips: string[] }[] = [
  { sk: "هما", lex: "suf_huma", chips: ["damir", "attached"] },
  { sk: "كما", lex: "suf_kuma", chips: ["damir", "attached"] },
  { sk: "هم", lex: "suf_hum", chips: ["damir", "attached"] },
  { sk: "هن", lex: "suf_hunna", chips: ["damir", "attached"] },
  { sk: "كم", lex: "suf_kum", chips: ["damir", "attached"] },
  { sk: "كن", lex: "suf_kunna", chips: ["damir", "attached"] },
  { sk: "ها", lex: "suf_ha", chips: ["damir", "attached"] },
  { sk: "نا", lex: "suf_na", chips: ["damir", "attached"] },
  { sk: "ه", lex: "suf_hu", chips: ["damir", "attached"] },
  { sk: "ك", lex: "suf_ka", chips: ["damir", "attached"] }, // ـكِ (kasra) is told apart below
  { sk: "ني", lex: "suf_ni", chips: ["damir", "attached"] }, // verbs only: سَاعَدَنِي (checked below)
  { sk: "ي", lex: "suf_i", chips: ["damir", "attached"] },
];

interface Hit { lex: BuiltLexeme; form: Form | null }

function indexLexicon(lex: BuiltLexeme[]) {
  const idx = new Map<string, Hit[]>();
  const add = (k: string, h: Hit) => { const a = idx.get(k) ?? []; if (!a.some((x) => x.lex.id === h.lex.id && x.form?.kind === h.form?.kind)) a.push(h); idx.set(k, a); };
  for (const l of lex) {
    if (l.id.startsWith("suf_")) continue; // attached pronouns are only ever matched as suffixes
    add(skeleton(l.lemma), { lex: l, form: null });
    for (const f of l.forms) add(skeleton(f.ar), { lex: l, form: f });
  }
  return idx;
}

/** Letters of a surface word reduced for lookup: tanwīn-fatḥa alif and the article are tried off. */
function candidates(sk: string): { stem: string; article: boolean }[] {
  const out = [{ stem: sk, article: false }];
  if (sk.endsWith("ا") && sk.length > 2) out.push({ stem: sk.slice(0, -1), article: false });
  if (sk.startsWith("ال") && sk.length > 3) {
    const rest = sk.slice(2);
    out.push({ stem: rest, article: true });
    if (rest.endsWith("ا")) out.push({ stem: rest.slice(0, -1), article: true });
  }
  return out;
}

export function buildCourse(src: CourseSource, unitTable: UnitTable | Units | null): BuildOutput {
  const units = unitTable as Units | null;
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (m: string) => errors.push(m);

  // ── lexicon ──
  const lexById = new Map<string, BuiltLexeme>();
  for (const a of src.lexicon) {
    if (lexById.has(a.id)) { err(`lexeme ${a.id}: duplicate id`); continue; }
    if (!a.lemma || !a.gloss) err(`lexeme ${a.id}: lemma and gloss are required`);
    for (const p of chipProblems(a.chips ?? [])) err(`lexeme ${a.id}: ${p}`);
    lexById.set(a.id, {
      id: a.id, lemma: a.lemma, gloss: a.gloss, pos: a.pos, senses: a.senses ?? [], chips: a.chips ?? [],
      forms: a.forms ?? [], root: a.root ?? null, pattern: a.pattern ?? null, quran: a.quran,
      topic: a.topic ?? null, tr: a.tr ?? transliterate(a.lemma), source: a.source ?? null, lessons: [],
    });
  }
  const lexicon = [...lexById.values()];
  const idx = indexLexicon(lexicon);
  // present-tense forms keyed without their first (person) letter: يَذْهَبُ → "ذهب"
  const presentTail = new Map<string, Hit[]>();
  const imperatives = new Map<string, Hit[]>();
  for (const l of lexicon) for (const f of l.forms) if (f.kind === "imperative") { const k = skeleton(f.ar); imperatives.set(k, [...(imperatives.get(k) ?? []), { lex: l, form: f }]); }
  for (const l of lexicon) for (const f of l.forms) if (f.kind === "present") {
    const k = skeleton(f.ar).slice(1);
    presentTail.set(k, [...(presentTail.get(k) ?? []), { lex: l, form: f }]);
  }

  // Qur'an unit mapping (D4): explicit, or automatic only when unambiguous
  const quranMap = { manual: 0, auto: 0, none: 0, checkedAbsent: 0 };
  const autoMapped: string[] = [];
  if (units) {
    const bySk = new Map<string, string[]>();
    for (const key of Object.keys(units)) {
      const [, lemma] = key.split("|");
      const k = skeleton(lemma);
      bySk.set(k, [...(bySk.get(k) ?? []), key]);
    }
    for (const l of lexicon) {
      if (l.quran === null) { quranMap.checkedAbsent++; continue; }
      if (l.quran) {
        if (!units[l.quran]) err(`lexeme ${l.id}: quran unit ${l.quran} is not in the corpus table`);
        else quranMap.manual++;
        continue;
      }
      let hits = (bySk.get(skeleton(l.lemma)) ?? []).filter((k) => {
        const root = k.split("|")[0];
        return l.root ? root === l.root : root === "";
      });
      // same letters and root can still be another word (مُذَكَّر masculine / مُذَكِّر reminder):
      // map automatically only when the vowelled lemma agrees too
      hits = hits.filter((k) => lemmaKey(k.split("|")[1]) === lemmaKey(l.lemma));
      // and the same part of speech (حَال "state" is not the verb حالَ)
      const kind = l.pos === "verb" ? "V" : l.pos === "particle" ? "P" : "N";
      hits = hits.filter((k) => units[k][1] === kind);
      if (l.id.startsWith("suf_")) hits = []; // attached pronouns are mapped by hand to the corpus person tags
      if (hits.length === 1) { l.quran = hits[0]; quranMap.auto++; autoMapped.push(`${l.id} (${l.gloss}) → ${hits[0]} "${units[hits[0]][2] ?? ""}"`); }
      else { l.quran = undefined; quranMap.none++; }
    }
  }

  // ── tokens ──
  // lenient: a word no lexeme matches is left unannotated (shown as text) instead of failing the build — for book texts
  let lenient = false;
  const missing: string[] = [];
  const annotate = (line: AuthoredLine, sid: string, where: string): Sentence => {
    const chunks = line.ar.split(/(\s+)/);
    const notes: { lex?: string; chips?: string[] }[] = [];
    const clean = chunks.map((ch, i) => {
      if (i % 2 === 1) return ch;
      let lex: string | undefined; let chips: string[] | undefined;
      const c = ch.replace(/=([A-Za-z0-9_-]+)/g, (_, id) => { lex = id; return ""; })
        .replace(/\{([^}]*)\}/g, (_, list: string) => { chips = list.split(",").map((s) => s.trim()).filter(Boolean); return ""; });
      notes.push({ lex, chips });
      return c;
    }).join("");
    const pieces = tokenize(clean);
    if (reassemble(pieces) !== clean.trimStart()) err(`${where}: tokens do not reassemble`);
    // map each chunk's note to the last word piece of that chunk
    const words = clean.trim().split(/\s+/);
    const tokens: Token[] = [];
    let pi = 0;
    words.forEach((w, wi) => {
      const sub = tokenize(w);
      const lastWord = [...sub].reverse().find((p) => !p.p);
      for (const p of sub) {
        const piece = pieces[pi++];
        const tok: Token = { i: tokens.length, t: piece.t, sp: piece.sp, ...(piece.p ? { p: true as const } : {}) };
        if (!piece.p) {
          const note = p === lastWord ? notes[wi] : {};
          resolveToken(tok, note.lex, note.chips ?? [], line.gloss?.[tokens.filter((t) => !t.p).length], `${where} "${piece.t}"`);
        }
        tokens.push(tok);
      }
    });
    tagJarr(tokens);
    return { id: sid, ar: clean, en: line.en, tokens, ...(line.speaker ? { speaker: line.speaker } : {}), audio: null };
  };

  /**
   * A noun directly after a particle of jarr (فِي الْبَيْتِ) or carrying one as a prefix (بِالْقَلَمِ) is
   * majrūr, always: tag it so every reading shows it once rule 28 is learnt. Never across punctuation
   * («فِي» «كِتَابٌ» quotes a word), never on fixed nouns, and never against a state already authored.
   */
  const FIXED = ["damir", "isharah", "mawsul", "istifham", "attached"];
  const STATES = ["marfu", "mansub", "majrur", "majzum"];
  const tagJarr = (tokens: Token[]) => {
    const add = (chips: string[]) => (chips.some((c) => STATES.includes(c)) ? chips : [...chips, "majrur", "ism_majrur"]);
    tokens.forEach((tok, i) => {
      if (tok.p || !tok.chips?.includes("noun") || tok.chips.some((c) => FIXED.includes(c))) return;
      const prev = tokens[i - 1];
      // عَلَيْهِ already has its noun (the pronoun): only a bare particle governs the next word
      const bare = !prev ? false : prev.seg ? prev.seg[prev.seg.length - 1].lex === prev.lex : skeleton(prev.t) === skeleton(lexById.get(prev.lex ?? "")?.lemma ?? "");
      const after = prev && !prev.p && prev.sp !== "" && bare ? !!prev.chips?.includes("jarr") : false;
      const stem = tok.seg?.find((g) => g.lex === tok.lex);
      const prefixed = !!tok.seg && !!stem && tok.seg.indexOf(stem) > 0 && tok.seg[tok.seg.indexOf(stem) - 1].chips.includes("jarr");
      if (!after && !prefixed) return;
      tok.chips = add(tok.chips);
      if (stem) stem.chips = add(stem.chips);
    });
  };

  const resolveToken = (tok: Token, forced: string | undefined, occChipsIn: string[], glossOverride: string | undefined, where: string) => {
    // {-istifham} drops a lexeme chip for this occurrence: مَنْ as *whoever* is not a question word here
    const dropped = occChipsIn.filter((c) => c.startsWith("-")).map((c) => c.slice(1));
    const occChips = occChipsIn.filter((c) => !c.startsWith("-"));
    for (const p of chipProblems([...occChips, ...dropped])) err(`${where}: ${p}`);
    const keep = (chips: string[]) => chips.filter((c) => !dropped.includes(c));
    const sk = skeleton(tok.t);
    let futureTok = false;
    type Found = { hit: Hit; article: boolean; pre: { lex: string; chips: string[] }[]; suf: (typeof SUFFIXES)[number] | null; tiny?: boolean };
    let found: Found[] = [];
    const tryStem = (s: string, pre: Found["pre"], suf: Found["suf"]) => {
      for (const c of candidates(s)) {
        const hits = idx.get(c.stem) ?? (c.stem.endsWith("ت") ? (idx.get(c.stem.slice(0, -1) + "ة") ?? []) : []);
        for (const h of hits) found.push({ hit: h, article: c.article, pre, suf });
      }
    };
    tryStem(sk, [], null);
    // regular endings on a known noun: dual -ān/-ayn, sound plurals -ūn/-īn and -āt (matching only; no form is generated).
    // Also run after a prefix comes off (وَالْمُسْلِمِينَ), with the surface text that is left.
    const inflect = (skel: string, surf: string, pre: Found["pre"]) => {
      const art = skel.startsWith("ال") && skel.length > 4;
      const base = art ? skel.slice(2) : skel;
      const tries: [string, FormKind][] = [];
      // -ين is dual (ـَيْنِ) or a sound plural (ـِينَ): the written vowel before the yāʾ decides; unvowelled, dual is tried first
      const plYa = /\u0650\u064A\u0646[\u064E]?$/.test(surf);
      for (const [suf, kind] of [["ان", "dual"], ["ين", "dual"], ["ون", "masc_pl"]] as [string, FormKind][]) if (base.endsWith(suf) && base.length > suf.length + (kind === "dual" ? 1 : 2) && !(plYa && suf === "ين")) tries.push([base.slice(0, -suf.length), kind]);
      if (base.endsWith("ين") && base.length > 4) tries.push([base.slice(0, -2), "masc_pl"]);
      if (base.endsWith("تان") || base.endsWith("تين")) tries.push([base.slice(0, -3) + "ة", "dual"]);
      if (base.endsWith("ات") && base.length > 4) tries.push([base.slice(0, -2) + "ة", "fem_pl"], [base.slice(0, -2), "fem_pl"]);
      const before = found.length;
      for (const [stem, kind] of tries) {
        const hits = (idx.get(stem) ?? []).filter((h) => h.lex.pos === "noun" && (!h.form || h.form.kind === "fem"));
        // look-alikes (رَجُل man / رِجْل leg): keep those whose vowels match the written word
        const bare = splitLetters(art ? splitLetters(surf, [2], 0).stem : surf, [], [...base].length - [...stem].length + (stem.endsWith("ة") && !base.endsWith("ة") ? 1 : 0)).stem.replace(/^(.)([\u064B-\u0652]*)/, (_m, a: string, b: string) => a + (art ? b.replace("\u0651", "") : b));
        const close = hits.filter((h) => vowelCore(bare, true) === vowelCore((h.form?.ar ?? h.lex.lemma).replace(/ة[\u064B-\u0652]*$/, ""), true));
        for (const h of close.length ? close : hits) found.push({ hit: { lex: h.lex, form: { ar: tok.t, kind } }, article: art, pre, suf: null });
        if (found.length > before) break;
      }
    };
    if (!found.length) inflect(sk, tok.t, []);
    // regular verb conjugations of a known verb: past + person ending, present prefix (+ ending), future سَ
    const conjugated = (word: string, tail = 0): { hits: Hit[]; fut: boolean } => {
      const verbs = (k: string, kind: "past" | "present") => (kind === "past" ? (idx.get(k) ?? []).filter((h) => h.lex.pos === "verb" && !h.form) : (presentTail.get(k) ?? []));
      let rest = word, fut = false;
      if (/^س[أنتي]/.test(rest) && rest.length > 4) { rest = rest.slice(1); fut = true; }
      const out: Hit[] = [];
      // a doer ending (كَتَبْتُ، كَتَبْنَا) follows a sukūn; after a vowel the same letters are an object pronoun (شَكَرَنَا *he thanked us*)
      const letters = tok.t.match(/[\u0621-\u064A\u0671](?:[\u064B-\u0652\u0670]*)/g) ?? [];
      // tail: letters after this word in the token (an object pronoun already split off)
      const vowelBefore = (k: number) => { const L = letters[letters.length - 1 - k - tail] ?? ""; return /[\u064E-\u0650]/.test(L) && !/\u0652/.test(L); };
      if (!fut) for (const suf of ["تما", "تم", "تن", "نا", "وا", "ت", "ا", "ن"]) {
        // (not ت: the feminine ـَتْ follows a fatḥa)
        if (["تما", "تم", "تن", "نا", "ن"].includes(suf) && rest.endsWith(suf) && vowelBefore([...suf].length)) continue;
        if (rest.endsWith(suf) && rest.length > suf.length + 1) out.push(...verbs(rest.slice(0, -suf.length), "past").map((h) => ({ lex: h.lex, form: { ar: tok.t, kind: "past" as FormKind } })));
        // a hollow verb drops its middle alif before a consonant ending: قَالَ → قُلْتُ، كَانَ → كُنَّا
        if (!out.length && ["تما", "تم", "تن", "نا", "ت", "ن"].includes(suf) && rest.endsWith(suf) && [...rest.slice(0, -suf.length)].length === 2) {
          const st = rest.slice(0, -suf.length);
          out.push(...verbs(st[0] + "ا" + st[1], "past").map((h) => ({ lex: h.lex, form: { ar: tok.t, kind: "past" as FormKind } })));
        }
        if (out.length) break;
      }
      if (!out.length && /^[أنتي]/.test(rest)) {
        const tail = rest.slice(1);
        for (const suf of ["", "ون", "ين", "ان", "وا", "ن"]) {
          if (suf && !(tail.endsWith(suf) && tail.length > suf.length + 1)) continue;
          out.push(...verbs(suf ? tail.slice(0, -suf.length) : tail, "present").map((h) => ({ lex: h.lex, form: { ar: tok.t, kind: "present" as FormKind } })));
          if (out.length) break;
        }
      }
      if (!out.length) for (const suf of ["وا", "ي", "ا", "ن"]) {
        // commands to a woman, to two or to a group: اُنْظُرِي، اُنْظُرُوا
        if (word.endsWith(suf) && word.length > suf.length + 2) out.push(...(imperatives.get(word.slice(0, -suf.length)) ?? []).map((h) => ({ lex: h.lex, form: { ar: tok.t, kind: "imperative" as FormKind } })));
        if (out.length) break;
      }
      return { hits: out, fut: fut && out.length > 0 };
    };
    if (!found.length) {
      const c = conjugated(sk);
      for (const h of c.hits) found.push({ hit: h, article: false, pre: [], suf: null });
      if (c.fut) futureTok = true;
    }
    if (!found.length) {
      // clitics, a closed list: wa/fa, then bi/li/ka, then a pronoun suffix; each only if the rest is a known word
      const variants: { sk: string; pre: Found["pre"] }[] = [{ sk, pre: [] }];
      for (const [P, lex] of [["و", "wa"], ["ف", "fa"]] as const) {
        if (sk.startsWith(P) && sk.length > 2) variants.push({ sk: sk.slice(1), pre: [{ lex, chips: ["atf"] }] });
      }
      for (const v of [...variants]) for (const P of PREP_PREFIX) if (v.sk.startsWith(P.sk) && v.sk.length > 2) {
        const rest = v.sk.slice(1);
        // a lām with a fatḥa is the lām of emphasis (لَغَفُورٌ، لَقَدْ), not لِ of jarr; لَ before a pronoun suffix is still لِ (لَهُ)
        const lamVowel = P.sk === "ل" ? splitLetters(tok.t, [...v.pre.map(() => 1), 1], 0).pre[v.pre.length] ?? "" : "";
        if (P.sk === "ل" && lamVowel.includes("\u064E") && lexById.has("la_t") && !SUFFIXES.some((S) => S.sk === rest)) {
          variants.push({ sk: rest, pre: [...v.pre, { lex: "la_t", chips: ["tawkid_p"] }] });
          continue;
        }
        // li + al- is written لِلْ: the article's alif drops
        variants.push({ sk: P.sk === "ل" && rest.startsWith("ل") ? "ا" + rest : rest, pre: [...v.pre, { lex: P.lex, chips: ["jarr"] }] });
      }
      for (const v of variants) {
        if (v.pre.length) {
          const before = found.length;
          tryStem(v.sk, v.pre, null);
          if (found.length === before) {
            const c = conjugated(v.sk);
            for (const h of c.hits) found.push({ hit: h, article: false, pre: v.pre, suf: null });
            if (c.fut) futureTok = true;
          }
          if (found.length === before) inflect(v.sk, splitLetters(tok.t, v.pre.map(() => 1), 0).stem, v.pre);
        }
        for (const S of SUFFIXES) if (v.sk.endsWith(S.sk) && v.sk.length > S.sk.length) {
          const before = found.length;
          const stemSk = v.sk.slice(0, -S.sk.length);
          tryStem(stemSk, v.pre, S);
          // a final ى is written ي before a pronoun: عَلَيْهِ، إِلَيْكَ (particles only)
          // and a final ى is written ا before a pronoun: رَوَى → رَوَاهُ، مَوْلًى → مَوْلَانَا (any word)
          if (found.length === before && stemSk.endsWith("ا") && [...stemSk].length > 2) tryStem(stemSk.slice(0, -1) + "ى", v.pre, S);
          if (found.length === before && stemSk.endsWith("ي")) {
            tryStem(stemSk.slice(0, -1) + "ى", v.pre, S);
            found.splice(before, found.length - before, ...found.slice(before).filter((f) => f.hit.lex.pos === "particle"));
          }
          // a one-letter stem with a pronoun is only بِ or لِ: بِهِ، لَهُ (never وَ، كَ، فَ)
          if ([...stemSk].length < 2) { found.splice(before, found.length - before, ...found.slice(before).filter((f) => f.hit.lex.pos === "particle" && (stemSk === "ب" || stemSk === "ل") && f.hit.lex.id !== "la_t" && !v.pre.length).map((f) => ({ ...f, tiny: true }))); continue; }
          if (found.length === before) {
            // a conjugated verb with an object pronoun: نَسَخْتُهَا
            const c = conjugated(v.sk.slice(0, -S.sk.length), [...S.sk].length);
            for (const h of c.hits) found.push({ hit: h, article: false, pre: v.pre, suf: S });
          }
        }
      }
    }
    // last resort: a noun written without its ة, as numbers are before a feminine noun (ثَلَاثُ سَاعَاتٍ) and in 11–19 (أَحَدَ عَشَرَ)
    if (!found.length) for (const c of candidates(sk)) for (const h of idx.get(c.stem + "ة") ?? []) if (!h.form && h.lex.pos === "noun") found.push({ hit: h, article: c.article, pre: [], suf: null });
    // and the reverse: a regular feminine (وَاحِدَةٌ from وَاحِدٌ) when the entry lists no feminine form
    if (!found.length) for (const c of candidates(sk)) if (c.stem.endsWith("ة") && c.stem.length > 3) for (const h of idx.get(c.stem.slice(0, -1)) ?? []) if (!h.form && h.lex.pos === "noun") found.push({ hit: { lex: h.lex, form: { ar: tok.t, kind: "fem" } }, article: c.article, pre: [], suf: null });
    if (forced) found = found.filter((f) => f.hit.lex.id === forced);
    found = found.filter((f) => !(f.article && f.hit.lex.pos === "verb")); // a word with al- is never a verb
    if (/[\u064B-\u064D]/.test(tok.t)) found = found.filter((f) => f.hit.lex.pos !== "verb"); // nor is a word with tanwīn (وَلَدٍ)
    found = found.filter((f) => !(f.article && f.hit.form?.kind === "variant" && [...skeleton(f.hit.form.ar)].length <= 2)); // a two-letter variant (ذِي، ذَا) never takes al-: الَّذِي is not الْ + ذِي
    found = found.filter((f) => !(f.suf?.lex === "suf_ni" && f.hit.lex.pos === "noun")); // ـنِي joins verbs and particles, not nouns
    if (found.some((f) => !f.tiny)) found = found.filter((f) => !f.tiny); // بِهِ only when nothing longer fits
    // letters alone can't tell كِتَاب from كُتَّاب or أَنْتَ from أَنْتِ: break ties on the vowels
    if (new Set(found.map((f) => f.hit.lex.id)).size > 1) {
      const surf = (f: Found) => {
        let stem = splitLetters(tok.t, f.pre.map(() => 1), f.suf ? [...f.suf.sk].length : 0).stem;
        // drop the article, and the shadda a sun letter takes from it (NFC may put a vowel before the shadda)
        if (f.article) stem = splitLetters(stem, [2], 0).stem.replace(/^(.)([\u064B-\u0652]*)/, (_m, a: string, b: string) => a + b.replace("\u0651", ""));
        return stem;
      };
      const formOf = (f: Found) => f.hit.form?.ar ?? f.hit.lex.lemma;
      for (const dropFinal of [false, true]) {
        const exact = found.filter((f) => vowelCore(surf(f), dropFinal) === vowelCore(formOf(f), dropFinal));
        if (exact.length && new Set(exact.map((f) => f.hit.lex.id)).size === 1) { found = exact; break; }
      }
    }
    const lexIds = [...new Set(found.map((f) => f.hit.lex.id))];
    if (!lexIds.length) {
      if (forced && lexById.has(forced)) { // authored lexeme for a spelling the matcher cannot reach
        const l = lexById.get(forced)!;
        Object.assign(tok, { lex: l.id, gloss: glossOverride ?? l.gloss, tr: transliterate(tok.t, false), chips: keep([l.pos, ...l.chips, ...occChips]), prov: "curated" as const });
        return;
      }
      if (lenient) { missing.push(tok.t); return; }
      err(`${where}: no lexeme matches${forced ? ` (=${forced})` : ""}`);
      return;
    }
    if (lexIds.length > 1) { if (lenient) { missing.push(tok.t); return; } err(`${where}: ambiguous (${lexIds.join(", ")}); add =id`); return; }
    const best = found.find((f) => !f.pre.length && !f.suf) ?? found[0];
    const l = best.hit.lex;
    const formChips = formAdjust(l.chips, best.hit.form);
    const def = [...(best.article ? ["marifa"] : []), ...(futureTok ? ["future"] : [])];
    const chips = keep([...new Set([l.pos, ...formChips, ...def, ...occChips])]);
    for (const p of chipProblems(chips)) err(`${where}: ${p}`);
    const gloss = glossOverride ?? formGloss(l, best.hit.form) ?? l.gloss;
    Object.assign(tok, { lex: l.id, gloss, tr: transliterate(tok.t, false), chips, prov: forced || occChips.length ? "curated" : "auto" } as Partial<Token>);
    if (best.pre.length || best.suf) {
      const seg = (lexId: string, t: string, extra: string[]): Segment => {
        const x = lexById.get(lexId);
        if (!x) err(`${where}: clitic lexeme ${lexId} is missing from the lexicon`);
        return { t, ...(x ? { lex: lexId, gloss: x.gloss } : {}), chips: [...new Set([x?.pos ?? "particle", ...(x?.chips ?? []), ...extra])] };
      };
      const counts = [...best.pre.map(() => 1)];
      const parts = splitLetters(tok.t, counts, best.suf ? [...best.suf.sk].length : 0);
      tok.seg = [
        ...best.pre.map((p, k) => seg(p.lex, parts.pre[k], p.chips)),
        { t: parts.stem, lex: l.id, gloss: formGloss(l, best.hit.form) ?? l.gloss, chips: [...new Set([l.pos, ...formChips, ...def])] },
        ...(best.suf ? [seg(best.suf.lex === "suf_ka" && parts.suf.includes("\u0650") ? "suf_ki" : best.suf.lex, parts.suf, best.suf.chips)] : []),
      ];
    }
  };

  // ── lessons ──
  const lessons: BuiltLesson[] = [];
  const chapterIds = new Set<string>();
  const levelIds = new Set(src.levels.map((l) => l.id));
  const lessonIds = new Set<string>();
  const stageTaught = new Map<string, string>(); // r@k → lesson
  let globalOrder = 0;
  for (const ch of src.chapters) {
    if (chapterIds.has(ch.id)) err(`chapter ${ch.id}: duplicate id`);
    chapterIds.add(ch.id);
    if (!levelIds.has(ch.levelId)) err(`chapter ${ch.id}: unknown level ${ch.levelId}`);
    ch.lessons.forEach((a, i) => {
      const where = `lesson ${a.id}`;
      if (lessonIds.has(a.id)) err(`${where}: duplicate id`);
      lessonIds.add(a.id);
      for (const w of a.words) if (!lexById.has(w)) err(`${where}: unknown word ${w}`);
      if (new Set(a.words).size !== a.words.length) err(`${where}: a word is listed twice`);
      for (const s of a.stages ?? []) {
        if (!/^r\d+@\d+$/.test(s)) err(`${where}: bad stage ${s}`);
        else if (stageTaught.has(s)) err(`${where}: stage ${s} is already taught by ${stageTaught.get(s)}`);
        else stageTaught.set(s, a.id);
      }
      checkQuestions(a.quiz, where, err);
      if (!a.quiz.length) err(`${where}: no quiz`);
      const sentences = a.reading.lines.map((ln, k) => annotate(ln, `${a.id}.s${k + 1}`, `${where} reading ${k + 1}`));
      if (a.reading.kind === "conversation" && a.reading.lines.some((l) => !l.speaker)) err(`${where}: a conversation needs a speaker on every line`);
      // every new word must occur in the reading or a concept example
      const used = new Set<string>();
      for (const s of sentences) for (const t of s.tokens) { if (t.lex) used.add(t.lex); for (const g of t.seg ?? []) if (g.lex) used.add(g.lex); }
      const exampleText = a.concepts.flatMap((c) => c.parts).flatMap((p) => exampleStrings(p)).map(skeleton).join(" ");
      for (const w of a.words) {
        const l = lexById.get(w);
        if (!l) continue;
        l.lessons.push(a.id);
        const inExamples = [l.lemma, ...l.forms.map((f) => f.ar)].some((f) => exampleText.includes(skeleton(f)));
        if (!used.has(w) && !inExamples) err(`${where}: new word ${w} appears in no reading line or example`);
      }
      lessons.push({
        ...a, chapterId: ch.id, levelId: ch.levelId, order: i + 1, globalOrder: ++globalOrder,
        stages: a.stages ?? [], reading: { title: a.reading.title, kind: a.reading.kind, titleAr: a.reading.titleAr, sentences }, review: a.review ?? "unreviewed", version: src.version,
      } as BuiltLesson);
    });
  }

  // ── rules ──
  const rules: BuiltRule[] = [];
  const ns = new Set<number>();
  for (const r of src.rules) {
    const where = `rule ${r.n}`;
    if (ns.has(r.n)) err(`${where}: duplicate`);
    ns.add(r.n);
    if (!r.examples.length) err(`${where}: no examples`);
    if (r.exercises.length < 4) err(`${where}: needs at least 4 exercises (has ${r.exercises.length})`);
    checkQuestions(r.exercises, where, err);
    for (const ch of r.chips) {
      for (const p of chipProblems([ch.id])) err(`${where}: ${p}`);
      if ((ch.stage ?? 1) > r.stages.length) err(`${where}: chip ${ch.id} unlocks at a stage that does not exist`);
    }
    const stages = r.stages.map((label, k) => ({ k: k + 1, label, lessonId: stageTaught.get(`r${r.n}@${k + 1}`) ?? null }));
    const first = stages.find((s) => s.lessonId)?.lessonId;
    const firstLesson = first ? lessons.find((l) => l.id === first) : undefined;
    rules.push({ ...r, id: `r${r.n}`, levelId: firstLesson?.levelId ?? levelForRule(r.n), chapterId: firstLesson?.chapterId ?? null, stages, review: r.review ?? "unreviewed" } as BuiltRule);
  }
  for (const [s, lesson] of stageTaught) {
    const [n, k] = s.slice(1).split("@").map(Number);
    const rule = src.rules.find((r) => r.n === n);
    if (!rule) err(`lesson ${lesson}: teaches ${s} but rule ${n} is not authored`);
    else if (k > rule.stages.length) err(`lesson ${lesson}: teaches ${s} but rule ${n} has ${rule.stages.length} stages`);
  }
  const missingRules = Array.from({ length: 110 }, (_, i) => i + 1).filter((n) => !ns.has(n));
  if (missingRules.length) warnings.push(`rules not yet authored: ${compactRanges(missingRules)}`);

  // ── books ──
  const bookChapters: BuiltBookChapter[] = [];
  for (const b of src.books) {
    if (!levelIds.has(b.levelId)) err(`book ${b.id}: unknown level`);
    if (b.availability !== "unavailable" && !b.chapters.length) err(`book ${b.id}: no chapters but not marked unavailable`);
    if (b.availability === "unavailable" && b.chapters.length) err(`book ${b.id}: marked unavailable but has chapters`);
    for (const s of b.sourceIds) if (!src.sources.some((x) => x.id === s)) err(`book ${b.id}: unknown source ${s}`);
    let n = 0;
    lenient = true;
    for (const c of b.chapters) {
      bookChapters.push({
        id: c.id, bookId: b.id, n: c.intro ? 0 : ++n, intro: !!c.intro, titleEn: c.titleEn, titleAr: c.titleAr,
        ref: c.ref ?? null, note: c.note ?? null,
        sentences: c.lines.map((ln, k) => annotate(ln, `${b.id}/${c.id}.s${k + 1}`, `book ${b.id}/${c.id} line ${k + 1}`)),
      });
    }
    lenient = false;
  }
  if (missing.length) warnings.push(`book words with no lexicon entry yet (shown as plain text): ${new Set(missing).size} distinct`);

  for (const l of lexicon) if (!l.lessons.length && l.topic) warnings.push(`word ${l.id} (topic ${l.topic}) is taught by no lesson yet`);

  // ── catalog ──
  const catalog: Catalog = {
    version: src.version,
    builtAt: new Date(0).toISOString(), // filled by the loader; kept fixed here so builds compare equal
    levels: src.levels,
    chapters: src.chapters.map((c, i) => ({ id: c.id, levelId: c.levelId, order: i + 1, titleEn: c.titleEn, titleAr: c.titleAr, icon: c.icon, topic: c.topic ?? null, lessons: c.lessons.map((l) => l.id) })),
    lessons: lessons.map((l) => ({ id: l.id, chapterId: l.chapterId, levelId: l.levelId, order: l.order, globalOrder: l.globalOrder, titleEn: l.titleEn, titleAr: l.titleAr, words: l.words, minutes: l.minutes, stages: l.stages ?? [] })),
    rules: rules.sort((a, b) => a.n - b.n).map((r) => ({ id: r.id, n: r.n, levelId: r.levelId, chapterId: r.chapterId, titleEn: r.titleEn, titleAr: r.titleAr, tr: r.tr ?? null, short: r.short, stages: r.stages, chips: r.chips, exercises: r.exercises.length })),
    books: src.books.map((b) => ({ id: b.id, levelId: b.levelId, titleEn: b.titleEn, titleAr: b.titleAr, author: b.author, description: b.description, cover: b.cover, availability: b.availability, note: b.note ?? null, chapters: b.chapters.map((c) => ({ id: c.id, titleEn: c.titleEn, titleAr: c.titleAr, intro: !!c.intro })) })),
    sources: src.sources,
  };

  const rows: Row[] = [
    { kind: "catalog", id: "course", data: catalog },
    { kind: "lexicon", id: "course", data: lexicon },
    ...lessons.map((l) => ({ kind: "lesson", id: l.id, data: l })),
    ...rules.map((r) => ({ kind: "rule", id: r.id, data: r })),
    ...bookChapters.map((c) => ({ kind: "bookch", id: `${c.bookId}/${c.id}`, data: c })),
  ];

  const forms = lexicon.reduce((s, l) => s + 1 + l.forms.length, 0);
  const counts = {
    levels: src.levels.length, chapters: src.chapters.length, lessons: lessons.length,
    rules: rules.length, ruleStages: rules.reduce((s, r) => s + r.stages.length, 0),
    stagesTaught: stageTaught.size, exercises: rules.reduce((s, r) => s + r.exercises.length, 0),
    quizQuestions: lessons.reduce((s, l) => s + l.quiz.length, 0),
    lexemes: lexicon.length, forms, reviewItems: lexicon.length,
    roots: new Set(lexicon.map((l) => l.root).filter(Boolean)).size,
    readingSentences: lessons.reduce((s, l) => s + l.reading.sentences.length, 0),
    books: src.books.length, bookChapters: bookChapters.length,
    bookSentences: bookChapters.reduce((s, c) => s + c.sentences.length, 0),
  };
  return { rows, catalog, lexicon, lessons, rules, report: { errors, warnings, counts, quranMap, autoMapped } };
}

const MARK = /[\u064B-\u0652\u0670]/;
/** A lemma compared with the corpus's spelling, which leaves out a fatḥa before alif and the case ending. */
const lemmaKey = (s: string) => vowelCore(s, true).replace(/\u064E(?=[\u0627\u0649])/g, "").replace(/\u0670/g, "\u0627");
/** Vowelled letters for telling look-alike words apart: no sukūn or tatweel; optionally without the case ending. */
export function vowelCore(s: string, dropFinal: boolean): string {
  let t = s.normalize("NFC").replace(/\u0640/g, "").replace(/\u0671/g, "\u0627").replace(/\u0652/g, "");
  if (dropFinal) t = t.replace(/\u064B\u0627$|\u0627\u064B$/, "").replace(/[\u064B-\u0650]+$/, "");
  return t;
}
/** Cut a written word into prefix letters, stem and suffix letters, keeping each letter's marks with it. */
export function splitLetters(text: string, pre: number[], sufLetters: number): { pre: string[]; stem: string; suf: string } {
  const ch = [...text];
  const units: string[] = [];
  for (const c of ch) { if (MARK.test(c) && units.length) units[units.length - 1] += c; else units.push(c); }
  const out: string[] = [];
  let i = 0;
  for (const n of pre) { out.push(units.slice(i, i + n).join("")); i += n; }
  const end = units.length - sufLetters;
  return { pre: out, stem: units.slice(i, end).join(""), suf: units.slice(end).join("") };
}

function formAdjust(chips: string[], form: Form | null): string[] {
  if (!form) return chips;
  const drop = (xs: string[], ...ids: string[]) => xs.filter((x) => !ids.includes(x));
  switch (form.kind) {
    case "pl": case "pl2": return [...drop(chips, "sing", "dual"), "pl"];
    case "masc_pl": return [...drop(chips, "sing", "dual", "fem"), "pl", "masc"];
    case "fem_pl": return [...drop(chips, "sing", "dual", "masc"), "pl", "fem"];
    case "dual": return [...drop(chips, "sing", "pl"), "dual"];
    case "fem": return [...drop(chips, "masc"), "fem"];
    case "present": return [...drop(chips, "past", "command"), "present"];
    case "imperative": return [...drop(chips, "past", "present"), "command"];
    case "masdar": return ["masdar"];
    default: return chips;
  }
}

function formGloss(l: BuiltLexeme, f: Form | null): string | undefined {
  if (!f) return undefined;
  const g = f.gloss;
  if (g) return g;
  if (f.kind === "pl" || f.kind === "pl2" || f.kind === "masc_pl" || f.kind === "fem_pl") return `${l.gloss} (plural)`;
  if (f.kind === "dual") return `${l.gloss} (two)`;
  if (f.kind === "fem") return `${l.gloss} (feminine)`;
  return undefined;
}

function exampleStrings(p: ConceptPart): string[] {
  if (p.kind === "examples") return p.items.map((x) => x.ar);
  const inline = (s: string) => [...s.matchAll(/\[([^\]|]+)/g)].map((m) => m[1]);
  if (p.kind === "text" || p.kind === "tip") return inline(p.text);
  if (p.kind === "bullets") return p.items.flatMap(inline);
  if (p.kind === "table") return p.rows.flat().flatMap(inline);
  if (p.kind === "mistakes") return [...p.items.flatMap((x) => [...inline(x.wrong), ...inline(x.right)]), ...(p.note ? inline(p.note) : [])];
  return [];
}

export function checkQuestions(qs: Question[], where: string, err: (m: string) => void) {
  const ids = new Set<string>();
  for (const q of qs) {
    const w = `${where} ${q.id}`;
    if (ids.has(q.id)) err(`${w}: duplicate question id`);
    ids.add(q.id);
    switch (q.type) {
      case "choice":
        if (q.options.length < 2) err(`${w}: fewer than 2 options`);
        if (!(q.answer >= 0 && q.answer < q.options.length)) err(`${w}: answer out of range`);
        if (new Set(q.options).size !== q.options.length) err(`${w}: duplicate options`);
        break;
      case "blanks": {
        const n = (q.text.match(/___/g) ?? []).length;
        if (n !== q.blanks.length) err(`${w}: ${n} blanks in text, ${q.blanks.length} answers`);
        for (const b of q.blanks) if (!b.length || !b.some((x) => q.chips.some((c) => skeleton(c) === skeleton(x)))) err(`${w}: a blank's answer is not among the chips`);
        break;
      }
      case "build":
        if (q.words.length < 2) err(`${w}: build needs 2+ words`);
        break;
      case "match":
        if (q.pairs.length < 2) err(`${w}: match needs 2+ pairs`);
        if (new Set(q.pairs.map((p) => p[1])).size !== q.pairs.length) err(`${w}: two pairs share an answer`);
        break;
      case "type":
        if (!q.accept.length) err(`${w}: no accepted answer`);
        break;
      case "tokens": {
        const n = tokenize(q.sentence).filter((p) => !p.p).length;
        if (!q.answer.length || q.answer.some((i) => i < 0 || i >= n)) err(`${w}: token index out of range`);
        break;
      }
    }
  }
}

export function levelForRule(n: number): LevelId {
  return n <= 27 ? "L2" : n <= 51 ? "L3" : n <= 70 ? "L4" : n <= 97 ? "L5" : "L6";
}

function compactRanges(ns: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < ns.length; i++) {
    let j = i;
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    out.push(i === j ? `${ns[i]}` : `${ns[i]}–${ns[j]}`);
    i = j;
  }
  return out.join(", ");
}

export type { ReviewStatus };
