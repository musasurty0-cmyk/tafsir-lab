/**
 * The Arabic course's content contracts.
 *
 * Content is authored in the private content repo (see
 * docs/arabic/implementation-status.md, D2) as `Authored*` objects, then
 * built by lib/arabic-course/build.ts into the `Built*` shapes stored in
 * ArContent and served to the app. Everything the app renders comes from the
 * built shapes; nothing here is raw HTML.
 */

export type PublishStatus = "draft" | "published" | "retired";
/** Honest review state: nothing here has had expert sign-off unless it says so. */
export type ReviewStatus = "unreviewed" | "self-checked" | "expert-reviewed";

export type LevelId = "L1" | "L2" | "L3" | "L4" | "L5" | "L6";

/**
 * Rich text, safe by construction. A string in which:
 *   [هٰذَا]          is an inline Arabic chip (the word as written)
 *   [هٰذَا|this]     is an inline chip with a gloss shown on hover
 *   **text**         is bold
 *   *text*           is italic
 * Nothing else is interpreted; it is rendered as text nodes, never HTML.
 */
export type Rich = string;

// ── Chips ──────────────────────────────────────────────────────────────────

export type ChipCategory =
  | "type" | "tense" | "number" | "gender" | "nounKind" | "particleKind" | "case" | "role" | "construction" | "morph";

export interface ChipDef {
  id: string;
  label: string;        // as shown on the pill: "noun", "ishārah", "Mubtadaʾ"
  ar: string;           // Arabic term
  en: string;           // one-line English explanation
  category: ChipCategory;
  /** roadmap rule number (1–110) whose first stage unlocks the chip; 0 = from the first lesson */
  rule: number;
  /** which stage of that rule unlocks it (1-based); default 1 */
  stage?: number;
}

// ── Words ──────────────────────────────────────────────────────────────────

export type Pos = "noun" | "verb" | "particle";
export type FormKind =
  | "sing" | "pl" | "pl2" | "dual" | "fem" | "fem_pl" | "masc_pl"
  | "past" | "present" | "imperative" | "masdar" | "variant";

export interface Form { ar: string; kind: FormKind; tr?: string; gloss?: string }

export interface AuthoredLexeme {
  id: string;                 // stable: "kitab", "kataba"; never reused for another word
  lemma: string;              // fully vowelled dictionary form
  gloss: string;              // main English meaning
  senses?: string[];          // other meanings ("ALSO MEANS")
  pos: Pos;
  /** lexeme-level chips: gender, number, noun kind, verb tense, particle kind ("masc", "sing", "isharah", "past") */
  chips?: string[];
  forms?: Form[];             // plural, feminine, verb forms... only those attested
  root?: string | null;       // root letters without spaces ("كتب"); null = no root (particles, some names)
  pattern?: string;           // only if verified, e.g. "فَاعِل"
  /** Qur'an corpus unit key "<root>|<lemma>" (D4); null = checked, not in the Qur'an; undefined = not mapped */
  quran?: string | null;
  topic?: number;             // 1–13 roadmap vocabulary topic
  source?: { kind: "roadmap"; page: number; col: number; row: number } | { kind: "tafsirlab" };
  tr?: string;                // transliteration override when the generated one is wrong
}

export interface BuiltLexeme extends Required<Pick<AuthoredLexeme, "id" | "lemma" | "gloss" | "pos">> {
  senses: string[];
  chips: string[];
  forms: Form[];
  root: string | null;
  pattern: string | null;
  quran: string | null | undefined;
  topic: number | null;
  tr: string;
  source: AuthoredLexeme["source"] | null;
  /** lessons that introduce it, in course order */
  lessons: string[];
}

// ── Tokens (one word occurrence in a passage) ──────────────────────────────

export interface Segment {
  t: string;           // the segment as written
  lex?: string;        // lexeme id
  gloss?: string;
  chips: string[];
}

export interface Token {
  /** stable within its sentence */
  i: number;
  /** exact surface text */
  t: string;
  /** whitespace after it */
  sp: string;
  /** punctuation: never opens the inspector */
  p?: true;
  lex?: string;        // lexeme of the stem
  gloss?: string;      // contextual meaning in this sentence
  tr?: string;
  /** occurrence chips: lexeme chips + case/role authored for this occurrence */
  chips?: string[];
  /** a compound word (prefix + stem + suffix) */
  seg?: Segment[];
  /** curated = authored or checked; auto = matched by the builder from the lexicon */
  prov?: "curated" | "auto";
}

export interface Sentence {
  id: string;
  ar: string;          // exact text; tokens reassemble to it
  en: string;
  tokens: Token[];
  speaker?: string;    // dialogue line label
  audio?: string | null;
}

// ── Lessons ────────────────────────────────────────────────────────────────

export interface TreeNode {
  ar?: string;
  en: string;
  tr?: string;
  /** the branch this lesson is about */
  active?: boolean;
  /** a muted "other ..." placeholder branch */
  muted?: boolean;
  children?: TreeNode[];
}

export type ConceptPart =
  | { kind: "text"; text: Rich }
  | { kind: "bullets"; items: Rich[] }
  | { kind: "examples"; items: { ar: string; en: string; target?: string[] }[] }
  | { kind: "table"; head: string[]; rows: Rich[][] }
  | { kind: "tip"; text: Rich }
  /** the reference's "COMMON MISTAKES" card: a wrong idea (✕) and its correction (✓), with an optional note */
  | { kind: "mistakes"; items: { wrong: Rich; right: Rich }[]; note?: Rich };

export interface Concept {
  id: string;
  title: Rich;
  tree?: TreeNode;
  parts: ConceptPart[];
}

