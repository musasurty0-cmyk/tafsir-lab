/**
 * The grammar chip taxonomy. A chip appears on a word once the rule (stage)
 * that teaches it is done, so the labels grow with the learner. One gate,
 * `visibleChips`, decides this everywhere: lesson reader, books, Qur'an,
 * flashcards.
 *
 * Rule numbers are the roadmap's 1–110 tracking IDs (0 = shown from the very
 * first lesson, which teaches noun/verb/particle).
 */
import type { ChipCategory, ChipDef } from "./types";

const c = (id: string, label: string, ar: string, en: string, category: ChipCategory, rule: number, stage?: number): ChipDef =>
  ({ id, label, ar, en, category, rule, ...(stage ? { stage } : {}) });

export const CHIPS: ChipDef[] = [
  // word type
  c("noun", "noun", "اِسْم", "A name of a person, place, thing or idea", "type", 0),
  c("verb", "verb", "فِعْل", "An action tied to a time", "type", 0),
  c("particle", "particle", "حَرْف", "A small word that links others; no meaning alone", "type", 0),
  // tense
  c("past", "past", "مَاضٍ", "A completed action: he did", "tense", 16),
  c("present", "present", "مُضَارِع", "An action now or ongoing: he does", "tense", 17),
  c("command", "command", "أَمْر", "An order: do!", "tense", 18),
  c("future", "future", "مُسْتَقْبَل", "سَ / سَوْفَ before the present: he will do", "tense", 19),
  // number
  c("sing", "sing.", "مُفْرَد", "One", "number", 6),
  c("dual", "dual", "مُثَنًّى", "Exactly two", "number", 8),
  c("pl", "pl.", "جَمْع", "Three or more", "number", 6),
  c("sound", "sound", "سَالِم", "A plural made by adding an ending; the word itself is unchanged", "number", 9),
  c("broken", "broken", "تَكْسِير", "A plural made by changing the word's inner shape", "number", 11),
  // gender
  c("masc", "masc.", "مُذَكَّر", "Masculine", "gender", 2),
  c("fem", "fem.", "مُؤَنَّث", "Feminine", "gender", 2),
  // kinds of noun
  c("isharah", "ishārah", "اِسْمُ إِشَارَة", "A pointing noun: this, that, these", "nounKind", 1),
  c("marifa", "maʿrifa", "مَعْرِفَة", "Definite: a specific, known thing", "nounKind", 3),
  c("nakira", "nakira", "نَكِرَة", "Indefinite: any one of its kind", "nounKind", 3),
  c("proper", "proper noun", "عَلَم", "A name of a person or place", "nounKind", 3, 2),
  c("damir", "ḍamīr", "ضَمِير", "A pronoun: I, you, he", "nounKind", 4),
  c("attached", "attached", "مُتَّصِل", "A pronoun joined to the end of a word", "nounKind", 5),
  c("mawsul", "mawṣūl", "اِسْم مَوْصُول", "A relative noun: who, which", "nounKind", 45),
  c("masdar", "maṣdar", "مَصْدَر", "The verbal noun: the action as a thing", "nounKind", 73),
  c("ism_fail", "ism fāʿil", "اِسْمُ فَاعِل", "The doer: writer, one who writes", "nounKind", 80),
  c("ism_maful", "ism mafʿūl", "اِسْمُ مَفْعُول", "The thing the action is done to: written", "nounKind", 81),
  c("ism_makan", "ism makān", "اِسْمُ مَكَان", "The place of the action", "nounKind", 79),
  c("ism_zaman", "ism zamān", "اِسْمُ زَمَان", "The time of the action", "nounKind", 79),
  c("ism_ala", "ism āla", "اِسْمُ آلَة", "The tool of the action", "nounKind", 78),
  c("sifa_mushabbaha", "ṣifa mushabbaha", "صِفَة مُشَبَّهَة", "A lasting quality: big, beautiful", "nounKind", 83),
  c("nisba", "nisba", "نِسْبَة", "Belonging to: Egyptian, Islamic", "nounKind", 71),
  c("elative", "elative", "اِسْمُ تَفْضِيل", "More, the most: bigger, biggest", "nounKind", 72),
  c("mubalagha", "mubālagha", "صِيغَةُ مُبَالَغَة", "Intensity: does it very much or very often", "nounKind", 84),
  c("ism_marra", "ism marra", "اِسْمُ مَرَّة", "A single time of the action", "nounKind", 85),
  c("ism_jins", "ism jins", "اِسْمُ جِنْس", "A collective noun: trees, fruit", "nounKind", 97),
  c("jamid", "jāmid", "جَامِد", "A noun not formed from a verb", "nounKind", 82),
  c("mustatir", "mustatir", "مُسْتَتِر", "A pronoun understood inside the verb, not written", "nounKind", 67, 2),
  // kinds of particle
  c("jarr", "jarr", "حَرْفُ جَرّ", "A preposition: puts the next noun in majrūr", "particleKind", 28),
  c("atf", "ʿaṭf", "حَرْفُ عَطْف", "A conjunction: and, then, or", "particleKind", 25),
  c("nafy", "nafy", "حَرْفُ نَفْي", "Negation: not", "particleKind", 26),
  c("istifham", "istifhām", "اِسْتِفْهَام", "A question word", "particleKind", 24),
  c("nida", "nidāʾ", "حَرْفُ نِدَاء", "Calling someone: O …", "particleKind", 27),
  c("nasb", "naṣb", "حَرْفُ نَصْب", "Puts a present verb in manṣūb", "particleKind", 47),
  c("jazm", "jazm", "حَرْفُ جَزْم", "Puts a present verb in majzūm", "particleKind", 58),
  c("shart", "sharṭ", "أَدَاةُ شَرْط", "A condition word: if", "particleKind", 61),
  c("tawkid_p", "taʾkīd", "حَرْفُ تَوْكِيد", "Emphasis: indeed, certainly", "particleKind", 63),
  // case / state
  c("marfu", "marfūʿ", "مَرْفُوع", "The raised state, usually shown by a ḍamma", "case", 37, 1),
  c("mansub", "manṣūb", "مَنْصُوب", "The state shown usually by a fatḥa", "case", 37, 3),
  c("majrur", "majrūr", "مَجْرُور", "The state shown usually by a kasra", "case", 37, 2),
  c("majzum", "majzūm", "مَجْزُوم", "The state of a present verb shown usually by a sukūn", "case", 59),
  c("mabni", "mabnī", "مَبْنِيّ", "Fixed: its ending never changes", "case", 36),
  c("sign_waw", "sign: wāw", "عَلَامَة: الْوَاو", "Marked by a wāw instead of a ḍamma: a sound plural or one of the five nouns in rafʿ", "case", 40, 2),
  c("sign_ya", "sign: yāʾ", "عَلَامَة: الْيَاء", "Marked by a yāʾ instead of a fatḥa or kasra: a dual or sound plural in naṣb and jarr", "case", 40, 1),
  c("sign_alif", "sign: alif", "عَلَامَة: الْأَلِف", "Marked by an alif: a dual in rafʿ, or one of the five nouns in naṣb", "case", 40, 1),
  // roles
  c("mubtada", "Mubtadaʾ", "مُبْتَدَأ", "What the sentence is about", "role", 12),
  c("khabar", "Khabar", "خَبَر", "What is said about the mubtadaʾ", "role", 12),
  c("fail", "Fāʿil", "فَاعِل", "The doer of the verb", "role", 20),
  c("maful_bihi", "Mafʿūl Bihi", "مَفْعُولٌ بِهِ", "The object: what the action is done to", "role", 33),
  c("mudaf", "Muḍāf", "مُضَاف", "The first noun of an iḍāfa: the thing owned", "role", 29),
  c("mudaf_ilayhi", "Muḍāf Ilayhi", "مُضَافٌ إِلَيْهِ", "The second noun of an iḍāfa: the owner", "role", 29),
  c("nat", "Naʿt", "نَعْت", "An adjective describing the noun before it", "role", 14),
  c("ism_majrur", "Ism Majrūr", "اِسْمٌ مَجْرُور", "The noun after a particle of jarr", "role", 28),
  c("matuf", "Maʿṭūf", "مَعْطُوف", "A word joined by a conjunction, following its case", "role", 32),
  c("zarf", "Ẓarf", "ظَرْف", "An adverb of time or place", "role", 31),
  c("ism_la", "Ism Lā", "اِسْمُ لَا", "The noun after lā of absolute negation", "role", 35),
  c("badal", "Badal", "بَدَل", "A word that renames the one before it", "role", 41),
  c("mubtada_muakhkhar", "Mubtadaʾ Muʾakhkhar", "مُبْتَدَأٌ مُؤَخَّر", "A mubtadaʾ placed after its khabar", "role", 44),
  c("khabar_muqaddam", "Khabar Muqaddam", "خَبَرٌ مُقَدَّم", "A khabar brought before its mubtadaʾ", "role", 44),
  c("ism_kana", "Ism Kāna", "اِسْمُ كَانَ", "The subject of kāna: marfūʿ", "role", 48),
  c("khabar_kana", "Khabar Kāna", "خَبَرُ كَانَ", "The predicate of kāna: manṣūb", "role", 48),
  c("naib_fail", "Nāʾib al-Fāʿil", "نَائِبُ الْفَاعِل", "The deputy doer of a passive verb", "role", 54),
  c("tawkid", "Tawkīd", "تَوْكِيد", "A word that emphasises the one before it", "role", 56),
  c("mustathna", "Mustathnā", "مُسْتَثْنًى", "What is excepted after illā", "role", 57),
  c("ism_inna", "Ism Inna", "اِسْمُ إِنَّ", "The subject of inna: manṣūb", "role", 62),
  c("khabar_inna", "Khabar Inna", "خَبَرُ إِنَّ", "The predicate of inna: marfūʿ", "role", 62),
  c("tamyiz", "Tamyīz", "تَمْيِيز", "A noun that specifies: twenty *books*", "role", 65),
  c("hal", "Ḥāl", "حَال", "How someone was when the action happened", "role", 66),
  c("munada", "Munādā", "مُنَادًى", "The one being called", "role", 27),
  c("maful_mutlaq", "Mafʿūl Muṭlaq", "مَفْعُولٌ مُطْلَق", "The verb's own maṣdar, for emphasis or kind", "role", 86),
  c("maful_liajlih", "Mafʿūl li-Ajlih", "مَفْعُولٌ لِأَجْلِهِ", "The reason for the action", "role", 100),
  c("maful_maah", "Mafʿūl Maʿah", "مَفْعُولٌ مَعَهُ", "What accompanies the action", "role", 101),
  // constructions
  c("jumla_ismiyya", "jumla ismiyya", "جُمْلَة اِسْمِيَّة", "A sentence that starts with a noun", "construction", 12),
  c("jumla_filiyya", "jumla fiʿliyya", "جُمْلَة فِعْلِيَّة", "A sentence that starts with a verb", "construction", 20),
  c("idafa", "iḍāfa", "إِضَافَة", "Two nouns joined: the X of Y", "construction", 29),
  c("passive", "passive", "مَبْنِيٌّ لِلْمَجْهُول", "The doer is not mentioned", "construction", 53),
  c("taajjub", "taʿajjub", "تَعَجُّب", "Wonder: how great …!", "construction", 52),
  // morphology
  c("mujarrad", "mujarrad", "مُجَرَّد", "A verb made only of its root letters", "morph", 76),
  c("mazid", "mazīd", "مَزِيد", "A verb with extra letters: a derived form", "morph", 87),
  c("istafala", "istafʿala", "اِسْتَفْعَلَ", "Form X: seeking or asking for it", "morph", 87),
  c("rubai", "rubāʿī", "رُبَاعِيّ", "A four-letter root", "morph", 89),
  c("sahih", "ṣaḥīḥ", "صَحِيح", "A root with no weak letter", "morph", 90),
  c("mahmuz", "mahmūz", "مَهْمُوز", "A root with a hamza", "morph", 91),
  c("idgham", "idghām", "إِدْغَام", "A doubled root letter merged with shadda", "morph", 92),
  c("ajwaf", "ajwaf", "أَجْوَف", "Hollow: a weak middle letter", "morph", 93),
  c("naqis", "nāqiṣ", "نَاقِص", "Defective: a weak last letter", "morph", 94),
  c("mithal", "mithāl", "مِثَال", "A weak first letter", "morph", 95),
  c("lafif", "lafīf", "لَفِيف", "Two weak root letters", "morph", 95),
];

export const CHIP = new Map(CHIPS.map((x) => [x.id, x]));

export const CATEGORY_ORDER: ChipCategory[] = [
  "type", "tense", "nounKind", "particleKind", "number", "gender", "case", "role", "construction", "morph",
];

export const CATEGORY_LABEL: Record<ChipCategory, string> = {
  type: "Word type", tense: "Tense", number: "Number", gender: "Gender", nounKind: "Kind of noun",
  particleKind: "Kind of particle", case: "Case", role: "Role", construction: "Sentence", morph: "Morphology",
};

/** The palette key a chip is drawn with (CSS: .ar-chip[data-tone=…]). */
export function chipTone(def: ChipDef): string {
  if (def.category === "type") return def.id;                       // noun ochre, verb violet, particle teal
  if (def.category === "number") return def.id === "dual" ? "ochre" : def.id === "pl" || def.id === "sound" ? "mint" : "neutral";
  if (def.category === "gender") return def.id === "fem" ? "pink" : "blue";
  if (def.category === "tense") return "lavender";
  if (def.category === "nounKind" || def.category === "morph") return "indigo";
  if (def.category === "particleKind") return "teal";
  if (def.category === "case") return "lilac";
  return "rose"; // role, construction
}
