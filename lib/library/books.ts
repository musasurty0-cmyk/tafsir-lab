/**
 * The Library: whole tafsīr books, read sūrah by sūrah, some with a
 * recording of the book read aloud. Shared by the server (which fetches the
 * text) and the browser (which shows the shelf and plays the audio).
 *
 * The text is the spa5k/tafsir_api edition named by `edition`, fetched and
 * grouped by lib/library/text.ts; or, for a book marked `stored`, our own
 * edition kept in R2 (one JSON file per sūrah, served by the realtime
 * worker's /media). Nothing is stored in the database.
 */

import { MUYASSAR_AUDIO, MUYASSAR_SOURCE, type AudioPart } from "./muyassar-audio";
import { MUKHTASAR_AUDIO, MUKHTASAR_SOURCE } from "./mukhtasar-audio";
import { SAADI_AUDIO, SAADI_SOURCE } from "./saadi-audio";
import { JALALAYN_AUDIO, JALALAYN_SOURCE } from "./jalalayn-audio";

export interface Book {
  id:       string;
  /** spa5k edition slug (for a `stored` book, just its id). */
  edition:  string;
  /** The text is our own edition in R2, at library/<id>/text/<NNN>.json, made from the publisher's PDFs. */
  stored?:  boolean;
  /** A book still being added: the last āyah it reaches so far. */
  reaches?: { surah: number; ayah: number; text: string };
  /** Its English is written for it, sūrah by sūrah, and kept in the database; the small translation model is never asked. The last sūrah done. */
  ownEnglish?: { surah: number; text: string };
  /** Who publishes the book, credited and linked in the reader. */
  publisher?: { name: string; url: string; licence: string };
  title:    string;
  arabic:   string;
  author:   string;
  /** One line on what kind of book it is. */
  blurb:    string;
  /** Cover ground for the drawn cover, used when there is no `cover` image. */
  tone:     string;
  /** The printed edition's cover, under public/library/covers/ (from read.tafsir.one, the publisher's design). */
  cover?:   string;
  audio?: {
    parts:  Record<number, AudioPart[]>;
    reader: string;
    source: string;
    licence: string;
  };
}

export const BOOKS: Book[] = [
  {
    id: "muyassar",
    cover: "/library/covers/muyassar.jpg",
    edition: "ar-tafsir-muyassar",
    title: "al-Tafsīr al-Muyassar",
    arabic: "التفسير الميسر",
    author: "King Fahd Qurʾān Complex",
    blurb: "A short, plain explanation of every āyah, written by a committee of scholars.",
    tone: "oklch(0.36 0.07 160)",
    audio: {
      parts: MUYASSAR_AUDIO,
      reader: "Read by Shaykh Ayman Abī al-Naṣr, the āyāt recited by Shaykh ʿAbd al-Raḥmān al-Ḥudhayfī",
      source: MUYASSAR_SOURCE,
      licence: "Public domain",
    },
  },
  {
    id: "saadi",
    cover: "/library/covers/saadi.jpg",
    edition: "ar-tafsir-as-saadi",
    title: "Tafsīr al-Saʿdī",
    arabic: "تيسير الكريم الرحمن",
    author: "ʿAbd al-Raḥmān al-Saʿdī",
    blurb: "A clear commentary that draws out the lessons and rulings of each passage.",
    tone: "oklch(0.33 0.06 255)",
    audio: {
      parts: SAADI_AUDIO,
      reader: "Read aloud in full",
      source: SAADI_SOURCE,
      licence: "Used with permission",
    },
  },
  {
    id: "mukhtasar",
    cover: "/library/covers/mukhtasar.jpg",
    edition: "ar-tafsir-al-mukhtasar",
    title: "al-Mukhtaṣar fī al-Tafsīr",
    arabic: "المختصر في التفسير",
    author: "Markaz Tafsīr",
    blurb: "A concise modern commentary, with the benefits of each page drawn out.",
    tone: "oklch(0.35 0.08 20)",
    audio: {
      parts: MUKHTASAR_AUDIO,
      reader: "Recorded by Markaz Tafsīr (the Tafsir Center for Quranic Studies)",
      source: MUKHTASAR_SOURCE,
      licence: "Used with permission",
    },
  },
  {
    id: "jalalayn",
    cover: "/library/covers/jalalayn.jpg",
    edition: "ar-tafsir-al-jalalayn",
    title: "Tafsīr al-Jalālayn",
    arabic: "تفسير الجلالين",
    author: "al-Maḥallī and al-Suyūṭī",
    blurb: "The classic brief commentary that glosses the āyāt word by word.",
    tone: "oklch(0.42 0.08 65)",
    audio: {
      parts: JALALAYN_AUDIO,
      reader: "Read by ʿAmr al-Bisāṭī",
      source: JALALAYN_SOURCE,
      licence: "Used with permission",
    },
  },
  {
    id: "muharrar",
    edition: "muharrar",
    stored: true,
    title: "al-Tafsīr al-Muḥarrar",
    arabic: "التفسير المحرر",
    author: "Dorar al-Saniyyah",
    blurb: "A full modern commentary: each passage's rare words, overall meaning, rhetoric and benefits.",
    tone: "oklch(0.34 0.05 200)",
    publisher: { name: "Dorar al-Saniyyah (dorar.net)", url: "https://dorar.net/tafseer", licence: "Used with permission" },
  },
  {
    id: "balaghi",
    cover: "/library/covers/balaghi.jpg",
    edition: "balaghi",
    stored: true,
    reaches: { surah: 2, ayah: 97, text: "al-Baqarah 97" },
    ownEnglish: { surah: 1, text: "al-Fātiḥah" },
    title: "Encyclopedia of Rhetorical Tafsīr",
    arabic: "موسوعة التفسير البلاغي",
    author: "Holy Qurʾān Academy, Sharjah",
    blurb: "The eloquence of each āyah: how it connects, its words one by one, and why it is phrased as it is.",
    tone: "oklch(0.38 0.07 60)",
    publisher: { name: "the Holy Qurʾān Academy in Sharjah", url: "https://archive.org/details/20250918_20250918_0648", licence: "Used with permission" },
  },
];

/** Does the book have anything for this sūrah yet? */
export const hasSurah = (b: Book, surah: number) => !b.reaches || surah <= b.reaches.surah;

export const bookById = (id: string) => BOOKS.find((b) => b.id === id) ?? null;

/** Where per-sūrah follow-along timings live once made (R2 via the realtime worker's /media). */
export const timesUrl = (host: string, bookId: string, surah: number) =>
  `https://${host}/media/library/${bookId}/times/${String(surah).padStart(3, "0")}.json`;
