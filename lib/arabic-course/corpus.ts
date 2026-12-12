/**
 * Qur'an corpus segments → the course's word inspector (spec §13, §14). Every
 * chip comes from a tag the Quranic Arabic Corpus itself gives the segment;
 * nothing is inferred from spelling. Syntactic roles (mubtadaʾ, fāʿil…) are not
 * in the morphology, so none are shown for Qur'an words.
 */
import type { Segment } from "./types";

/** [form, pos, tags, lemma, root] as in public/data/qseg/<sūrah>.json */
export type CorpusSeg = [string, string, string, string, string];

const PERSON = /^([123])?([MF])?([SDP])?$/;

export function segChips(seg: CorpusSeg): string[] {
  const [, pos, tagStr] = seg;
  const tags = tagStr.split("|");
  const has = (t: string) => tags.includes(t);
  const out: string[] = [pos === "V" ? "verb" : pos === "P" ? "particle" : "noun"];
  if (pos === "N") {
    if (has("PRON")) out.push("damir");
    if (has("PRON") && has("SUFF")) out.push("attached");
    if (has("DEM")) out.push("isharah");
    if (has("REL")) out.push("mawsul");
    if (has("PN")) out.push("proper");
    if (has("ACT_PCPL")) out.push("ism_fail");
    if (has("PASS_PCPL")) out.push("ism_maful");
    if (has("VN")) out.push("masdar");
    if (has("NOM")) out.push("marfu");
    if (has("ACC")) out.push("mansub");
    if (has("GEN")) out.push("majrur");
  }
  if (pos === "V") {
    if (has("PERF")) out.push("past");
    if (has("IMPF")) out.push("present");
    if (has("IMPV")) out.push("command");
    if (has("PASS")) out.push("passive");
    if (has("MOOD:IND")) out.push("marfu");
    if (has("MOOD:SUBJ")) out.push("mansub");
    if (has("MOOD:JUS")) out.push("majzum");
    const vf = tags.find((t) => t.startsWith("VF:"));
    if (vf) out.push(vf === "VF:1" ? "mujarrad" : "mazid");
    if (vf === "VF:10") out.push("istafala");
  }
  if (pos === "P") {
    if (has("CONJ")) out.push("atf");
    if (has("P")) out.push("jarr");
    if (has("NEG") || has("PRO")) out.push("nafy");
    if (has("INTG")) out.push("istifham");
    if (has("VOC")) out.push("nida");
    if (has("COND")) out.push("shart");
    if (has("FUT")) out.push("future");
    if (has("EMPH")) out.push("tawkid_p");
  }
  for (const t of tags) {
    const m = PERSON.exec(t);
    if (!m || (!m[2] && !m[3]) || t === "P") continue;
    if (m[2] === "M") out.push("masc");
    if (m[2] === "F") out.push("fem");
    if (m[3] === "S") out.push("sing");
    if (m[3] === "D") out.push("dual");
    if (m[3] === "P") out.push("pl");
  }
  return [...new Set(out)];
}

const isAffix = (s: CorpusSeg) => /\b(PREF|SUFF)\b/.test(s[2]);

/** The stem segment: the one that is neither a prefix nor a suffix (the first, if the corpus has several). */
export function stemOf(segs: CorpusSeg[]): CorpusSeg | null {
  return segs.find((s) => !isAffix(s)) ?? null;
}

/** The coverage unit (decision D4) of a word, matching scripts/build-quran-units.mts. */
export function unitOf(segs: CorpusSeg[]): string | null {
  const stem = stemOf(segs);
  if (!stem) return null;
  const [, , tags, lemma, root] = stem;
  if (lemma) return `${root}|${lemma}`;
  const person = tags.includes("PRON") ? tags.split("|").find((t) => /^[123][MF]?[SDP]$/.test(t)) : undefined;
  return person ? `|PRON:${person}` : null;
}

/** Chips for the whole word: the stem's, plus maʿrifa when the corpus marks an al- prefix. */
export function wordChips(segs: CorpusSeg[]): string[] {
  const stem = stemOf(segs);
  const out = stem ? segChips(stem) : [];
  if (segs.some((s) => s[2].split("|").includes("DET"))) out.push("marifa");
  return [...new Set(out)];
}

const AFFIX_GLOSS: Record<string, string> = {
  CONJ: "and", REM: "so, then", RSLT: "so", P: "by, with, for", DET: "the", FUT: "will", EMPH: "surely", VOC: "O", INTG: "is it?", SUB: "that",
};

/** Segments for display: corpus forms, chips per segment, a short gloss for prefixes. */
export function displaySegments(segs: CorpusSeg[], stemGloss: string): Segment[] {
  return segs.map((s) => {
    const tags = s[2].split("|");
    const stem = !isAffix(s);
    const g = stem ? stemGloss : tags.includes("PRON") ? pronounGloss(tags) : AFFIX_GLOSS[tags.find((t) => AFFIX_GLOSS[t]) ?? ""] ?? "";
    return { t: s[0], ...(g ? { gloss: g } : {}), chips: segChips(s) };
  });
}

function pronounGloss(tags: string[]): string {
  const p = tags.find((t) => /^[123][MF]?[SDP]$/.test(t)) ?? "";
  const map: Record<string, string> = {
    "1S": "me, my", "1P": "us, our", "2MS": "you, your", "2FS": "you, your", "2MP": "you (pl.)", "2FP": "you (f. pl.)", "2D": "you two",
    "3MS": "him, his, it", "3FS": "her, it", "3MP": "they, them", "3FP": "they, them (f.)", "3D": "they two",
  };
  return map[p] ?? "pronoun";
}
