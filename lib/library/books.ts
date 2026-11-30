/**
 * The Library: whole tafsīr books, read sūrah by sūrah, some with a
 * recording of the book read aloud. Shared by the server (which fetches the
 * text) and the browser (which shows the shelf and plays the audio).
 *
 * The text is the spa5k/tafsir_api edition named by `edition`, fetched and
 * grouped by lib/library/text.ts. Nothing is stored in the database.
 */

import { MUYASSAR_AUDIO, MUYASSAR_SOURCE, type AudioPart } from "./muyassar-audio";
import { MUKHTASAR_AUDIO, MUKHTASAR_SOURCE } from "./mukhtasar-audio";

export interface Book {
  id:       string;
  /** spa5k edition slug. */
  edition:  string;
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
  },
];

export const bookById = (id: string) => BOOKS.find((b) => b.id === id) ?? null;

/** Where per-sūrah follow-along timings live once made (R2 via the realtime worker's /media). */
export const timesUrl = (host: string, bookId: string, surah: number) =>
  `https://${host}/media/library/${bookId}/times/${String(surah).padStart(3, "0")}.json`;
