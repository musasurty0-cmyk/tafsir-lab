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

- **D11. House style vs reference.** The brief, and the owner on 12 Dec ("all screens have to be identical"), ask for the reference's eyebrows and outlined rows. Inside the module the reference wins.
- **D12. Content hash per lesson.** It is 28 bits, so it fits INT4.
- **D13. Class prefix `ac-`.** The old Arabic workspace's global `ar-*` styles collided, so this module uses `ac-`.
- **D14. Qur'an reader.** It reuses `QCFMushafPage` (the real Mushaf) and scales the glyph lines, not the paper card, to the screen.
- **D15. Book texts are annotated leniently.** A word the lexicon lacks stays plain text and the inspector offers a dictionary lookup, with no guessed analysis.

## Phase log
- **Phase A (done):**
  - Audit, tables (sql 038), pure libs with tests.
  - Libs: arabic, fsrs, gate/chips, grade, stats, build, progress, corpus, dict-search.
  - Content pipeline, private content repo, course loaded (v3).
- **Phase B (done):** home, onboarding, chapters, lesson player, results.
- **Phase C (done):** review and summary, vocabulary and grammar banks, grammar level, rule detail and exercises, word detail.
- **Phase D (done):**
  - Progress, Qur'anic words, settings and export.
  - Dictionary: search, root family, In the Qur'an.
  - Qur'an reader with corpus segments.
  - Bookshelf, book and chapter reader.
  - Data built: `public/data/qseg`, `lib/arabic-course/quran-units.json`, `quran-occ.json`.
- **Phase F (partial):** `docs/arabic/visual-qa.md` covers all 41 states at 390px dark, with `ar1` 14/14 and `ar2` all passing.
- **Phase F, fidelity pass (12 Dec, evening):** the owner asked for no loading screen on taps, a properly sized liquid-glass dock that switches like Instagram's, and screens matched to the references exactly.
  - **Dock:** measured from screens 14 and 29 at 393pt (the references are 471px wide, so 1.2px per point). Bar 281×62, pill 75×52 inset 5, slots 66.5 from a 7.5 edge, gap 10, search 62. On the dictionary it folds to a 47 home circle plus a 278×47 field, 28 from each side.
  - **Switching:** the pill moves on tap, before the page arrives, with a stretch as it travels. Tabs are fully prefetched. The nav splash is off inside /arabic (`NavSplashCleaner`).
  - **Two bugs that had been distorting every screen:**
    1. `globals.css` squircles every corner, which turns a 999px pill into a rounded rectangle. `.ac-app *` is now `corner-shape: round`.
    2. `.ac-app button {background:none;border:0}` outranked every single-class button style (quiz options, circles, button `.ac-btn`). It is now `:where()`, so its specificity is zero.
  - **Calibration:** values come from ink heights and sampled pixels, not guesses.
    - Fonts: SF Pro first in the stack.
    - Type sizes: h1 28, sub 13, labels 10.5, tile values 22, buttons 17 at 50 high.
    - Surfaces: page #0d0d0f, rows and tiles #111113, hairlines about #212124, flashcards #0b0b0d.
    - Bank segmented control: #48474d with a #7f7f87 pill.
- **Deviations kept on purpose:**
  - Our own lesson counts, words and copy.
  - Books with no permitted source are shown as "Not available yet".
  - Arabic stays in the King Fahd face.

