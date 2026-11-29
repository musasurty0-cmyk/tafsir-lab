# Review: qiraat-ten v2

**Render:** `renders/qiraat-ten-v2.mp4`, 1080×1920, 60 fps, 35.0 s, 5.7 MB.

## Creative calls

- **Storylines:** a mix of A and B, at the owner's request. Storyline C ("three verbs, three āyāt") was not built.
- **Making "all ten" explicit:**
  - The app's own sheet title, "The ten readings".
  - A counter, "Reader n of 10", under the dots as the rail glides through every card.
  - "All ten readers. Twenty narrators." held while Nāfiʿ is chosen.
  - The close line, "All ten qirāʾāt, in your notes."
- **Accent colour:** green appears only on the three verbs, the differing word, the counter number and "/qiraat".
- **Interface:** the app's own copy and real UI, drawn at twice its phone size, in Calibri, its interface face.

## Measured

- **Check:** passes. The remaining warnings are the linter's repeated-fromTo heuristic. Every element has a `gsap.set` baseline and `immediateRender: false`.
- **Loudness:** −17.0 LUFS integrated, −1.7 dBTP true peak.
- **Clicks:** they peak at 16.93, 18.78 and 27.88 s, 6–8 dB over the bed.
- **Sound:** measured, not heard.

## Looked at

- Every scene and seam, on contact sheets of both renders.

## Weakest shot

The split (9.5–10.4 s). The twin lines pass through each other for a few frames before they part. With more time, the twin should drop straight down from under the first line.

## Fixed during review

- The Arabic commas drew as dotted circles.
- The carry flashed yellow.
- The Quote row showed in the slash menu.
- Both morphs began as empty boxes.
- "Reader 1 of 10" was missing on the first card.
- The āyah overlapped the quote as the quote left.
