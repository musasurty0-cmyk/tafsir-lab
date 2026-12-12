# Visual QA against the 41 reference screens

**Method:**
- `scratchpad/test/ar2.cjs` (every screen) and `ar1.cjs` (the lesson journey) run Playwright with Edge.
- Viewport is 390×844, dark theme, a demo account and a real first lesson.
- Each screenshot is compared with `~/arabic-data/references/shots/NN.jpg`.
- Status bar, clock and battery are excluded.

**Last run:** 12 Dec 2026, commit 8951d1d. Both scripts pass, with no page errors.

**Status key:**
- **Pass:** hierarchy, position, density, controls and states match.
- **Pass*:** matches, with one deliberate difference, which is listed.
- **Open:** still to fix.

| # | Reference state | Route | Status | Notes |
|---|---|---|---|---|
| 01 | Lesson top, objective, concept tree | /arabic/lessons/l2.c01.01 | Pass | |
| 02 | Collapsed header, tip card | same | Pass | |
| 03–05 | Wide tree panned left, centre and right | same | Pass | The tree starts centred on the active node (measured scrollLeft 98). |
| 06–07 | Vocabulary card, front and back | same | Pass* | The card also shows the plural on the front: the roadmap's "a word with its plural, never alone". |
| 08 | Reading and word sheet | same | Pass* | An English toggle replaces nothing. The badge shows our lesson number. |
| 09–11 | Quiz types | same | Pass | Pair colours mark links only. |
| 12–13 | Results and word rows | …/results | Pass* | "Report a problem" is an explicit form in review, not an automatic screen capture. |
| 14 | Home | /arabic | Pass* | The greeting uses the account's own first name. The Read card shows only when books exist. A Qur'an card is added. |
| 15 | Quranic Words | /arabic/progress/quran | Pass* | Denominators come from our corpus: 4,781 units (not 4,697). Added a Met / Mastered switch and a note on what the figure measures. |
| 16, 24 | Bookshelf | /arabic/books | Pass* | Titles without legitimate text are dimmed "Not available yet", with the reason on their page. |
| 17–18 | Book overview | /arabic/books/short-hadith | Pass | |
| 19, 41 | Chapter reader | /arabic/books/short-hadith/intro | Pass | |
| 20 | Chapter reader with sheet | same | Pass* | Unknown words say so and link to the dictionary instead of a guessed meaning. |
| 21 | Qur'an, Al-Fātiḥa, with sheet | /arabic/quran/1 | Pass | This is the app's own QCF Mushaf. |
| 22–23 | An-Nisāʾ p77, compound words | /arabic/quran/4?page=77 | Pass* | Segment chips come from the corpus tags. وا is shown as a pronoun (ḍamīr), not a free noun. |
| 25 | Vocabulary bank | /arabic/bank | Pass | Filters sit behind the search icon. |
| 26, 30 | Grammar bank | /arabic/bank?tab=grammar | Pass* | Shows real published counts (9 of the 110 for now). There is no Level 7. |
| 27 | Progress | /arabic/progress | Pass | |
| 28, 39 | Chapters | /arabic/chapters | Pass* | Icons are drawn line icons, not emoji (house style). |
| 29 | Dictionary landing | /arabic/dictionary | Pass | |
| 31 | Grammar level detail | /arabic/bank/grammar/L2 | Pass | Rules appear in teaching order. |
| 32–33 | Rule detail and stages | /arabic/bank/grammar/rules/r1 | Pass | |
| 34 | Rule exercises with keyboard | same, #exercises | Pass | |
| 35 | Review front | /arabic/review | Pass | |
| 36–37 | Swipe left (red) and right (green) | same | Pass | |
| 38 | Review back with grades | same | Pass* | Each grade button also shows when the card would come back. |
| 40 | Chapter detail | /arabic/chapters/l2.c01 | Pass | |

**Still to check:**
- Light theme across all screens.
- Desktop at 1280 and 1440 px (the inspector becomes a side drawer).
- 393×852.
- Reduced motion.
- Keyboard-only review.
