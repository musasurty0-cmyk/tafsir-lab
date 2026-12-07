/**
 * Ḥiṣn al-Muslim (Saʿīd ibn ʿAlī al-Qaḥṭānī), read from hisnmuslim.com's own
 * public feed when it is opened, and never stored: the owner's choice
 * (7 Dec 2026), as the qirāʾāt are read from Quranpedia. Only the reader's
 * references ("hisn:28:99"), aims and notes are kept in the database.
 *
 *   /api/ar/husn_ar.json   132 occasions (chapters), Arabic titles
 *   /api/en/husn_en.json   the same, English titles
 *   /api/ar/<n>.json       one occasion's adhkār: ARABIC_TEXT, REPEAT
 *   /api/en/<n>.json       the same ids, with TRANSLATED_TEXT
 *
 * Responses are cached for a day (Next's fetch cache and a small memory
 * cache), and a feed that cannot be reached is reported, never filled in.
 */

const BASE = "https://www.hisnmuslim.com/api";
const DAY = 86_400_000;

export interface HisnChapterRef { id: number; titleAr: string; titleEn: string }
export interface HisnDhikr { id: number; ar: string; en: string; repeat: number }
export interface HisnChapter extends HisnChapterRef { items: HisnDhikr[] }

export class HisnUnavailable extends Error {
  readonly code = "UNAVAILABLE";
  constructor() { super("hisnmuslim.com could not be reached. Try again in a little while."); }
}

async function getJson(url: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(url, { next: { revalidate: 86400 } });
    if (!res.ok) throw new Error(String(res.status));
    // The feed starts with a byte-order mark.
    return JSON.parse((await res.text()).replace(/^﻿/, "")) as Record<string, unknown>;
  } catch {
    throw new HisnUnavailable();
  }
}

/** The one array a feed holds, under whatever key it uses (the language, or the title). */
function only<T>(o: Record<string, unknown>): T[] {
  const v = Object.values(o)[0];
  return Array.isArray(v) ? (v as T[]) : [];
}

let index: { at: number; list: HisnChapterRef[] } | null = null;
const chapters = new Map<number, { at: number; ch: HisnChapter }>();

export async function hisnIndex(): Promise<HisnChapterRef[]> {
  if (index && Date.now() - index.at < DAY) return index.list;
  const [ar, en] = await Promise.all([getJson(`${BASE}/ar/husn_ar.json`), getJson(`${BASE}/en/husn_en.json`).catch(() => ({}))]);
  type Row = { ID: number; TITLE: string };
  const enTitle = new Map(only<Row>(en).map((r) => [r.ID, r.TITLE]));
  const list = only<Row>(ar)
    .map((r) => {
      const en = (enTitle.get(r.ID) ?? "").trim();
      return { id: r.ID, titleAr: (r.TITLE ?? "").trim(), titleEn: en ? en[0].toUpperCase() + en.slice(1) : "" };
    })
    .filter((r) => Number.isInteger(r.id))
    .sort((a, b) => a.id - b.id);
  index = { at: Date.now(), list };
  return list;
}

export async function hisnChapter(id: number): Promise<HisnChapter | null> {
  if (!Number.isInteger(id) || id < 1 || id > 400) return null;
  const hit = chapters.get(id);
  if (hit && Date.now() - hit.at < DAY) return hit.ch;
  const list = await hisnIndex();
  const ref = list.find((c) => c.id === id);
  if (!ref) return null;
  const [ar, en] = await Promise.all([getJson(`${BASE}/ar/${id}.json`), getJson(`${BASE}/en/${id}.json`).catch(() => ({}))]);
  type Row = { ID: number; ARABIC_TEXT?: string; TRANSLATED_TEXT?: string; REPEAT?: number };
  const enText = new Map(only<Row>(en).map((r) => [r.ID, (r.TRANSLATED_TEXT ?? "").trim()]));
  const ch: HisnChapter = {
    ...ref,
    items: only<Row>(ar).map((r) => ({ id: r.ID, ar: (r.ARABIC_TEXT ?? "").trim(), en: enText.get(r.ID) ?? "", repeat: Number(r.REPEAT) || 1 }))
      .filter((d) => Number.isInteger(d.id) && d.ar),
  };
  chapters.set(id, { at: Date.now(), ch });
  return ch;
}

/** "hisn:28:99" → { chapter: 28, dhikr: 99 }. */
export function parseHisnRef(ref: string): { chapter: number; dhikr: number } | null {
  const m = /^hisn:(\d{1,3}):(\d{1,5})$/.exec(ref);
  return m ? { chapter: Number(m[1]), dhikr: Number(m[2]) } : null;
}

/** The morning and evening adhkār are kept in the app already (lib/adhkar), with QPC Qurʾān text. */
export const HISN_ADHKAR_CHAPTER = 27;
