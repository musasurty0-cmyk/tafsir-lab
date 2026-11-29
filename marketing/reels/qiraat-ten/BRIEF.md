---
workflow: general-video
flow: automation
storyboard: no
message: "al-Zarqānī: the readings confirm, explain and testify to one another. One word of 1:4 shows it, and /qiraat puts all ten readings in your notes"
destination: instagram-reels
aspect: "9:16"
canvas: 1080x1920
fps: 60
language: en (with Arabic)
length: 40.0s
angle: argument, then proof in the product
---

## Intent

The owner asked for a reel that opens with Imam al-Zarqānī's statement and makes
sure the viewer knows all ten readings are available. They chose a mix of two
storylines (see STORYLINES.md): A's opening (one word, two readings) and B's ending
(a glide through every reader's card).

## Beats

| s | beat |
| - | ---- |
| 0–2.8 | "Imam al-Zarqānī once said" is typed on its own screen (owner, v3). |
| 3.0–11.6 | New screen: the English quote is typed, the Arabic original arrives word by word beneath it, then the attribution, then the three verbs turn green. |
| 11.6– | Everything below is 5.05 s later than the times in this table. |
| 0–6.6 | (old opening, replaced) |
| 6.6–7.6 | The line leaves on a leftward current, and 1:4 rides in on the same current. |
| 7.6–15.4 | "Written once." rolls to "Read two ways." The line splits into two. The twin loses the small alif and becomes مَلِكِ, with "Master" and "King" under the two lines and who reads each. Then "Each explains the other." |
| 15.4–18.9 | The āyah line docks into a real note ("Mālik or Malik?"). The cursor clicks, `/qiraat 1:4` is typed, and the slash menu row appears. |
| 18.9–27.9 | The row opens into the /qiraat sheet. The rail glides through all 11 cards, with "Reader n of 10" rolling under the dots, then "All ten readers. Twenty narrators." It whips back to Nāfiʿ, which is clicked. |
| 28.0–30.6 | The card is carried down into the note as the qiraatBlock, under the Ḥafṣ āyah. |
| 30.6–35 | "All ten qirāʾāt, in your notes.", then "Type /qiraat in any note.", then the mark and tafsir-lab.com. |

## Placement

The whole film sits 120 px lower (`#stage`), clear of Instagram's top bar (owner, v3). The lowest line ends at about 1450 px.

## Sources

- **The quote:** *Manāhil al-ʿIrfān* 1/120–130, as quoted on bayenat.net, verbatim and unvocalised. The leading «بل» is dropped. The English is the owner's wording.
- **Card data:** `qiraat-1-4.json` is the live app's `/api/qiraat/1/4`.
  - Ḥafṣ's words are api.quran.com `text_qpc_hafs`.
  - The readings are Quranpedia's. That data is only shown in the film, not republished as a dataset.
- **Who reads what:**
  - مَلِكِ: Nāfiʿ, Ibn Kathīr, Abū ʿAmr, Ibn ʿĀmir, Ḥamzah, Abū Jaʿfar.
  - مَٰلِكِ: ʿĀṣim, al-Kisāʾī, Yaʿqūb, Khalaf.
  - Both lists come from that data.

## Build

- **Edit** `src/template.html`.
- **Build:** `python -X utf8 build.py` writes `index.html`.
- **Render:** `npx --yes hyperframes@0.8.185 render -f 60 -o renders/qiraat-ten-vN.mp4 .`
- **Audio:**
  - The bed is the "ila rabbi" nasheed (the owner's ZapCap download, as in labai-live). It is cut from 10 s in and loudnorm'd to −18 LUFS.
  - Clicks are on the three cursor clicks.
  - Typing plays under `/qiraat 1:4`.

## Traps met

- **Arabic comma:** the King Fahd face has no glyph for it and drew a dotted circle. The commas are set in a system face (`.pc`).
- **Colour tweens:** GSAP cannot tween `oklch()` colours (the carry flashed yellow), so tween hex.
- **Hidden rows:** `hidden` loses to a `display:flex` class rule, so use `style="display:none"`.
- **Morphs:** a morph that grows an empty box reads as a placeholder. The sheet itself opens out of the row, and a copy of the card is carried into the note.