## Next steps
1. **Phase E content**, the biggest remaining piece:
   - L1 script lessons, so onboarding's "Start with the alphabet" opens.
   - ~~Vocabulary transcription~~ **DONE (12 Dec):** all 13 topics in `content/lexicon/t01-02…t13.ts`, 1,210 forms in 621 entries. Every topic count matches the appendix, verified by script. There are 329 distinct roots against the PDF's claimed 340, because names, loanwords and particles get no root rather than a guessed one. 277 entries map to the Qurʾān automatically (vowels and part of speech must agree), 31 by hand, and 11 are checked as absent.
   - **Level 2 COMPLETE (13 Dec):** 13 chapters, 100 lessons, all 27 L2 rules (44 of 44 stages taught), 520 quiz questions, 666 words. Ch 9 Shopping (rule 19 the future, r26@3 لَيْسَ), Ch 10 Weather, Ch 11 Ibrāhīm, Ch 12–13 Yūsuf.
     - Story readings retell the Qurʾān only. Each reading's title cites its āyāt; Hājar/Zamzam cites Ṣaḥīḥ al-Bukhārī 3364–3365. Details the Qurʾān leaves out are marked as tafsīr (Binyāmīn's name, the ram of 37:107 per Ibn ʿAbbās) or taught in everyday sentences instead (axe, mouse, selling).
     - Adding كُلّ exposed that ch 6 and 8 had resolved كُلّ to the command "eat!" (كُلْ from أَكَلَ); now forced to =kull. Watch for this whenever a new entry is added: rerun the dry build, since ambiguity errors surface old mislabels.
   - **Level 3 (iʿrāb I, rules 28–51) COMPLETE (13 Dec):** 8 chapters, 48 lessons, all 24 rules (92 of 92 stages taught across L2 and L3). Course v20: 148 lessons, 51 rules, 852 quiz questions, 811 words. The owner asked (13 Dec) for Level 1 to be done **last**, after L3–L6.
     - Teaching order (prerequisites, not roadmap numbering):

       | Ch | Theme | Rules |
       |---|---|---|
       | 1 | Words and their endings | 39, 42, 43, 36, 37 (3 stages), 38, plus r28@1, r33@1 |
       | 2 | Jarr and the iḍāfa | r28@2, 29, 49 |
       | 3 | The verbal sentence | 34, r33@2, 44 |
       | 4 | Followers | 32, 41 |
       | 5 | Other signs | 40, 51 |
       | 6 | Time, place and number | 31, 30 |
       | 7 | Relative clauses | 45, 46 |
       | 8 | Kāna, naṣb of verbs, lā | 48, 47, 35, 50 |

     - **Ch 7 DONE (13 Dec):** 5 lessons. Rules 45 (3 stages) and 46 (2); 2:2–3. الَّذِي carries the `mawsul` chip. An occurrence can drop a lexeme chip with `{-id}`, e.g. relative مَنْ/مَا `{mawsul,-istifham}`.
     - **Ch 8 DONE (13 Dec):** 6 lessons. Rules 48 (2 stages), 47 (2), 35 and 50; 2:2 and 47:19; ends with a Level 3 checklist. Matcher: final ى written ي before a pronoun (عَلَيْهِ) for particles.
     - **Ch 6 DONE (13 Dec):** 6 lessons. Rules 31 (time, place) and 30 (4 stages: 1–2, 3–10, 11–99, 100/1000); 12:4 and 29:14. Matcher last resorts: a noun without its ة (ثَلَاثُ، عَشَرَ) and a regular feminine (وَاحِدَةٌ); a diff showed only new matches.
     - **Ch 5 DONE (13 Dec):** 6 lessons. Rules 40 (4 stages: dual, masc pl, fem pl, five nouns) and 51 (names, patterns). Sign chips staged (alif and yāʾ @1, wāw @2). Matcher: plural/dual endings after a prefix (وَالْمُسْلِمَيْنِ); two-letter dual stems (يَدَيْنِ); a two-letter variant (ذِي) never takes al-, so الَّذِي stays الَّذِي.
     - **Ch 4 DONE (13 Dec):** 5 lessons. Rules 32 (2 stages) and 41; rule 14 gained stage 3, *matching in case*; al-Fātiḥah 1:7. Matcher: a one-letter stem (بِهِ) only when nothing longer fits (وَلَبَنًا was being read as و+ل+ب+نا).
     - **Ch 3 DONE (13 Dec):** 6 lessons, rules 34 and 44 (2 stages each), r33@2; al-Fātiḥah 1:5–6. Matcher fixes: ـنِي (verbs and particles only), a pronoun on بِ/لِ (بِهِ، لَهُ), and لٰكِنَّ added (L2 had read it as a form of كَانَ). An L2 token diff showed only corrections.
     - **Ch 2 DONE (13 Dec):** 6 lessons, rules 29 (3 stages) and 49, r28@2. It ends by analysing al-Fātiḥah 1:1–4: the āyāt are text_qpc_hafs taken from the app's own /api/quran/page, with Saheeh International English. The builder now reads ـِينَ as a sound plural, not a dual.
     - **Ch 1 DONE (13 Dec):** 8 lessons. New words are in `content/lexicon/l3.ts`, mostly the iʿrāb terms, so learners can read the chips.
     - **Every lesson ends in analysis:** reason, state and sign (the roadmap's months 6–7 habit).
     - **Case chips unlock by stage:** marfūʿ r37@1, majrūr @2, manṣūb @3.
     - **The builder tags majrūr nouns itself (`tagJarr`):** a noun directly after a bare particle of jarr, or with a bi/li/ka prefix, gets `majrur` and `ism_majrur`.
       - It never tags across punctuation, after عَلَيْهِ-type words, on fixed nouns, or against an authored state.
       - The particles فِي مِنْ إِلَى عَلَى عَنْ بِ لِ كَ carry the `jarr` chip.
       - All 238 tags were checked; the ones ending in a fatḥa are all diptotes.
     - **Dev aid:** `npx tsx scripts/arabic-course-tokens.mts ../arabic-data/content <lessonPrefix>` prints how every reading word resolved.
   - **Readability standard (owner asked 13 Dec: "by the end of each level should you be able to read all of the books in that level?").** Agreed target for each available book at the end of its level:
     - all its grammar is taught by then (or the book moves level);
     - about 80–85% of its word tokens are learnt in lessons;
     - every other word glosses on tap.
     - Measure it with `npx tsx scripts/arabic-book-coverage.mts ../arabic-data/content [--curve]`.
     - Baseline (13 Dec): Short Hadith (L2) 54%, Nawawī's Forty (L3) 58%. The gap is mostly the ḥadīth formulas (رَضِيَ اللَّهُ عَنْهُ، رَوَاهُ، بْنُ، حَسَنٌ…) and particles no lesson introduces (إِنَّ، أَنَّ، إِلَّا، إِذَا، لَوْ).
     - Teaching the top 100 items would take Short Hadith to 97%. Nawawī's tail is long (639 items; the top 200 only reach 84%).
     - 778 book words still have no lexicon entry.
     - **TODO after L4:** a reading lesson at the end of L2, a short final L3 chapter on reading ḥadīth, and glosses for all book words.
   - **Level 4 (iʿrāb II, rules 52–70) COMPLETE (14 Dec):** 8 chapters, 35 lessons, all 19 rules. Course v29+: 183 lessons, 70 rules (124 of 124 stages taught), 1,045 quiz questions, 891 words. Chapters:

     | Ch | Theme | Rules |
     |---|---|---|
     | 1 | Inna and emphasis | 62, 63, 56 |
     | 2 | The passive | 53, 54 |
     | 3 | Jazm | 59, 58, 60 |
     | 4 | Conditions | 61 |
     | 5 | Exception | 57 |
     | 6 | Ḥāl and tamyīz | 66, 65 |
     | 7 | Endings and definite nouns | 64, 55, 68, 67 |
     | 8 | Verbs | 69, 70, 52 |

     - **Ch 8 DONE (14 Dec):** 4 lessons. Rules 69 (past; command and nūn an-niswa), 70 and 52; 8:40, 17:8, 2:175; a Level 4 checklist. Fixed an old L2 mislabel: نِعَمِ (blessings) had been read as نَعَمْ (yes); added `nima_b` نِعْمَةٌ.
     - **Book coverage after L4** (`--at=L4`): Short Hadith 67%, Nawawī 62%. إِلَّا and كُلٌّ were used everywhere but listed in no lesson, so they now belong to L4 lessons. The remaining gap is the ḥadīth formulas: do the reading lessons next.
     - **Ch 7 DONE (14 Dec):** 5 lessons. Rules 64 (maqṣūr; manqūṣ and mamdūd), 55, 68 and 67 (places; hidden pronouns, so the `mustatir` chip is at r67@2); 20:18. Matcher: a doer ending (نَا، تُمْ، نَ) must follow a sukūn, so شَكَرَنَا and زَارَنَا are now verb + object pronoun.
     - **Ch 6 DONE (14 Dec):** 4 lessons. Rules 66 (one word, sentence) and 65 (number and measure, relation); 4:28, 28:21, 12:4, 19:4. Reuse `halun` (حَالٌ, from L2): a duplicate made every حَالُكَ ambiguous. Check with the content diff (stash the content repo, dump tokens, compare) whenever new lexemes are added.
     - **Ch 5 DONE (14 Dec):** 4 lessons. Rule 57 (3 stages); 2:34, 3:144. Negative مَا is kept out of readings (a separate lexeme would make every مَا in the course ambiguous); لَمْ… إِلَّا teaches the same restriction. A content diff (new lexemes on and off) showed no change to L2–L3.
     - **Ch 4 DONE (14 Dec):** 4 lessons. Rule 61 (3 stages: إِنْ + jazm, the answer with فَـ, إِذَا and لَوْ); 47:7, sūrat an-Naṣr, Nawawī ḥadīth 19. Watch for id clashes: `idha` and `jaa` were already إِيذَاءٌ and جَاعَ, so the new ones are `idha_c` and `jaa_v`.
     - **Ch 3 DONE (14 Dec):** 5 lessons. Rules 59 (2 stages), 58 (2) and 60; 9:40 and 112:3–4. Matcher: a word with tanwīn is never a verb (وَلَدٍ). LessonPlayer now skips the card stage when a lesson has no new words (needed for L1).
     - **Ch 2 DONE (13 Dec):** 4 lessons. Rules 53 (past, present) and 54; 2:183 and 4:28. A forced lexeme can drop chips that do not fit the form (`{present,-past}`).
     - **Ch 1 DONE (13 Dec):** 5 lessons; 2:153, 2:173, 49:10, and Nawawī ḥadīth 1. Matcher: لَـ with a fatḥa is the lām of emphasis (`la_t`), not لِـ, except before a bare pronoun (لَكُمْ).
   - **Reading chapters DONE (14 Dec):** `l2.c14` "Reading Ḥadīth" teaches the formulas (رَضِيَ اللَّهُ عَنْهُ، رَوَاهُ، بْنُ، ﷺ…). `l3.c09` "Reading the Forty" teaches the Forty's commonest words. Words are in `content/lexicon/reading.ts`.
     - Short Hadith at the end of L2 went 54% → 66%; Nawawī at the end of L3 went 58% → 70%.
     - Nawawī's remaining gap is mostly L4 grammar words, plus unvowelled hamza spellings (إنَّ، ابْنِ، شَيْئًا) and كُلُّ, which the lenient book matcher leaves ambiguous.
     - Matcher: hollow verbs drop their alif before a consonant ending (قُلْتُ، كُنَّا), and ى is written ا before a pronoun (رَوَاهُ).
     - `abu` (أَبُو) has no forms on purpose: أَبِي is "my father" unless a reading forces `=abu`.
   - **Next:** L5 (ṣarf, 71–97) and L6 (98–110), then L1. Also the owner's 14 Dec request: liquid-glass home buttons, to match the Marhaba reference video.
   - More books.
2. **Phase F:**
   - Light theme, desktop, 393px, keyboard and reduced motion.
   - `/arabic/roadmap` page.
   - `next build`.

## Chapter recaps and common mistakes (15 Dec 2026)

- **Recaps:** every chapter ends with a "Chapter Recap" (مُرَاجَعَةٌ): a conversation between Khalid, Fatimah and
  Yusuf built from that chapter's own reading lines (so every token already resolves), then a 5–7 question quiz.
  Chapter 1's is inline in `l2-c01.ts`; chapters 2–31 are in `content/chapters/recaps.ts`, appended by `withRecap`
  in the content index. Level 3–4 recap quizzes test the chapter's grammar with tap-the-word questions.
- **Common mistakes:** a concept part `{ kind: "mistakes", items: { wrong, right }[], note? }`, drawn as the
  reference's COMMON MISTAKES card. All 186 teaching lessons have one, in `content/chapters/mistakes.ts`, attached
  to each lesson's last concept by `withMistakes`.
- **Writing aids:** `scripts/arabic-chapter-brief.mts <content> <chapterId>` (lessons, words, reading lines with
  their `=id` annotations; `N=2` limits lines) and `scripts/arabic-concepts-brief.mts <content> [prefix]`.
  Copy annotations along with a line: stripping them caused ambiguity errors.
- **Fixed on the way:** l2.c13.01 tagged يُوسُفَ as صَاحِب; l3.c01.03 read فَتَحَتْ as the vowel fatḥa (twice,
  once in "«fataḥat» is a verb").
- **Known matcher bug (worked around, not fixed):** وَشَرِبْنَا reads as shariba + object -نا ("us"); without the
  وَ it reads correctly as "we drank", and وَجَلَسْنَا is fine. The recap line was rephrased with ثُمَّ.

## Sūrah lessons and Level 2 books (15 Dec 2026)

- **Sūrah lessons** (`/arabic/surahs`, extra to the course): any sūrah of Juz ʿAmma; cards for the words not yet
  known, the sūrah to read (King Fahd text, word-by-word English, Saheeh International), a quiz, and Complete puts
  every word into the vocabulary as `q:` items. Service `lib/services/arabic-course/surah.ts`. Corpus pronouns
  (`PRON:3MS`…) display as Arabic via `lib/arabic-course/quran-pronouns.ts`, which also picks a Qur'an word's
  meaning: course dictionary > Juz ʿAmma word-by-word (most common, `quran-gloss-juz30.json`, made by
  `scripts/arabic-juz30-glosses.mts` through the app's own Qur'an API) > the corpus file's single-context gloss.
- **Level 2 shelf complete:** Lion and the Hare (4 ch.), Kalīla wa Dimna (intro + 4 fables), the Beautiful Names
  (intro + 5 ch., no Qur'an quotations), the Mothers of the Believers (intro + 5 ch., best-known facts only).
  Their words are in `content/lexicon/books-l2.ts`; every word glosses on tap. Taught-by-L2 coverage is 59–77%
  because the story nouns (lion, tortoise, duck…) are not lesson words.
