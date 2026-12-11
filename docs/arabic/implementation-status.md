# TafsirLab Arabic: implementation status

The authoritative brief is the owner's master prompt. It is kept privately at `~/Downloads/TafsirLab_Arabic_Claude_Code_Master_Prompt.md`; `reference-audit.md` maps its screens and PDF. **This file is the resumable log. Read it first after any context reset, then continue at "Next steps".**

## Where things are

| What | Where |
|---|---|
| Reference screenshots (41, renamed 01–41 in brief order, half size) | `~/arabic-data/references/shots/NN.jpg` (private) |
| Roadmap PDF pages rendered at 110 dpi | `~/arabic-data/references/pdf/pNN.png` (private) |
| **Course content source** (levels, chapters, lessons, rules, lexicon, readings, books) | `~/arabic-data/content/` (private local git; owner rule: never commit course content to the public repo) |
| Vocabulary manifest transcribed from PDF pp15–20 | `~/arabic-data/vocab/manifest.tsv` (private) |
| Content types, validator, builder | `lib/arabic-course/` (public: code only) |
| Content build + DB load | `npx tsx --env-file=.env scripts/arabic-course.mts <contentDir> [--dry]` |
| Coverage report | `npx tsx scripts/arabic-course.mts <contentDir> --report` → writes `docs/arabic/content-coverage.md` |
| User data tables | `prisma/sql/038_arabic_course.sql` (+ Prisma models `Ar*`) |
| Pages | `app/arabic/**` |
| Components | `components/arabic-course/**`, styles `components/arabic-course/arabic.css` |
| Services | `lib/services/arabic-course/*.ts` |
| Qur'an segment data (GPL corpus) | `public/data/qseg/<sūrah>.json` built by `scripts/build-quran-segments.mts` |

## Architecture decisions (D-numbers are referenced in code comments)
- **D1. Placement.**
  - The new module is the top-level route `/arabic`, an app-level page like /analytics.
  - The existing Arabic **workspace** kind (Madrasah flashcards: `components/workspace/arabic`, `lib/arabic`, tables `Arabic*`) is untouched, and so is Qur'an study.
- **D2. Content storage.**
  - Course content is original or private, so it is authored in typed TS modules in the private repo.
  - `scripts/arabic-course.mts` validates it and loads it into the table `ArContent(kind,id)`. It is versioned, and the loader is idempotent and never touches user rows.
  - Server reads go through `lib/services/arabic-course/content.ts`, with a per-version in-memory cache. Each request reads only the rows it needs, because of the Supabase egress limit.
- **D3. Qur'an data.**
  - The data is the corpus already in `public/data` (morph per word, roots), plus a new per-segment file for compound tokens.
  - The Qur'anic text is canonical `text_qpc_hafs` (lib/quran-text), and Mushaf pages use QCFMushafPage.
- **D4. Coverage unit.**
  - The unit is the corpus lemma of each word's stem (root + lemma + POS class), counted over every word in `morph/*.json`.
  - Attached prefixes and suffix pronouns are not separate units. Nothing is excluded except ayah markers, which are not words.
  - The counts are built by `scripts/build-quran-units.mts` into `lib/arabic-course/quran-units.json`. Course lexemes map to units through `quran` keys checked at build time.
- **D5. FSRS.**
  - Uses `ts-fsrs@5.4.2`, already a dependency (pinned in the lockfile), with retention 0.90, fuzz off and the default steps.
  - There is one card per learning item. Reverse direction is practice only.
- **D6. Status policy.**
  - new: no scheduled rating yet.
  - needs_practice: Relearning, or the last scheduled rating was Again.
  - mastered: at least 2 Good/Hard scheduled reviews on different local dates, stability ≥ 21 days, and state Review.
  - learning: otherwise.
  - The learning score is `min(95, round(100·stability/21))`, 0 for new and 100 for mastered.
- **D7. Active time.**
  - Stored as one row per user per minute slot (`ArActive`, PK user+slot), written by an upsert that keeps the larger second count.
  - Two tabs or a retry can therefore never double count. Heartbeats are only sent while the page is visible and there was input in the last 2 minutes.
- **D8. Streak.** Distinct local dates of qualifying events in `ArActivity`: a lesson passed, a scheduled review, or reading marked complete.
- **D9. Levels.** Rules are split across levels as follows.

  | Level | Rules | Theme |
  |---|---|---|
  | L2 Student (A1) | 1–27 | The 13 vocabulary topics as chapters |
  | L3 Intermediate (A2) | 28–51 | Iʿrāb I |
  | L4 Advanced (B1) | 52–70 | Iʿrāb II |
  | L5 Fluent (B2) | 71–97 | Ṣarf |
  | L6 Native (C1) | 98–110 | The final rules |

  L1 is the script foundation, with no roadmap rules.
- **D10. Pass mark.** 70%. Questions weigh equally; matching and multi-blank questions give fractional credit.

## Phase log
- **Phase A** (audit and foundations): references read in full and the audit written. In progress: schema, libs, pipeline, shell.

## Next steps
1. Phase C screens DONE (d4ed9dd, not yet browser-tested): review + summary, bank (vocab/grammar), grammar level, rule detail + exercises, word detail. Next: write a browser test for them (like ar1.cjs). STILL DEAD LINKS from home/inspector: /arabic/progress, /progress/quran, /settings, /dictionary (+roots, words/*/quran), /quran, /books.
2. Phase D: progress + Qur'an words, settings, dictionary (search, root, word, in the Qur'an), Qur'an reader with inspector (per-segment corpus file), books (shelf, overview, reader).
3. Phase E content: L1 script lessons; topics 2–13 lexicon (transcribe pp15–20) and chapters 2–13; rules 5–110; books.
4. Phase F: visual QA vs 41 screens (docs/arabic/visual-qa.md), light theme, desktop, accessibility, build.