export type Question =
  | { id: string; type: "choice"; prompt: Rich; options: Rich[]; answer: number; explain: Rich; weight?: number }
  | { id: string; type: "blanks"; prompt?: Rich; en: string; /** sentence with ___ for each blank */ text: string;
      blanks: string[][]; /** accepted answers per blank */ chips: string[]; explain: Rich; weight?: number }
  | { id: string; type: "build"; prompt?: Rich; en: string; words: string[]; extra?: string[];
      accept?: string[][]; explain: Rich; weight?: number }
  | { id: string; type: "match"; prompt?: Rich; pairs: [string, string][]; explain?: Rich; weight?: number }
  | { id: string; type: "type"; prompt?: Rich; en: string; accept: string[]; marks?: boolean; explain: Rich; weight?: number }
  | { id: string; type: "tokens"; prompt: Rich; sentence: string; answer: number[]; explain: Rich; weight?: number };

export interface AuthoredLesson {
  id: string;                         // "l2.c01.01"
  titleEn: string;
  titleAr: string;
  objective: Rich;
  minutes: number;
  /** rule stages this lesson teaches: "r1@1" = rule 1, stage 1 */
  stages?: string[];
  /** lexeme ids newly introduced, in card order */
  words: string[];
  concepts: Concept[];
  /** the reading: dialogue or passage lines, authored with token markup (see build.ts) */
  /** kind: "conversation" lays the lines out as chat bubbles by speaker, "description" as a titled
   *  passage, as the reference's readings; titleAr heads either (e.g. أَنْتَ وَأَنْتِ) */
  reading: { title?: string; kind?: "conversation" | "description"; titleAr?: string; lines: AuthoredLine[] };
  quiz: Question[];
  review?: ReviewStatus;
}

/** "هٰذَا{mubtada} قَلَمٌ{khabar}." | English; optional speaker */
export type AuthoredLine = { ar: string; en: string; speaker?: string; gloss?: Record<number, string> };

export interface BuiltLesson extends Omit<AuthoredLesson, "reading" | "review"> {
  chapterId: string;
  levelId: LevelId;
  order: number;            // within chapter, 1-based
  globalOrder: number;      // across the course
  reading: { title?: string; kind?: "conversation" | "description"; titleAr?: string; sentences: Sentence[] };
  review: ReviewStatus;
  version: number;
}

// ── Rules ──────────────────────────────────────────────────────────────────

export interface AuthoredRule {
  n: number;                          // roadmap number 1–110
  titleEn: string;
  titleAr: string;
  tr?: string;
  short: string;                      // one-line explanation for lists
  explain: ConceptPart[];
  diagram?: TreeNode;
  examples: { ar: string; en: string; target?: string[] }[];
  terms: { ar: string; en: string }[];
  mistakes?: Rich[];
  /** chips this rule unlocks, by stage (1-based index into stages) */
  chips: { id: string; stage?: number }[];
  /** stage labels; each is taught by the lesson that lists "r<n>@<k>" */
  stages: string[];
  exercises: Question[];
  review?: ReviewStatus;
}

export interface BuiltRule extends Omit<AuthoredRule, "stages" | "review"> {
  id: string;                         // "r34"
  levelId: LevelId;
  chapterId: string | null;           // first teaching chapter
  stages: { k: number; label: string; lessonId: string | null }[];
  review: ReviewStatus;
}

// ── Course structure ───────────────────────────────────────────────────────

export interface Level { id: LevelId; order: number; titleEn: string; titleAr: string; cefr: string | null; description: string }

export interface AuthoredChapter {
  id: string;                         // "l2.c01"
  levelId: LevelId;
  titleEn: string;
  titleAr: string;
  icon: string;                       // icon key drawn by the app (no emoji)
  topic?: number;                     // roadmap vocabulary topic 1–13
  lessons: AuthoredLesson[];
}

// ── Books ──────────────────────────────────────────────────────────────────

export type BookAvailability = "complete" | "partial" | "unavailable";

export interface AuthoredBook {
  id: string;
  levelId: LevelId;
  titleEn: string;
  titleAr: string;
  author: string;                     // or source line
  description: string;
  cover: "green" | "purple" | "navy" | "brown" | "ochre" | "plum" | "teal";
  availability: BookAvailability;
  /** why a catalogue title has no text, or what a partial one covers */
  note?: string;
  sourceIds: string[];
  chapters: { id: string; titleEn: string; titleAr: string; intro?: boolean; ref?: string; lines: AuthoredLine[]; note?: string }[];
}

export interface BuiltBookChapter {
  id: string; bookId: string; n: number; intro: boolean;
  titleEn: string; titleAr: string; ref: string | null; note: string | null;
  sentences: Sentence[];
}

export interface Source { id: string; title: string; detail: string; licence: string; url?: string }

// ── The catalog row: everything list screens need, without lesson bodies ───

export interface Catalog {
  version: number;
  builtAt: string;
  levels: Level[];
  chapters: { id: string; levelId: LevelId; order: number; titleEn: string; titleAr: string; icon: string; topic: number | null; lessons: string[] }[];
  lessons: { id: string; chapterId: string; levelId: LevelId; order: number; globalOrder: number; titleEn: string; titleAr: string; words: string[]; minutes: number; stages: string[] }[];
  rules: { id: string; n: number; levelId: LevelId; chapterId: string | null; titleEn: string; titleAr: string; tr: string | null; short: string; stages: { k: number; label: string; lessonId: string | null }[]; chips: { id: string; stage?: number }[]; exercises: number }[];
  books: { id: string; levelId: LevelId; titleEn: string; titleAr: string; author: string; description: string; cover: AuthoredBook["cover"]; availability: BookAvailability; note: string | null; chapters: { id: string; titleEn: string; titleAr: string; intro: boolean }[] }[];
  sources: Source[];
}
