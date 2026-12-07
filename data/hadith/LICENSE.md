# The hadith texts in this folder

`riyad.json`, `adab.json` and `bulugh.json` hold the Arabic text of three
classical collections:

- **Riyāḍ al-Ṣāliḥīn**, by Yaḥyā ibn Sharaf al-Nawawī (d. 676 AH)
- **al-Adab al-Mufrad**, by Muḥammad ibn Ismāʿīl al-Bukhārī (d. 256 AH)
- **Bulūgh al-Marām**, by Ibn Ḥajar al-ʿAsqalānī (d. 852 AH)

They were adapted from the
[freococo/sunnah_dataset](https://huggingface.co/datasets/freococo/sunnah_dataset)
on Hugging Face, which structures the digital text published on
[sunnah.com](https://sunnah.com). They were retrieved on 7 December 2026 and
built by `scripts/build-literacy-data.mts`.

**What was kept:** the Arabic text (the chain of narrators and the words, as
the dataset separates them), the Arabic book and chapter titles, the
numbering, any gradings, and the link to each hadith on sunnah.com.

**What was left out:** every English translation. Translations belong to
their translators.

**What was changed:** nothing in the text. The only edit is trimming a
"- " that the dataset puts before chapter titles.

**Licence:** this adaptation is shared under the
[Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-nc-sa/4.0/)
licence (CC BY-NC-SA 4.0), the same licence as the dataset it comes from.

**What this copy contains:**

- Riyāḍ al-Ṣāliḥīn: all 1,896 hadith.
- al-Adab al-Mufrad: 1,181 hadith.
- Bulūgh al-Marām: 499 hadith.

The source dataset is not complete for the last two books, and it records
almost no gradings for any of the three.
