# Reference audit

Inputs (kept privately, never in this public repo):
- **The master brief.** 699 lines, sections 0–23, read in full.
- **41 screenshots** from a reference app, iPhone at 942×2048. They are renamed `01`–`41` in the order the brief lists them, and live in `~/arabic-data/references/shots`.
- **The 21-page roadmap PDF.** It is image-only, with no text layer, so every page was read visually. Pages are in `~/arabic-data/references/pdf`.

## Screens → TafsirLab routes and states

| # | Reference state | Route / component | Notes |
|---|---|---|---|
| 01 | Lesson top: large title + Arabic subtitle, OBJECTIVE card with inline Arabic chip, NEW CONCEPTS, concept tree (root tile light, three dark children), bullet list with Arabic chips, sticky **Next →** | `/arabic/lessons/:id` · `LessonPlayer` stage `concept-0` | Title collapses into the centred header on scroll (02) |
| 02 | Scrolled: compact header (title + Arabic), tip card (bulb icon, italic, inline chips) | same | Tip card is understated: border, no fill |
| 03–05 | Second concept: wide tree (Noun → Pointing noun → هذا / other pointing nouns / other nouns) in its own horizontal scroller with visible scrollbar, active branch outlined; explanation with inline chips and examples; **Got it ✓** | `ConceptTree` | Initially centred on the active node; pan both ways |
| 06–07 | VOCABULARY eyebrow, `1 of 11`, tall bordered card: chips above Arabic, speaker button; tap → English + transliteration ("tap to flip back"); **Next card →** | `VocabIntro` | Audio does not flip |
| 08 | READING: bordered list, ▸ play left, RTL sentence right, green underline on a known word; bottom sheet: chips, Arabic, italic translit, gloss, lesson ref badge `2.1.1` | `TokenReader` + `WordInspector` | Legend Needs Practice/Learning/Mastered visible behind header in 09 |
| 09–11 | QUIZ: 1 single-choice type-of-word with Arabic chips in rows; 2 sentence meaning; 3 one blank with chips; 4 two blanks (used chips dimmed); 5 build sentence; 6 match pairs (pair colours purple/rose/navy/teal); sticky **Submit ✓** | `QuestionRenderer` | Matching colours only link pairs |
| 12–13 | Results: "Your streak has started", DAY STREAK card + 7-day row, copy, THIS LESSON four cards (new words, Qur'anic words %, quiz %, time), NEW WORDS rows with corpus count badge + bar; **Next lesson →** / **Done for now**; report-a-problem toast (13) | `/arabic/lessons/:id/results` | Report toast → optional feedback (implemented as explicit form, no screenshot capture) |
| 14 | Home: greeting + settings cog, continue card (LESSON 2 OF 9 · CHAPTER), white **Start lesson**, three stat tiles (streak, Qur'an %, words due), READ books card, THIS WEEK row, LAST 30 DAYS + REVIEW WORDS donut; floating dock (home, chapters, bank, progress) + separate search circle | `/arabic` · `ArabicShell`, `ArabicDock` | |
| 15 | Quranic Words: BY FREQUENCY / BY WORD cards, explanation, BY KIND (particles/nouns/verbs), donut with legend, rows | `/arabic/progress/quran` | Denominator from our corpus, not 4,697 |
| 16, 24 | Bookshelf: Qur'an shortcut card, level sections with CEFR badge, horizontal covers (Arabic title on muted colour, progress line), English title + chapter count | `/arabic/books` | |
| 17–18 | Book overview: cover, title, source line, description, CHAPTERS rows (intro book icon, numbers, EN + AR titles, chevron) | `/arabic/books/:bookId` | |
| 19–20, 41 | Chapter reader: header book + chapter, Arabic + English heading, "Tap any word…", outlined surface, ▸ per sentence, underline by status, legend at bottom; sheet with + to add | `/arabic/books/:bookId/:chapterId` | |
| 21 | Qur'an reader (Al-Fātiḥa, page 1 juz 1), Mushaf page, sheet with ✓ (in vocabulary) | `/arabic/quran/:surahId` | Reuse QCF Mushaf renderer |
| 22–23 | Compound tokens: segments row `وَ + ثُلَٰثَ` with per-segment chips | `WordInspector` segments | Fix: plural suffix وا is a pronoun (fā'il), not a noun; we do not copy that tag |
| 25 | Vocabulary bank: segmented control, donut + legend, **Review Flashcards** + custom review icon, grouped rows | `/arabic/bank?tab=vocabulary` | |
| 26, 30 | Grammar bank: "N of M rules learned", level cards with progress line and lock | `/arabic/bank?tab=grammar` | Filter menu |
| 27 | Progress: three rings (chapter/level/total), overview 2×2, Qur'anic words card, time this week chart | `/arabic/progress` | Rings labelled "Course progress", not mastery |
| 28, 39 | Chapters: level dropdown, chapter rows with icon tile, lesson count, progress line, locks | `/arabic/chapters` | Icon tiles drawn, no emoji |
| 29 | Dictionary landing: info icon, title, subtitle, TRY pills, bottom search bar + home | `/arabic/dictionary` | |
| 31 | Grammar level detail: CHAPTER N groups, rule cards with stage bar, locked cards with location | `/arabic/bank/grammar/:levelId` | |
| 32–33 | Rule detail: RULE n card, diagram, explanation, EXAMPLES with highlighted word, GRAMMAR TERMS, CHIPS FOR THIS RULE, stage bar + ordered stage list with lessons, sticky **Exercises ↓** | `/arabic/bank/grammar/rules/:ruleId` | |
| 34 | Rule exercises: build sentence, type sentence with optional inline Arabic keyboard (tashkīl row, letters, hamza seats, space, backspace), **Check answers** | rule exercises section | |
| 35–38 | Review: back, dot progress, count badge, direction toggle (ع→A), share/bookmark/report row, tall card, swipe red/green glow with tilt, back face (gloss, translit, ALSO MEANS, WORD FAMILY link), three grade buttons, prev/next `1 / 10` | `/arabic/review` | |
| 40 | Chapter detail: lesson rows with done tick / number / lock, title + Arabic, word count | `/arabic/chapters/:chapterId` | |

## Visual tokens measured from the screenshots (dark)
- **Ground and surfaces**
  - Page ground ≈ `#0d0d0f`.
  - Cards: a hair lighter, `#141416`, with a 1px border at about `#2a2a2e` and radius about 18px (36px at 2×).
  - Sheet radius about 28px.
- **Buttons and controls**
  - Primary sticky bar: full-width pill, 56px tall, `#1c1c1f` with a hairline border; the white variant is "Start lesson".
  - Dock: a floating rounded capsule holding four icons, with the active item in a lighter pill. A separate circle holds search.
  - Segmented control: a translucent capsule.
- **Text**
  - Eyebrows: small uppercase, tracked, grey `#8a8a90`.
  - The Arabic display face is a naskh.
- **Chips**: dark toned backgrounds.
  - noun: ochre `#5a4310` on `#e9c27a`.
  - ishārah: indigo `#272a55` on `#b9bdf5`.
  - verb: violet.
  - fem: rose.
- **Status**: red `#e5484d`, amber `#f0a640`, green `#4cc38a`, new grey `#6b6b70`.
- **Pair colours** (matching): purple, rose, navy, teal at roughly 35% fill with a brighter border.

TafsirLab adaptation: these values are confined to the Arabic module (`.ar-app`). It has a designed light equivalent, follows the app's own `data-theme`, and uses no emoji.

## Roadmap PDF, page by page
1. **Cover.** Claims 7+ years, and that the curriculum combines the Madinah Books and Bayna Yadayk.
2. **The year at a glance.**
   - Months 1–3: two places to start.
   - Months 1–6: 1,200 words, 340 roots, "53.8% of the Qur'an".
   - Months 3–6: 27 rules.
   - Months 6–7: iʿrāb, 43 rules.
   - Months 7–8: ṣarf, 27 rules.
   - Month 8: the root dictionary.
   - Months 9–12: the last 13 rules.
   - Features: tap word, FSRS, banks, dictionary, Qur'an %.
3. **The two books compared,** and a 45-minute day: 15 Madinah, 15 Bayna Yadayk, 10 review, 5 reread.
4. **Word cards with chips.**
   - Chips are noun/verb, sing., masc./fem., with maṣdar, ism fāʿil and mujarrad dashed as later "switch on in ṣarf" chips.
   - Stats: 340 roots, 53.8%, and 81% from the 500 commonest words.
   - Advice: a word with its plural, never alone.
5. **Basic grammar.**
   - Jumla ismiyya, rules 1–14 (example الْبَيْتُ كَبِيرٌ).
   - Jumla fiʿliyya, rules 1–7 (example ذَهَبَ الطَّالِبُ).
   - General rules 1–6.
   - The unlocked chip list.
6. **Foundation set.** Chips on ذَهَبَ الطَّالِبُ إِلَى الْمَسْجِدِ, and readiness criteria for iʿrāb.
7. **Iʿrāb.**
   - The four states, with their signs and when each applies.
   - Substitute signs, and a study method.
   - The unlocked chips.
8. **Rules 28–70.**
9. **Ṣarf patterns table**: fāʿil, mafʿūl, mafʿal, mifʿāl, fiʿāla, faʿīl, afʿal, faʿʿāl, istafʿala. Plus the unlocked chips.
10. **Rules 71–97.**
11. **Root dictionary method** in four steps: strip affixes, find the pattern, look up the root, read the family.
12. **Root dictionary screens**: Word family (your words / still to come), and In the Qur'an (occurrences with translation).
13. **Discipline.** Daily habits, reading genres, and rules 98–110.
14. **The chips taxonomy** by category, and the example إِنَّ اللَّهَ غَفُورٌ رَحِيمٌ.
15–20. **The vocabulary appendix** in 13 topics:
   - 1 Identifying Things and People: 107 forms
   - 2 Plurals and Duals: 19
   - 3 Introducing Yourself: 55
   - 4 Daily Life: 93
   - 5 Food and Drink: 83
   - 6 The Prayer: 65
   - 7 Studies: 150
   - 8 Professions: 109
   - 9 Shopping: 57
   - 10 The Weather: 59
   - 11 Ibrahim: 186
   - 12 Yusuf 1: 141
   - 13 Yusuf 2: 86

   Each row is an English gloss plus Arabic forms separated by "،". It is transcribed row by row into the private manifest `~/arabic-data/vocab/manifest.tsv`, with page, column, row and status. See content-coverage.md for the verified counts.
21. **Outro** (app promotion).

## Rights decisions
- **The PDF appendix** may not be republished. Its manifest stays in the private data repo. It is loaded into the database as course data and is never committed here.
- **Screenshots** are used only as design and behaviour references. No screenshot asset is copied into the app.
- **Marhaba branding** ("marhaba!", "Marhaba, Musa!", "marhaba! Root Dictionary") is replaced by TafsirLab copy.
- **The rule numbering** 1–110 follows the roadmap order. Rule explanations, examples and exercises are written fresh.
- **Qur'an morphology** comes from the Quranic Arabic Corpus v0.4 (GPL, already credited in `public/data/NOTICE.txt`). Word-by-word English comes from api.quran.com, as the app already uses it.

## Known reference inconsistencies, which we do not replicate
- The grammar bank says "112 rules" and has a Level 7. We publish the actual count (110) across levels 2–6.
- Qur'anic-word denominators differ between 15 and 27, and 4,697 is not our corpus count. We compute ours.
- Screen 23 tags the verb suffix وا as "noun". We tag it a pronoun (ḍamīr) acting as fāʿil, and only when the stage is unlocked.
- Screen 08 shows "2.1.1" as a lesson reference. We show our own lesson number.
